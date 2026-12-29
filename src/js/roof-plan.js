  // files/js/roof-plan.js
  /* The measured roof, worked out from the building outline the satellite returned and
     drawn the way a roofing plan is drawn: the eave line with its overhang, the ridge,
     the hips, the valleys and the rakes. The lineal feet printed beside the drawing come
     from the same outline, so the picture, the quantities and the price agree. */
  var RP_FT_PER_M = 3.280839895;
  var RP_OVERHANG_FT = 1.5;
  var rpNum = (value, fallback = 0) => (Number.isFinite(Number(value)) ? Number(value) : fallback);
  var rpRound = (value, places = 1) => {
    const p = 10 ** places;
    return Math.round(rpNum(value) * p) / p;
  };
  var rpFtIn = (feet) => {
    const inches = Math.max(0, Math.round(rpNum(feet) * 12));
    return `${Math.floor(inches / 12)}'-${inches % 12}"`;
  };
  var rpPitchFactor = (pitch) => {
    const p = Math.max(0, Math.min(24, rpNum(pitch, 6)));
    return Math.sqrt(1 + (p / 12) ** 2);
  };
  var rpSignedArea = (poly = []) => {
    let sum = 0;
    for (let i = 0; i < poly.length; i += 1) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      sum += a.x * b.y - b.x * a.y;
    }
    return sum / 2;
  };
  var rpAreaFt = (poly = []) => Math.abs(rpSignedArea(poly));
  var rpPerimeterFt = (poly = []) => poly.reduce((sum, p, i) => {
    const next = poly[(i + 1) % poly.length];
    return sum + Math.hypot(next.x - p.x, next.y - p.y);
  }, 0);
  /* The outline as plain feet, north up, wound counter clockwise and with the repeated
     or nearly straight points dropped so the drawing reads as drawn geometry. */
  /* The point a ring's feet are measured from. The garage is drawn in the same frame as
     the house so the two outlines sit where they really are on the lot. */
  /* Points added along a straight wall are not real corners: they are folded back together
     so a side prints its whole length once instead of half of it twice. */
  var rpMergeCollinear = (points = [], tolDeg = 2.6) => {
    if (!Array.isArray(points) || points.length < 4) return Array.isArray(points) ? points.slice() : [];
    const out = [];
    const tol = (Number(tolDeg) || 2.6) * Math.PI / 180;
    points.forEach((p) => {
      out.push({ x: Number(p.x), y: Number(p.y) });
      while (out.length >= 3) {
        const c = out[out.length - 1];
        const b = out[out.length - 2];
        const a = out[out.length - 3];
        const a1 = Math.atan2(b.y - a.y, b.x - a.x);
        const a2 = Math.atan2(c.y - b.y, c.x - b.x);
        let d = Math.abs(a2 - a1) % (Math.PI * 2);
        if (d > Math.PI) d = Math.PI * 2 - d;
        if (d > tol) break;
        out.splice(out.length - 2, 1);
      }
    });
    while (out.length >= 4) {
      const a = out[out.length - 2];
      const b = out[out.length - 1];
      const c = out[0];
      const a1 = Math.atan2(b.y - a.y, b.x - a.x);
      const a2 = Math.atan2(c.y - b.y, c.x - b.x);
      let d = Math.abs(a2 - a1) % (Math.PI * 2);
      if (d > Math.PI) d = Math.PI * 2 - d;
      if (d > tol) break;
      out.pop();
    }
    return out.length >= 3 ? out : points.slice();
  };
  var rpRingOrigin = (ring = []) => {
    const clean = (Array.isArray(ring) ? ring : [])
      .map((p) => ({ lat: rpNum(p && p.lat, NaN), lon: rpNum(p && p.lon, NaN) }))
      .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon));
    if (!clean.length) return null;
    return {
      lat: clean.reduce((sum, p) => sum + p.lat, 0) / clean.length,
      lon: clean.reduce((sum, p) => sum + p.lon, 0) / clean.length
    };
  };
  var rpPlanPoints = (ring = []) => {
    const clean = (Array.isArray(ring) ? ring : [])
      .map((p) => ({ lat: rpNum(p && p.lat, NaN), lon: rpNum(p && p.lon, NaN) }))
      .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon));
    if (clean.length > 3) {
      const first = clean[0];
      const last = clean[clean.length - 1];
      if (Math.abs(first.lat - last.lat) < 1e-9 && Math.abs(first.lon - last.lon) < 1e-9) clean.pop();
    }
    if (clean.length < 3) return [];
    const lat0 = clean.reduce((sum, p) => sum + p.lat, 0) / clean.length;
    const lon0 = clean.reduce((sum, p) => sum + p.lon, 0) / clean.length;
    const mLon = 111320 * Math.cos((lat0 * Math.PI) / 180);
    const mLat = 110574;
    const all = clean.map((p) => ({
      x: (p.lon - lon0) * mLon * RP_FT_PER_M,
      y: (p.lat - lat0) * mLat * RP_FT_PER_M
    }));
    const kept = [];
    all.forEach((p) => {
      const prev = kept[kept.length - 1];
      if (!prev || Math.hypot(p.x - prev.x, p.y - prev.y) > 0.6) kept.push(p);
    });
    if (kept.length > 3 && Math.hypot(kept[0].x - kept[kept.length - 1].x, kept[0].y - kept[kept.length - 1].y) < 0.6) kept.pop();
    if (kept.length < 3) return [];
    if (rpSignedArea(kept) < 0) kept.reverse();
    return kept;
  };
  /* Offset a polygon: positive grows it outward (the eave line past the wall) and
     negative pulls it in (the walk from the eave to the ridge). Each edge is moved
     along its normal and the neighbouring edges are intersected again. */
  var rpOffset = (poly = [], distance = 0) => {
    if (!Array.isArray(poly) || poly.length < 3) return [];
    const n = poly.length;
    const lines = [];
    for (let i = 0; i < n; i += 1) {
      const a = poly[i];
      const b = poly[(i + 1) % n];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      /* wound counter clockwise, (-dy, dx) points into the polygon */
      const shift = -distance;
      lines.push({
        ax: a.x + (-dy / len) * shift,
        ay: a.y + (dx / len) * shift,
        dx,
        dy
      });
    }
    const out = [];
    for (let i = 0; i < n; i += 1) {
      const l1 = lines[(i + n - 1) % n];
      const l2 = lines[i];
      const den = l1.dx * l2.dy - l1.dy * l2.dx;
      if (Math.abs(den) < 1e-9) {
        out.push({ x: l2.ax, y: l2.ay });
      } else {
        const t = ((l2.ax - l1.ax) * l2.dy - (l2.ay - l1.ay) * l2.dx) / den;
        out.push({ x: l1.ax + l1.dx * t, y: l1.ay + l1.dy * t });
      }
    }
    return out;
  };
  /* Walking the eave line inward in small steps leaves a trace for every corner and
     the last ring still standing, which is the ridge of a hipped roof. A convex corner
     leaves a hip behind it, a re-entrant corner leaves a valley. */
  var rpPointInside = (point, poly = []) => {
    let inside2 = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
      const a = poly[i];
      const b = poly[j];
      if ((a.y > point.y) !== (b.y > point.y) && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y || 1e-9) + a.x) inside2 = !inside2;
    }
    return inside2;
  };
  /* Inward offsets stop being meaningful once they pass the middle of the narrowest
     span, and a re-entrant corner can throw a spike long before that, so every ring is
     only kept while it stays inside the last one and keeps shrinking. */
  var rpValidOffset = (ring = [], next = [], step = 0.5, areaBefore = 0) => {
    if (next.length !== ring.length) return false;
    const area = Math.abs(rpSignedArea(next));
    if (!(area > 4) || area > areaBefore - 0.5) return false;
    for (let i = 0; i < next.length; i += 1) {
      if (!rpPointInside(next[i], ring)) return false;
      if (Math.hypot(next[i].x - ring[i].x, next[i].y - ring[i].y) > step * 3 + 1) return false;
    }
    return true;
  };
  var rpMedial = (eave = [], step = 0.5) => {
    const traces = eave.map((p) => [{ x: p.x, y: p.y }]);
    let ring = eave.map((p) => ({ x: p.x, y: p.y }));
    const xs = eave.map((p) => p.x);
    const ys = eave.map((p) => p.y);
    const maxInset = Math.max(step, Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2);
    let area = Math.abs(rpSignedArea(ring));
    for (let inset = step; inset <= maxInset; inset += step) {
      const next = rpOffset(ring, -step);
      if (!rpValidOffset(ring, next, step, area)) break;
      ring = next;
      area = Math.abs(rpSignedArea(ring));
      ring.forEach((p, i) => traces[i].push({ x: p.x, y: p.y }));
    }
    return { ring, traces };
  };
  var rpSegmentHit = (a, b, c, d) => {
    const rx = b.x - a.x;
    const ry = b.y - a.y;
    const sx = d.x - c.x;
    const sy = d.y - c.y;
    const den = rx * sy - ry * sx;
    if (Math.abs(den) < 1e-9) return null;
    const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den;
    const u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / den;
    if (t < 0 || t > 1 || u < 0 || u > 1) return null;
    return { x: a.x + rx * t, y: a.y + ry * t };
  };
  var rpFarPoints = (poly = []) => {
    let best = null;
    for (let i = 0; i < poly.length; i += 1) {
      for (let j = i + 1; j < poly.length; j += 1) {
        const d = Math.hypot(poly[i].x - poly[j].x, poly[i].y - poly[j].y);
        if (!best || d > best.distance) best = { a: poly[i], b: poly[j], distance: d };
      }
    }
    return best;
  };
  var rpIsAxisAligned = (poly = [], tolerance = 0.08) => poly.every((p, i) => {
    const q = poly[(i + 1) % poly.length];
    const dx = Math.abs(q.x - p.x);
    const dy = Math.abs(q.y - p.y);
    const len = Math.hypot(dx, dy) || 1;
    return Math.min(dx, dy) / len < tolerance;
  });
  var rpDedupe = (poly = []) => poly.filter((p, i) => {
    const prev = poly[(i + poly.length - 1) % poly.length];
    return Math.hypot(p.x - prev.x, p.y - prev.y) > 0.4;
  });
  var rpDropCollinear = (poly = []) => {
    const n = poly.length;
    if (n < 4) return poly;
    const out = [];
    for (let i = 0; i < n; i += 1) {
      const prev = poly[(i + n - 1) % n];
      const p = poly[i];
      const next = poly[(i + 1) % n];
      const ax = p.x - prev.x;
      const ay = p.y - prev.y;
      const bx = next.x - p.x;
      const by = next.y - p.y;
      const sin = (ax * by - ay * bx) / ((Math.hypot(ax, ay) || 1) * (Math.hypot(bx, by) || 1));
      if (Math.abs(sin) > 0.02) out.push(p);
    }
    return out.length >= 3 ? out : poly;
  };
  var rpClipHalf = (poly = [], axis = "x", value = 0, keepGreater = true) => {
    const inside = (p) => (keepGreater ? p[axis] >= value - 1e-6 : p[axis] <= value + 1e-6);
    const out = [];
    for (let i = 0; i < poly.length; i += 1) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const inA = inside(a);
      const inB = inside(b);
      if (inA) out.push({ x: a.x, y: a.y });
      if (inA !== inB) {
        const t = (value - a[axis]) / ((b[axis] - a[axis]) || 1e-9);
        out.push(axis === "x" ? { x: value, y: a.y + (b.y - a.y) * t } : { x: a.x + (b.x - a.x) * t, y: value });
      }
    }
    return rpDedupe(out);
  };
  /* A rectangular footprint split at its re-entrant corners gives the rectangles a
     roofer would frame: each one hips to its own ridge, and the corners where they meet
     carry the valleys. Non-rectangular buildings fall through to the offset walk. */
  var rpSplitRectilinear = (poly = [], depth = 0) => {
    const pts = rpDropCollinear(rpDedupe(poly));
    if (pts.length <= 4 || depth > 5) return [pts];
    let reflex = -1;
    for (let i = 0; i < pts.length; i += 1) {
      const prev = pts[(i + pts.length - 1) % pts.length];
      const p = pts[i];
      const next = pts[(i + 1) % pts.length];
      const cross = (p.x - prev.x) * (next.y - p.y) - (p.y - prev.y) * (next.x - p.x);
      if (cross < -5) {
        reflex = i;
        break;
      }
    }
    if (reflex < 0) return [pts];
    const corner = pts[reflex];
    for (const cut of [{ axis: "x", value: corner.x }, { axis: "y", value: corner.y }]) {
      const a = rpDropCollinear(rpClipHalf(pts, cut.axis, cut.value, true));
      const b = rpDropCollinear(rpClipHalf(pts, cut.axis, cut.value, false));
      if (a.length >= 3 && b.length >= 3 && rpAreaFt(a) > 10 && rpAreaFt(b) > 10) {
        return [...rpSplitRectilinear(a, depth + 1), ...rpSplitRectilinear(b, depth + 1)];
      }
    }
    return [pts];
  };
  var rpRectBox = (poly = []) => {
    const xs = poly.map((p) => p.x);
    const ys = poly.map((p) => p.y);
    return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
  };
  var rpRectParts = (rects = []) => {
    const ridges = [];
    const hips = [];
    let ridgeFt = 0;
    let hipFt = 0;
    let eaveFt = 0;
    rects.forEach((rect) => {
      const box = rpRectBox(rect);
      const width = box.maxX - box.minX;
      const height = box.maxY - box.minY;
      if (width < 1 || height < 1) return;
      eaveFt += 2 * (width + height);
      const alongX = width >= height;
      const wide = alongX ? width : height;
      const narrow = alongX ? height : width;
      const cx = (box.minX + box.maxX) / 2;
      const cy = (box.minY + box.maxY) / 2;
      const ridgeLen = Math.max(0, wide - narrow);
      const a = alongX ? { x: cx - ridgeLen / 2, y: cy } : { x: cx, y: cy - ridgeLen / 2 };
      const b = alongX ? { x: cx + ridgeLen / 2, y: cy } : { x: cx, y: cy + ridgeLen / 2 };
      if (ridgeLen > 1) {
        ridges.push([a, b]);
        ridgeFt += ridgeLen;
      }
      const ends = ridgeLen > 1 ? [a, b] : [{ x: cx, y: cy }];
      [
        { x: box.minX, y: box.minY },
        { x: box.maxX, y: box.minY },
        { x: box.maxX, y: box.maxY },
        { x: box.minX, y: box.maxY }
      ].forEach((corner) => {
        let best = ends[0];
        ends.forEach((end) => {
          if (Math.hypot(end.x - corner.x, end.y - corner.y) < Math.hypot(best.x - corner.x, best.y - corner.y)) best = end;
        });
        const run = Math.hypot(best.x - corner.x, best.y - corner.y);
        if (run > 1) {
          hips.push([corner, best]);
          hipFt += run;
        }
      });
    });
    return { ridges, hips, ridgeFt, hipFt, eaveFt };
  };
  var rpSharedJunctionFt = (rects = []) => {
    let total = 0;
    for (let i = 0; i < rects.length; i += 1) {
      const a = rpRectBox(rects[i]);
      for (let j = i + 1; j < rects.length; j += 1) {
        const b = rpRectBox(rects[j]);
        const overlapY = Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY);
        const overlapX = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
        if (overlapY > 0.5 && (Math.abs(a.maxX - b.minX) < 0.5 || Math.abs(b.maxX - a.minX) < 0.5)) total += overlapY;
        else if (overlapX > 0.5 && (Math.abs(a.maxY - b.minY) < 0.5 || Math.abs(b.maxY - a.minY) < 0.5)) total += overlapX;
      }
    }
    return total;
  };
  /* ---------- exact roof planes for any outline, diagonal included ---------- */
  /* A roof of even pitch is the lowest of the planes that rise from each eave edge.
     The plane from edge e is h = rise * d, where d is the signed distance inside that
     edge's line. Picking the lowest valid plane gives straight hips, ridges and
     valleys at the true angle bisectors for ANY outline, rotated or diagonal. */
  var rpCleanPoly = (poly = [], tol = 0.006) => {
    const out = [];
    (Array.isArray(poly) ? poly : []).forEach((p) => {
      if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
      const prev = out[out.length - 1];
      if (!prev || Math.hypot(p.x - prev.x, p.y - prev.y) > tol) out.push({ x: p.x, y: p.y });
    });
    if (out.length > 2 && Math.hypot(out[0].x - out[out.length - 1].x, out[0].y - out[out.length - 1].y) <= tol) out.pop();
    return out;
  };
  var rpPolyCentroid = (poly = []) => {
    let a = 0;
    let cx = 0;
    let cy = 0;
    for (let i = 0; i < poly.length; i += 1) {
      const p = poly[i];
      const q = poly[(i + 1) % poly.length];
      const f = p.x * q.y - q.x * p.y;
      a += f;
      cx += (p.x + q.x) * f;
      cy += (p.y + q.y) * f;
    }
    if (Math.abs(a) < 1e-6) {
      return { x: poly.reduce((s, p) => s + p.x, 0) / Math.max(1, poly.length), y: poly.reduce((s, p) => s + p.y, 0) / Math.max(1, poly.length) };
    }
    return { x: cx / (3 * a), y: cy / (3 * a) };
  };
  /* Keep the side where fa*x + fb*y + fc <= 0 (half-plane clip). */
  var rpClipHalfPlane = (poly = [], fa = 0, fb = 0, fc = 0) => {
    if (!Array.isArray(poly) || poly.length < 3) return [];
    const out = [];
    const val = (p) => fa * p.x + fb * p.y + fc;
    for (let i = 0; i < poly.length; i += 1) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const va = val(a);
      const vb = val(b);
      const ina = va <= 1e-7;
      const inb = vb <= 1e-7;
      if (ina) out.push({ x: a.x, y: a.y });
      if (ina !== inb) {
        const t = va / (va - vb);
        out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      }
    }
    return rpCleanPoly(out, 0.004);
  };
  var rpPolyTriangulate = (poly = []) => {
    const n = poly.length;
    if (n < 3) return [];
    let pts = poly.map((p, i) => ({ x: p.x, y: p.y, i }));
    if (rpSignedArea(poly) < 0) pts.reverse();
    const tris = [];
    const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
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
  /* Join straight, touching segments of the same kind into one line. */
  var rpMergeSegments = (segs = [], tolDeg = 0.45) => {
    const cosTol = Math.cos(Math.max(0.01, tolDeg) * Math.PI / 180);
    const near = (p, q) => Math.hypot(p.x - q.x, p.y - q.y) < 0.035;
    const list = (Array.isArray(segs) ? segs : []).map(([a, b]) => ({
      a: { x: a.x, y: a.y }, b: { x: b.x, y: b.y }
    })).filter((s) => Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y) > 0.08);
    let changed = true;
    let guard = 0;
    while (changed && guard < 2000) {
      changed = false;
      guard += 1;
      for (let i = 0; i < list.length && !changed; i += 1) {
        for (let j = i + 1; j < list.length; j += 1) {
          const s = list[i];
          const t = list[j];
          let shared = null;
          let sf = null;
          let tf = null;
          if (near(s.a, t.a)) { shared = s.a; sf = s.b; tf = t.b; }
          else if (near(s.a, t.b)) { shared = s.a; sf = s.b; tf = t.a; }
          else if (near(s.b, t.a)) { shared = s.b; sf = s.a; tf = t.b; }
          else if (near(s.b, t.b)) { shared = s.b; sf = s.a; tf = t.a; }
          if (!shared || !sf || !tf) continue;
          const vsx = sf.x - shared.x;
          const vsy = sf.y - shared.y;
          const vtx = tf.x - shared.x;
          const vty = tf.y - shared.y;
          const ls = Math.hypot(vsx, vsy);
          const lt = Math.hypot(vtx, vty);
          if (ls < 0.05 || lt < 0.05) continue;
          const dot = (vsx * vtx + vsy * vty) / (ls * lt);
          if (dot > -cosTol) continue;
          list[i] = { a: { x: sf.x, y: sf.y }, b: { x: tf.x, y: tf.y } };
          list.splice(j, 1);
          changed = true;
          break;
        }
      }
    }
    return list.map((s) => [s.a, s.b]).filter(([a, b]) => Math.hypot(b.x - a.x, b.y - a.y) > 0.12);
  };
  /* Convex polygon minus convex polygon, as disjoint convex pieces. */
  var rpSubtractConvex = (A = [], B = []) => {
    if (!Array.isArray(A) || A.length < 3) return [];
    if (!Array.isArray(B) || B.length < 3) return [A];
    const b = rpSignedArea(B) < 0 ? B.slice().reverse() : B;
    let inside = [A];
    const out = [];
    for (let i = 0; i < b.length && inside.length; i += 1) {
      const p = b[i];
      const q = b[(i + 1) % b.length];
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const next = [];
      inside.forEach((pc) => {
        const outside = rpClipHalfPlane(pc, -dy, dx, dy * p.x - dx * p.y);
        if (outside.length >= 3 && rpAreaFt(outside) > 1e-4) out.push(outside);
        const ins = rpClipHalfPlane(pc, dy, -dx, dx * p.y - dy * p.x);
        if (ins.length >= 3 && rpAreaFt(ins) > 1e-4) next.push(ins);
      });
      inside = next;
    }
    return out;
  };
  var rpSolveRoofPlanes = (outline = [], opts = {}) => {
    try {
      if (!Array.isArray(outline) || outline.length < 3) return null;
      let poly = rpCleanPoly(outline, 0.02);
      if (!opts.active) poly = rpDropCollinear(poly);
      if (poly.length < 3) return null;
      if (rpSignedArea(poly) < 0) poly.reverse();
      const n = poly.length;
      const pitch = rpNum(opts.pitch, 6);
      const rise = Math.max(0.01, pitch / 12);
      const factor = rpPitchFactor(pitch);
      const edges = [];
      for (let i = 0; i < n; i += 1) {
        const a = poly[i];
        const b = poly[(i + 1) % n];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy);
        if (len < 0.01) continue;
        const lineC = (-dy / len) * a.x + (dx / len) * a.y;
        edges.push({
          a, b, dx, dy, len, index: i,
          ux: dx / len, uy: dy / len, nx: -dy / len, ny: dx / len,
          c: -lineC,
          key: `${(-dy / len).toFixed(4)}|${(dx / len).toFixed(4)}|${lineC.toFixed(4)}`
        });
      }
      if (edges.length < 3) return null;
      /* Speed of each corner of the shrinking offset outline: the wavefront vertex
         moves on the bisector so that both adjacent eave lines shift inward at 1. */
      const verts = poly.map((p, i) => {
        const prevEdge = edges[(i + edges.length - 1) % edges.length];
        const curEdge = edges.find((e) => e.index === i) || edges[i % edges.length];
        const det = prevEdge.nx * curEdge.ny - prevEdge.ny * curEdge.nx;
        if (Math.abs(det) < 1e-6) return { x: curEdge.nx, y: curEdge.ny };
        return { x: (curEdge.ny - prevEdge.ny) / det, y: (prevEdge.nx - curEdge.nx) / det };
      });
      const wanted = Array.isArray(opts.active) && opts.active.length ? new Set(opts.active) : null;
      const active = wanted ? edges.filter((e) => wanted.has(e.index)) : edges;
      if (!active.length) return null;
      const gableMode = opts.gable === true;
      const planes = active.map((e) => {
        const wA = verts[e.index] || { x: 0, y: 0 };
        const wB = verts[(e.index + 1) % n] || { x: 0, y: 0 };
        /* A point is on this edge's swept roof face only while its shifted segment
           still spans it: 0 <= q <= L(t), where t is the inward offset. */
        const wa = wA.x * e.ux + wA.y * e.uy;
        const wb = wB.x * e.ux + wB.y * e.uy;
        const qx = e.ux - e.nx * wa;
        const qy = e.uy - e.ny * wa;
        const qc = -(e.a.x * e.ux + e.a.y * e.uy) - e.c * wa;
        const dLen = wb - wa;
        const Lx = dLen * e.nx - qx;
        const Ly = dLen * e.ny - qy;
        const Lc = e.len + dLen * e.c - qc;
        const rules = gableMode
          ? [[-e.nx, -e.ny, -e.c]]
          : [[-e.nx, -e.ny, -e.c], [-qx, -qy, -qc], [-Lx, -Ly, -Lc]];
        return {
          index: e.index,
          edge: e,
          nx: e.nx,
          ny: e.ny,
          c: e.c,
          A: rise * e.nx,
          B: rise * e.ny,
          C: rise * e.c,
          key: e.key,
          valid: rules
        };
      });
      const tris = rpPolyTriangulate(poly);
      if (!tris.length) return null;
      const clipByRules = (start, rules) => {
        let out = start;
        for (let i = 0; i < rules.length; i += 1) {
          out = rpClipHalfPlane(out, rules[i][0], rules[i][1], rules[i][2]);
          if (out.length < 3) return [];
        }
        return out;
      };
      const byPlane = planes.map(() => []);
      tris.forEach((tri) => {
        const T = tri.map((k) => ({ x: poly[k].x, y: poly[k].y }));
        planes.forEach((pi, pidx) => {
          let region = clipByRules(T, pi.valid);
          if (!region || region.length < 3) return;
          let pieces = [region];
          for (let j = 0; j < planes.length && pieces.length; j += 1) {
            if (j === pidx) continue;
            const pj = planes[j];
            /* Two outline edges on the same eave line share one roof plane;
               they must not subtract each other. */
            if (Math.abs(pj.nx - pi.nx) < 1e-6 && Math.abs(pj.ny - pi.ny) < 1e-6 && Math.abs(pj.c - pi.c) < 1e-6) continue;
            const next = [];
            pieces.forEach((pc) => {
              /* Remove the part where plane j is valid and sits below plane i. */
              let bad = clipByRules(pc, pj.valid);
              if (bad.length >= 3) bad = rpClipHalfPlane(bad, pj.nx - pi.nx, pj.ny - pi.ny, pj.c - pi.c);
              if (bad.length >= 3 && rpAreaFt(bad) > 1e-4) {
                rpSubtractConvex(pc, bad).forEach((part) => {
                  if (part.length >= 3 && rpAreaFt(part) > 1e-4) next.push(part);
                });
              } else {
                next.push(pc);
              }
            });
            pieces = next;
          }
          pieces.forEach((pc) => {
            const clean = rpCleanPoly(pc, 0.01);
            if (clean.length >= 3 && rpAreaFt(clean) > 0.015) byPlane[pidx].push(clean);
          });
        });
      });
      const rawFaces = [];
      byPlane.forEach((list, pidx) => {
        const plane = planes[pidx];
        list.forEach((p) => {
          const z = p.map((q) => Math.max(0, rise * (plane.nx * q.x + plane.ny * q.y + plane.c)));
          rawFaces.push({
            planeIndex: pidx,
            plane,
            key: plane.key,
            poly: p,
            z,
            centroid: rpPolyCentroid(p),
            area: rpAreaFt(p)
          });
        });
      });
      if (!rawFaces.length) return null;
      const totalArea = rawFaces.reduce((s, f) => s + f.area, 0);
      const polyArea = rpAreaFt(poly);
      const coverage = polyArea > 0.1 ? totalArea / polyArea : 0;
      if (coverage < 0.5) return null;

      /* Share edges between exact faces, splitting at every junction vertex, then
         classify each one from the slopes on both sides. */
      const snapPts = [];
      const snapOf = (p) => {
        for (let i = 0; i < snapPts.length; i += 1) {
          if (Math.hypot(snapPts[i].x - p.x, snapPts[i].y - p.y) < 0.025) return snapPts[i];
        }
        const q = { x: p.x, y: p.y, id: snapPts.length };
        snapPts.push(q);
        return q;
      };
      rawFaces.forEach((f) => {
        f.snap = f.poly.map(snapOf);
      });
      const edgeMap = new Map();
      rawFaces.forEach((f, fi) => {
        const pts = f.snap;
        for (let i = 0; i < pts.length; i += 1) {
          const A = pts[i];
          const B = pts[(i + 1) % pts.length];
          const dx = B.x - A.x;
          const dy = B.y - A.y;
          const len2 = dx * dx + dy * dy;
          if (len2 < 1e-8) continue;
          const cuts = [];
          snapPts.forEach((v) => {
            if (v === A || v === B) return;
            const t = ((v.x - A.x) * dx + (v.y - A.y) * dy) / len2;
            if (t <= 1e-4 || t >= 1 - 1e-4) return;
            const px = A.x + dx * t;
            const py = A.y + dy * t;
            if (Math.hypot(v.x - px, v.y - py) <= 0.025) cuts.push({ t, v });
          });
          cuts.sort((a, b) => a.t - b.t);
          const chain = [{ t: 0, v: A }];
          cuts.forEach((c) => {
            if (c.t - chain[chain.length - 1].t > 1e-4 && 1 - c.t > 1e-4) chain.push(c);
          });
          chain.push({ t: 1, v: B });
          for (let k = 0; k < chain.length - 1; k += 1) {
            const pa = chain[k].v;
            const pb = chain[k + 1].v;
            if (pa === pb) continue;
            const key = pa.id < pb.id ? `${pa.id}|${pb.id}` : `${pb.id}|${pa.id}`;
            let entry = edgeMap.get(key);
            if (!entry) {
              entry = { a: pa, b: pb, refs: [] };
              edgeMap.set(key, entry);
            }
            entry.refs.push(fi);
          }
        }
      });
      const onOutline = (p) => {
        for (let i = 0; i < n; i += 1) {
          const a = poly[i];
          const b = poly[(i + 1) % n];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const l2 = dx * dx + dy * dy || 1;
          const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
          if (Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t)) < 0.05) return true;
        }
        return false;
      };
      const heightOn = (plane, p) => plane.A * p.x + plane.B * p.y + plane.C;
      const lines = { ridges: [], hips: [], valleys: [], rakes: [], eaves: [] };
      edgeMap.forEach((entry) => {
        const unique = entry.refs.filter((fi, i, arr) => arr.indexOf(fi) === i);
        const refs = [];
        unique.forEach((fi) => {
          const f = rawFaces[fi];
          if (!refs.some((r) => r.key === f.key)) refs.push({ fi, key: f.key });
        });
        if (refs.length >= 2) {
          const f1 = rawFaces[refs[0].fi];
          const f2 = rawFaces[refs[1].fi];
          const a = entry.a;
          const b = entry.b;
          const planLen = Math.hypot(b.x - a.x, b.y - a.y);
          if (planLen < 0.12) return;
          const mx = (a.x + b.x) / 2;
          const my = (a.y + b.y) / 2;
          const ex = (b.x - a.x) / planLen;
          const ey = (b.y - a.y) / planLen;
          const nx = -ey;
          const ny = ex;
          const side1 = (f1.centroid.x - mx) * nx + (f1.centroid.y - my) * ny;
          const side2 = (f2.centroid.x - mx) * nx + (f2.centroid.y - my) * ny;
          const s1 = (f1.plane.A * nx + f1.plane.B * ny) * (side1 >= 0 ? 1 : -1);
          const s2 = (f2.plane.A * nx + f2.plane.B * ny) * (side2 >= 0 ? 1 : -1);
          const eps = 1e-3;
          const seg = [{ x: a.x, y: a.y }, { x: b.x, y: b.y }];
          if (s1 < -eps && s2 < -eps) {
            const ha = heightOn(f1.plane, a);
            const hb = heightOn(f1.plane, b);
            if (Math.abs(ha - hb) <= Math.max(0.012, planLen * 0.0015)) lines.ridges.push(seg);
            else lines.hips.push(seg);
          } else if (s1 > eps && s2 > eps) {
            lines.valleys.push(seg);
          }
          return;
        }
        if (refs.length === 1 && entry.refs.length === 1) {
          const a = entry.a;
          const b = entry.b;
          const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
          if (!onOutline(mid)) return;
          const f = rawFaces[refs[0].fi];
          const h = Math.max(0, heightOn(f.plane, mid));
          const seg = [{ x: a.x, y: a.y }, { x: b.x, y: b.y }];
          if (h <= 0.06) lines.eaves.push(seg);
          else lines.rakes.push(seg);
        }
      });
      lines.ridges = rpMergeSegments(lines.ridges);
      lines.hips = rpMergeSegments(lines.hips);
      lines.valleys = rpMergeSegments(lines.valleys);
      lines.rakes = rpMergeSegments(lines.rakes);
      lines.eaves = rpMergeSegments(lines.eaves);
      const lenSum = (list) => list.reduce((s, [a, b]) => s + Math.hypot(b.x - a.x, b.y - a.y), 0);
      const heightAt = (x, y) => {
        let best = Infinity;
        for (let i = 0; i < planes.length; i += 1) {
          const p = planes[i];
          let ok = true;
          for (let k = 0; k < p.valid.length; k += 1) {
            const r = p.valid[k];
            if (r[0] * x + r[1] * y + r[2] > 1e-4) { ok = false; break; }
          }
          if (!ok) continue;
          const d = p.nx * x + p.ny * y + p.c;
          if (d >= -1e-5 && d < best) best = d;
        }
        return Number.isFinite(best) ? Math.max(0, best) * rise : 0;
      };
      return {
        ok: true,
        coverage,
        planes,
        faces: rawFaces,
        heightAt,
        lines,
        runs: {
          ridgeFt: lenSum(lines.ridges),
          hipFt: lenSum(lines.hips) * factor,
          valleyFt: lenSum(lines.valleys) * factor,
          rakeFt: lenSum(lines.rakes) * factor,
          eaveFt: lenSum(lines.eaves)
        }
      };
    } catch (err) {
      return null;
    }
  };

  /* Share edges between exact faces, splitting at every junction vertex, then
     classify each one from the slopes on both sides. */
  var rpFaceLines = (poly = [], rawFaces = []) => {
    const n = poly.length;
    const snapPts = [];
    const snapOf = (p) => {
      for (let i = 0; i < snapPts.length; i += 1) {
        if (Math.hypot(snapPts[i].x - p.x, snapPts[i].y - p.y) < 0.025) return snapPts[i];
      }
      const q = { x: p.x, y: p.y, id: snapPts.length };
      snapPts.push(q);
      return q;
    };
    rawFaces.forEach((f) => { f.snap = f.poly.map(snapOf); });
    const edgeMap = new Map();
    rawFaces.forEach((f, fi) => {
      const pts = f.snap;
      for (let i = 0; i < pts.length; i += 1) {
        const A = pts[i];
        const B = pts[(i + 1) % pts.length];
        const dx = B.x - A.x;
        const dy = B.y - A.y;
        const len2 = dx * dx + dy * dy;
        if (len2 < 1e-8) continue;
        const cuts = [];
        snapPts.forEach((v) => {
          if (v === A || v === B) return;
          const t = ((v.x - A.x) * dx + (v.y - A.y) * dy) / len2;
          if (t <= 1e-4 || t >= 1 - 1e-4) return;
          const px = A.x + dx * t;
          const py = A.y + dy * t;
          if (Math.hypot(v.x - px, v.y - py) <= 0.025) cuts.push({ t, v });
        });
        cuts.sort((a, b) => a.t - b.t);
        const chain = [{ t: 0, v: A }];
        cuts.forEach((c) => {
          if (c.t - chain[chain.length - 1].t > 1e-4 && 1 - c.t > 1e-4) chain.push(c);
        });
        chain.push({ t: 1, v: B });
        for (let k = 0; k < chain.length - 1; k += 1) {
          const pa = chain[k].v;
          const pb = chain[k + 1].v;
          if (pa === pb) continue;
          const key = pa.id < pb.id ? `${pa.id}|${pb.id}` : `${pb.id}|${pa.id}`;
          let entry = edgeMap.get(key);
          if (!entry) {
            entry = { a: pa, b: pb, refs: [] };
            edgeMap.set(key, entry);
          }
          entry.refs.push(fi);
        }
      }
    });
    const onOutline = (p) => {
      for (let i = 0; i < n; i += 1) {
        const a = poly[i];
        const b = poly[(i + 1) % n];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const l2 = dx * dx + dy * dy || 1;
        const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
        if (Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t)) < 0.05) return true;
      }
      return false;
    };
    const heightOn = (plane, p) => plane.A * p.x + plane.B * p.y + plane.C;
    const lines = { ridges: [], hips: [], valleys: [], rakes: [], eaves: [] };
    edgeMap.forEach((entry) => {
      const unique = entry.refs.filter((fi, i, arr) => arr.indexOf(fi) === i);
      const refs = [];
      unique.forEach((fi) => {
        const f = rawFaces[fi];
        if (!refs.some((r) => r.key === f.key)) refs.push({ fi, key: f.key });
      });
      if (refs.length >= 2) {
        const f1 = rawFaces[refs[0].fi];
        const f2 = rawFaces[refs[1].fi];
        const a = entry.a;
        const b = entry.b;
        const planLen = Math.hypot(b.x - a.x, b.y - a.y);
        if (planLen < 0.12) return;
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        const ex = (b.x - a.x) / planLen;
        const ey = (b.y - a.y) / planLen;
        const nx = -ey;
        const ny = ex;
        const side1 = (f1.centroid.x - mx) * nx + (f1.centroid.y - my) * ny;
        const side2 = (f2.centroid.x - mx) * nx + (f2.centroid.y - my) * ny;
        const s1 = (f1.plane.A * nx + f1.plane.B * ny) * (side1 >= 0 ? 1 : -1);
        const s2 = (f2.plane.A * nx + f2.plane.B * ny) * (side2 >= 0 ? 1 : -1);
        const eps = 1e-3;
        const seg = [{ x: a.x, y: a.y }, { x: b.x, y: b.y }];
        if (s1 < -eps && s2 < -eps) {
          const ha = heightOn(f1.plane, a);
          const hb = heightOn(f1.plane, b);
          if (Math.abs(ha - hb) <= Math.max(0.012, planLen * 0.0015)) lines.ridges.push(seg);
          else lines.hips.push(seg);
        } else if (s1 > eps && s2 > eps) {
          lines.valleys.push(seg);
        }
        return;
      }
      if (refs.length === 1 && entry.refs.length === 1) {
        const a = entry.a;
        const b = entry.b;
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        if (!onOutline(mid)) return;
        const f = rawFaces[refs[0].fi];
        const h = Math.max(0, heightOn(f.plane, mid));
        const seg = [{ x: a.x, y: a.y }, { x: b.x, y: b.y }];
        if (h <= 0.06) lines.eaves.push(seg);
        else lines.rakes.push(seg);
      }
    });
    lines.ridges = rpMergeSegments(lines.ridges);
    lines.hips = rpMergeSegments(lines.hips);
    lines.valleys = rpMergeSegments(lines.valleys);
    lines.rakes = rpMergeSegments(lines.rakes);
    lines.eaves = rpMergeSegments(lines.eaves);
    return lines;
  };
  /* Split an axis-aligned outline into the rectangles that frame it. Try both
     cuts at a re-entrant corner and keep the split that leaves the largest main
     wing, so an L keeps its long main gable instead of cutting the corner off. */
  var rpRectPartitions = (poly = [], depth = 0) => {
    const pts = rpDropCollinear(rpDedupe(poly));
    if (pts.length <= 4 || depth > 5) return [pts];
    let reflex = -1;
    for (let i = 0; i < pts.length; i += 1) {
      const prev = pts[(i + pts.length - 1) % pts.length];
      const p = pts[i];
      const next = pts[(i + 1) % pts.length];
      const cross = (p.x - prev.x) * (next.y - p.y) - (p.y - prev.y) * (next.x - p.x);
      if (cross < -5) { reflex = i; break; }
    }
    if (reflex < 0) return [pts];
    const corner = pts[reflex];
    let best = null;
    let bestScore = -1;
    for (const cut of [{ axis: "x", value: corner.x }, { axis: "y", value: corner.y }]) {
      const a = rpDropCollinear(rpClipHalf(pts, cut.axis, cut.value, true));
      const b = rpDropCollinear(rpClipHalf(pts, cut.axis, cut.value, false));
      if (a.length < 3 || b.length < 3 || rpAreaFt(a) <= 10 || rpAreaFt(b) <= 10) continue;
      const parts = [...rpRectPartitions(a, depth + 1), ...rpRectPartitions(b, depth + 1)];
      const score = parts.reduce((sum, part) => {
        const area = rpAreaFt(part);
        return sum + area * area;
      }, 0);
      if (score > bestScore) { best = parts; bestScore = score; }
    }
    return best || [pts];
  };
  /* Exact gable roof for a rectangular or rectilinear (L, T, U, cross) outline,
     at any plan rotation. Each wing is framed as its own gable at the common
     pitch; a lower cross wing runs into the main roof and stops at their valley
     planes, so ridges stay straight and L-shapes get true valleys and gable ends. */
  var rpSolveRectGable = (outline = [], { pitch = 6 } = {}) => {
    try {
      if (!Array.isArray(outline) || outline.length < 4) return null;
      const clean = rpCleanPoly(outline, 0.02);
      if (clean.length < 4) return null;
      const n = clean.length;
      const edgeList = [];
      for (let i = 0; i < n; i += 1) {
        const a = clean[i];
        const b = clean[(i + 1) % n];
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        if (len > 0.05) edgeList.push({ a, b, len, angle: Math.atan2(b.y - a.y, b.x - a.x) });
      }
      if (edgeList.length < 4) return null;
      const longest = edgeList.slice().sort((a, b) => b.len - a.len)[0];
      const angle = longest.angle;
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      const toLocal = (p) => ({ x: p.x * c + p.y * s, y: -p.x * s + p.y * c });
      const toWorld = (p) => ({ x: p.x * c - p.y * s, y: p.x * s + p.y * c });
      let local = clean.map(toLocal);
      if (rpSignedArea(local) < 0) local.reverse();
      for (let i = 0; i < local.length; i += 1) {
        const a = local[i];
        const b = local[(i + 1) % local.length];
        const dx = Math.abs(b.x - a.x);
        const dy = Math.abs(b.y - a.y);
        const len = Math.hypot(dx, dy) || 1;
        if (Math.min(dx, dy) / len > 0.035) return null;
      }
      /* Satellite outlines carry a few inches of drift at corners, which can leave
         a wing with a tiny slanted edge or a backward spike. Cluster nearly equal
         coordinates onto one wall line before splitting into rectangles. */
      const snapWallLines = (values, tol = 0.5) => {
        const groups = [];
        values.slice().sort((a, b) => a - b).forEach((v) => {
          const last = groups[groups.length - 1];
          if (last && Math.abs(v - last.mean) <= tol) {
            last.vals.push(v);
            last.mean = last.vals.reduce((sum, n) => sum + n, 0) / last.vals.length;
          } else {
            groups.push({ vals: [v], mean: v });
          }
        });
        return values.map((v) => groups.slice().sort((a, b) => Math.abs(v - a.mean) - Math.abs(v - b.mean))[0].mean);
      };
      const snapX = snapWallLines(local.map((p) => p.x));
      const snapY = snapWallLines(local.map((p) => p.y));
      local = rpDropCollinear(rpCleanPoly(local.map((p, i) => ({ x: snapX[i], y: snapY[i] })), 0.05));
      if (local.length < 4) return null;
      const rects = rpRectPartitions(local);
      if (!rects.length || !rects.every((r) => r.length === 4 && rpIsAxisAligned(r, 0.08) && rpAreaFt(r) > 10)) return null;
      const rise = Math.max(0.01, rpNum(pitch, 6) / 12);
      const boxes = rects.map((r) => rpRectBox(r));
      const mainIndex = boxes.map((box, i) => ({
        i,
        area: (box.maxX - box.minX) * (box.maxY - box.minY),
        long: Math.max(box.maxX - box.minX, box.maxY - box.minY)
      })).sort((a, b) => b.area - a.area || b.long - a.long)[0].i;
      const mainBox = boxes[mainIndex];
      const mainLongAxis = (mainBox.maxX - mainBox.minX) >= (mainBox.maxY - mainBox.minY) ? "x" : "y";
      const makeWing = (box, axis) => {
        const width = box.maxX - box.minX;
        const height = box.maxY - box.minY;
        const cx = (box.minX + box.maxX) / 2;
        const cy = (box.minY + box.maxY) / 2;
        const wing = { box, axis, cx, cy, rules: [], planes: [] };
        if (axis === "x") {
          wing.rules.push([0, -1, box.minY], [0, 1, -box.maxY]);
          wing.planes.push({ nx: 0, ny: 1, c: -box.minY }, { nx: 0, ny: -1, c: box.maxY });
          wing.ridgeVal = cy;
          wing.ridgeHeight = rise * height / 2;
        } else {
          wing.rules.push([-1, 0, box.minX], [1, 0, -box.maxX]);
          wing.planes.push({ nx: 1, ny: 0, c: -box.minX }, { nx: -1, ny: 0, c: box.maxX });
          wing.ridgeVal = cx;
          wing.ridgeHeight = rise * width / 2;
        }
        return wing;
      };
      const wings = boxes.map((box, i) => {
        const w = box.maxX - box.minX;
        const h = box.maxY - box.minY;
        let axis;
        if (i === mainIndex) axis = w >= h ? "x" : "y";
        else axis = mainLongAxis === "x" ? "y" : "x";
        return makeWing(box, axis);
      });
      const main = wings[mainIndex];
      wings.forEach((wing, i) => {
        if (i === mainIndex) return;
        if (wing.axis === main.axis) return;
        if (wing.ridgeHeight > main.ridgeHeight + 0.05) return;
        if (main.axis === "x") {
          wing.rules.push(wing.cy >= main.ridgeVal ? [0, -1, main.ridgeVal] : [0, 1, -main.ridgeVal]);
        } else {
          wing.rules.push(wing.cx >= main.ridgeVal ? [-1, 0, main.ridgeVal] : [1, 0, -main.ridgeVal]);
        }
      });
      const validAt = (wing, x, y) => wing.rules.every(([a, b, cc]) => a * x + b * y + cc <= 1e-6);
      const heightAtLocal = (x, y) => {
        let best = 0;
        wings.forEach((wing) => {
          if (!validAt(wing, x, y)) return;
          const p0 = wing.planes[0];
          const p1 = wing.planes[1];
          const h = Math.min(p0.nx * x + p0.ny * y + p0.c, p1.nx * x + p1.ny * y + p1.c) * rise;
          if (h > best) best = h;
        });
        return Math.max(0, best);
      };
      const planeKey = (i, p) => `gable|${i}|${p}`;
      const planes = [];
      wings.forEach((wing, i) => {
        wing.planes.forEach((p, pi) => {
          const plane = {
            nx: p.nx, ny: p.ny, c: p.c,
            A: rise * p.nx, B: rise * p.ny, C: rise * p.c,
            key: planeKey(i, pi), wing: i, plane: pi
          };
          planes.push(plane);
        });
      });
      const rawFaces = [];
      const tris = rpPolyTriangulate(local);
      const clipRules = (poly, rules) => {
        let out = poly;
        for (let i = 0; i < rules.length; i += 1) {
          out = rpClipHalfPlane(out, rules[i][0], rules[i][1], rules[i][2]);
          if (out.length < 3) return [];
        }
        return out;
      };
      tris.forEach((tri) => {
        const T = tri.map((k) => ({ x: local[k].x, y: local[k].y }));
        wings.forEach((wing, wi) => {
          wing.planes.forEach((qp, qi) => {
            const mate = wing.planes[1 - qi];
            let region = clipRules(T, wing.rules);
            if (region.length < 3) return;
            region = rpClipHalfPlane(region, qp.nx - mate.nx, qp.ny - mate.ny, qp.c - mate.c);
            if (region.length < 3) return;
            let pieces = [region];
            wings.forEach((other, oi) => {
              if (oi === wi || !pieces.length) return;
              let bad = clipRules(T, other.rules);
              if (bad.length < 3) return;
              bad = rpClipHalfPlane(bad, qp.nx - other.planes[0].nx, qp.ny - other.planes[0].ny, qp.c - other.planes[0].c);
              if (bad.length < 3) return;
              bad = rpClipHalfPlane(bad, qp.nx - other.planes[1].nx, qp.ny - other.planes[1].ny, qp.c - other.planes[1].c);
              if (bad.length < 3 || rpAreaFt(bad) < 1e-4) return;
              const next = [];
              pieces.forEach((pc) => {
                rpSubtractConvex(pc, bad).forEach((part) => {
                  if (part.length >= 3 && rpAreaFt(part) > 0.015) next.push(part);
                });
              });
              pieces = next;
            });
            const plane = planes.find((p) => p.wing === wi && p.plane === qi);
            pieces.forEach((pc) => {
              const cleanPc = rpCleanPoly(pc, 0.01);
              if (cleanPc.length < 3 || rpAreaFt(cleanPc) <= 0.015) return;
              const z = cleanPc.map((p) => Math.max(0, rise * (qp.nx * p.x + qp.ny * p.y + qp.c)));
              rawFaces.push({
                planeIndex: wi * 2 + qi,
                plane,
                key: plane.key,
                poly: cleanPc,
                z,
                centroid: rpPolyCentroid(cleanPc),
                area: rpAreaFt(cleanPc)
              });
            });
          });
        });
      });
      if (!rawFaces.length) return null;
      const totalArea = rawFaces.reduce((sum, f) => sum + f.area, 0);
      const polyArea = rpAreaFt(local);
      const coverage = polyArea > 0.1 ? totalArea / polyArea : 0;
      if (coverage < 0.82) return null;
      const localLines = rpFaceLines(local, rawFaces);
      const mapSeg = ([a, b]) => [toWorld(a), toWorld(b)];
      const lines = {
        ridges: localLines.ridges.map(mapSeg),
        hips: localLines.hips.map(mapSeg),
        valleys: localLines.valleys.map(mapSeg),
        rakes: localLines.rakes.map(mapSeg),
        eaves: localLines.eaves.map(mapSeg)
      };
      const lenSum = (list) => list.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);
      const worldPlanes = planes.map((p) => ({
        nx: p.nx * c - p.ny * s,
        ny: p.nx * s + p.ny * c,
        c: p.c,
        A: rise * (p.nx * c - p.ny * s),
        B: rise * (p.nx * s + p.ny * c),
        C: rise * p.c,
        key: p.key
      }));
      const worldFaces = rawFaces.map((f) => {
        const plane = worldPlanes[f.planeIndex];
        const poly2 = f.poly.map(toWorld);
        return {
          planeIndex: f.planeIndex,
          plane,
          key: f.key,
          poly: poly2,
          z: f.z.slice(),
          centroid: toWorld(f.centroid),
          area: f.area
        };
      });
      const heightAt = (x, y) => {
        const lp = { x: x * c + y * s, y: -x * s + y * c };
        return heightAtLocal(lp.x, lp.y);
      };
      const factor = rpPitchFactor(pitch);
      return {
        ok: true,
        coverage,
        planes: worldPlanes,
        faces: worldFaces,
        heightAt,
        lines,
        runs: {
          ridgeFt: lenSum(lines.ridges),
          hipFt: lenSum(lines.hips) * factor,
          valleyFt: lenSum(lines.valleys) * factor,
          rakeFt: lenSum(lines.rakes) * factor,
          eaveFt: lenSum(lines.eaves)
        }
      };
    } catch (err) {
      return null;
    }
  };

  var rpRoofGeometry = (ring = [], { pitch = 6, roofType = "", overhangFt = RP_OVERHANG_FT } = {}) => {
    const footprint = rpPlanPoints(ring);
    if (footprint.length < 3) return { ok: false };
    const overhang = Math.max(0, Math.min(4, rpNum(overhangFt, RP_OVERHANG_FT)));
    const eave = overhang > 0 ? rpOffset(footprint, overhang) : footprint.map((p) => ({ x: p.x, y: p.y }));
    if (eave.length < 3) return { ok: false };
    if (rpSignedArea(eave) < 0) eave.reverse();
    const slope = rpPitchFactor(pitch);
    /* Valleys and hips run diagonally across two roof planes, so their rise per foot
       is the pitch slope divided by sqrt(2); they are shorter than a rake of the same plan length. */
    const diagFactor = Math.sqrt((1 + slope * slope) / 2);
    const planSqFt = rpAreaFt(eave);
    const kind = /hip|pyramid/i.test(String(roofType))
      ? "hip"
      : /shed|mono|flat/i.test(String(roofType))
        ? "shed"
        : "gable";
    const xs = eave.map((p) => p.x);
    const ys = eave.map((p) => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const spanX = Math.max(1, maxX - minX);
    const spanY = Math.max(1, maxY - minY);
    const ridge = [];
    const hips = [];
    const valleys = [];
    const rakes = [];
    let faces = [];
    let roofPlanes = [];
    let heightAt = null;
    let ridgeFt = 0;
    let hipFt = 0;
    let valleyFt = 0;
    let rakeFt = 0;
    let eaveFt = rpPerimeterFt(eave);
    let flatRakeFt = 0;
    const reflexCorners = () => eave.filter((p, i) => {
      const prev = eave[(i + eave.length - 1) % eave.length];
      const next = eave[(i + 1) % eave.length];
      return (p.x - prev.x) * (next.y - p.y) - (p.y - prev.y) * (next.x - p.x) < 0;
    });
    if (kind === "hip") {
      const exact = rpSolveRoofPlanes(eave, { pitch });
      if (exact && exact.ok && exact.coverage >= 0.88) {
        const plen = (list) => list.reduce((s, [a, b]) => s + Math.hypot(b.x - a.x, b.y - a.y), 0);
        exact.lines.ridges.forEach((s) => ridge.push(s));
        exact.lines.hips.forEach((s) => hips.push(s));
        exact.lines.valleys.forEach((s) => valleys.push(s));
        exact.lines.rakes.forEach((s) => rakes.push(s));
        faces = exact.faces;
        roofPlanes = exact.planes;
        heightAt = exact.heightAt;
        ridgeFt = plen(ridge);
        hipFt = plen(hips);
        valleyFt = plen(valleys);
        rakeFt = plen(rakes);
        eaveFt = plen(exact.lines.eaves);
        flatRakeFt = 0;
      } else {
      const rects = rpIsAxisAligned(eave) ? rpSplitRectilinear(eave) : [];
      const framed = rects.length > 0 && rects.every((rect) => rect.length === 4 && rpIsAxisAligned(rect) && rpAreaFt(rect) > 12);
      if (framed) {
        const parts = rpRectParts(rects);
        /* Splitting the outline into rectangles also makes hips and ridges for the
           hidden split lines inside the roof. Only lines that start at an outside
           (convex) corner of the eave, or meet a real line, show on the roof. */
        const convexCorners = eave.map((p, i) => {
          const prev = eave[(i + eave.length - 1) % eave.length];
          const next = eave[(i + 1) % eave.length];
          const cross = (p.x - prev.x) * (next.y - p.y) - (p.y - prev.y) * (next.x - p.x);
          return { x: p.x, y: p.y, convex: cross >= 0 };
        }).filter((p) => p.convex);
        const atConvex = (p) => convexCorners.some((c) => Math.hypot(c.x - p.x, c.y - p.y) < 0.9);
        const realHips = parts.hips.filter(([a, b]) => atConvex(a) || atConvex(b));
        realHips.forEach((segment) => hips.push(segment));
        hipFt = realHips.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);
        eaveFt = Math.max(0, parts.eaveFt - 2 * rpSharedJunctionFt(rects));
        /* The valley runs from the re-entrant corner up to the nearest end of the main
           ridge, which is where the two roof planes meet on an L or a T. */
        const mainRidge = parts.ridges
          .slice()
          .sort((a, b) => Math.hypot(b[1].x - b[0].x, b[1].y - b[0].y) - Math.hypot(a[1].x - a[0].x, a[1].y - a[0].y))[0];
        reflexCorners().forEach((corner) => {
          if (!mainRidge) return;
          const near = [mainRidge[0], mainRidge[1]].reduce((best, end) => (
            Math.hypot(end.x - corner.x, end.y - corner.y) < Math.hypot(best.x - corner.x, best.y - corner.y) ? end : best
          ), mainRidge[0]);
          const run = Math.hypot(near.x - corner.x, near.y - corner.y);
          if (run > 1 && run < 90) {
            valleys.push([corner, near]);
            valleyFt += run;
          }
        });
        /* Keep a ridge only when an end touches a real hip end, a valley end or another
           kept ridge; a floating ridge in the middle of a roof face is a split line. */
        const anchors = [];
        realHips.forEach(([a, b]) => anchors.push(a, b));
        valleys.forEach(([a, b]) => anchors.push(a, b));
        const touch = (p, list, tol = 1.4) => list.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < tol);
        const realRidges = [];
        let grew = true;
        parts.ridges.forEach((seg) => { if (touch(seg[0], anchors) || touch(seg[1], anchors)) realRidges.push(seg); });
        while (grew) {
          grew = false;
          parts.ridges.forEach((seg) => {
            if (realRidges.includes(seg)) return;
            const ends = [seg[0], seg[1]];
            const joined = realRidges.some((r2) => touch(r2[0], ends) || touch(r2[1], ends));
            if (joined) { realRidges.push(seg); grew = true; }
          });
        }
        realRidges.forEach((segment) => ridge.push(segment));
        ridgeFt = realRidges.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);
      } else {
        const medial = rpMedial(eave);
        const far = rpFarPoints(medial.ring);
        if (far && far.distance > 1) {
          ridge.push([far.a, far.b]);
          ridgeFt = far.distance;
        }
        eave.forEach((p, i) => {
          const trace = medial.traces[i] || [];
          const end = trace[trace.length - 1];
          if (!end) return;
          const run = Math.hypot(end.x - p.x, end.y - p.y);
          if (run < 1) return;
          const prev = eave[(i + eave.length - 1) % eave.length];
          const next = eave[(i + 1) % eave.length];
          const cross = (p.x - prev.x) * (next.y - p.y) - (p.y - prev.y) * (next.x - p.x);
          if (cross >= 0) {
            /* A hip runs from the outside corner to the ridge, so it stops where it
               meets the ridge instead of carrying on to the middle of the roof. */
            let hipStop = end;
            let bestD = Infinity;
            ridge.forEach(([ra, rb]) => {
              const vx = rb.x - ra.x;
              const vy = rb.y - ra.y;
              const len2 = vx * vx + vy * vy || 1;
              const t = Math.max(0, Math.min(1, ((p.x - ra.x) * vx + (p.y - ra.y) * vy) / len2));
              const q = { x: ra.x + vx * t, y: ra.y + vy * t };
              const d = Math.hypot(q.x - p.x, q.y - p.y);
              if (d > 0.5 && d < bestD) { bestD = d; hipStop = q; }
            });
            hips.push([p, hipStop]);
            hipFt += Math.hypot(hipStop.x - p.x, hipStop.y - p.y);
          } else {
            /* A valley runs from the re-entrant corner up to the ridge, so it is cut where
               it meets it rather than carried past the far side. */
            const reach = { x: p.x + (end.x - p.x) * 1.8, y: p.y + (end.y - p.y) * 1.8 };
            let stop = end;
            ridge.forEach(([ra, rb]) => {
              const hit = rpSegmentHit(p, reach, ra, rb);
              if (hit) {
                const dHit = Math.hypot(hit.x - p.x, hit.y - p.y);
                if (dHit > 0.5 && dHit <= Math.hypot(stop.x - p.x, stop.y - p.y) + 0.01) stop = hit;
              }
            });
            valleys.push([p, stop]);
            valleyFt += Math.hypot(stop.x - p.x, stop.y - p.y);
          }
        });
      }
      }
    } else if (kind === "shed") {
      /* Turn a shed onto its longest wall so the single low eave and the two end-wall
         rakes are measured on the real outline instead of treating the whole perimeter
         as eave. The high edge is tracked as an accessory edge, not an eave. */
      let longest = null;
      eave.forEach((p, i) => {
        const q = eave[(i + 1) % eave.length];
        const len = Math.hypot(q.x - p.x, q.y - p.y);
        if (!longest || len > longest.len) longest = { len, angle: Math.atan2(q.y - p.y, q.x - p.x) };
      });
      const angle = longest ? longest.angle : 0;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const cx = (minX + maxX) / 2;
      const cy = (minY + maxY) / 2;
      const toAxis = (p) => ({ x: (p.x - cx) * cos + (p.y - cy) * sin, y: -(p.x - cx) * sin + (p.y - cy) * cos });
      const fromAxis = (p) => ({ x: cx + p.x * cos - p.y * sin, y: cy + p.x * sin + p.y * cos });
      const axis = eave.map(toAxis);
      const axisX = axis.map((p) => p.x);
      const axisY = axis.map((p) => p.y);
      const aMinX = Math.min(...axisX);
      const aMaxX = Math.max(...axisX);
      const aMinY = Math.min(...axisY);
      const aMaxY = Math.max(...axisY);
      const longSpan = aMaxX - aMinX;
      const highA = fromAxis({ x: aMinX, y: aMaxY });
      const highB = fromAxis({ x: aMaxX, y: aMaxY });
      eaveFt = longSpan;
      const edges = eave.map((p, i) => {
        const q = eave[(i + 1) % eave.length];
        return { p, q, len: Math.hypot(q.x - p.x, q.y - p.y) };
      });
      edges.slice().sort((a, b) => a.len - b.len).slice(0, 2).forEach((edge) => {
        rakes.push([edge.p, edge.q]);
        rakeFt += edge.len;
      });
      rakes.push([highA, highB]);
      flatRakeFt = longSpan;
      ridgeFt = 0;
      const rise = rpNum(pitch, 6) / 12;
      heightAt = (x, y) => Math.max(0, rise * (-(x - cx) * sin + (y - cy) * cos - aMinY));
      const shedPoly = eave.map((p) => ({ x: p.x, y: p.y }));
      const shedPlane = {
        nx: -sin, ny: cos, c: cx * sin - cy * cos - aMinY,
        A: -rise * sin, B: rise * cos, C: rise * (cx * sin - cy * cos - aMinY)
      };
      faces = [{
        poly: shedPoly,
        z: shedPoly.map((p) => heightAt(p.x, p.y)),
        planeKey: "shed",
        area: planSqFt,
        centroid: rpPolyCentroid(shedPoly),
        plane: shedPlane
      }];
      roofPlanes = [shedPlane];
    } else {
      const edgeList = eave.map((p, i) => {
        const q = eave[(i + 1) % eave.length];
        const dx = q.x - p.x;
        const dy = q.y - p.y;
        const len = Math.hypot(dx, dy) || 1;
        return { index: i, len, ux: dx / len, uy: dy / len };
      });
      const longestEdge = edgeList.slice().sort((a, b) => b.len - a.len)[0];
      const ridgeDir = longestEdge ? { x: longestEdge.ux, y: longestEdge.uy } : { x: 1, y: 0 };
      const isConvex = eave.every((p, i) => {
        const prev = eave[(i + eave.length - 1) % eave.length];
        const next = eave[(i + 1) % eave.length];
        return (p.x - prev.x) * (next.y - p.y) - (p.y - prev.y) * (next.x - p.x) >= -1e-4;
      });
      let activeIdx;
      if (isConvex) {
        activeIdx = edgeList.filter((e) => Math.abs(e.ux * ridgeDir.x + e.uy * ridgeDir.y) > 0.72).map((e) => e.index);
      } else {
        /* On a cross-gable footprint the two short end walls are the first rakes;
           every other eave rises to its own ridge and the wings meet in valleys. */
        const short = edgeList.slice().sort((a, b) => a.len - b.len);
        const skip = new Set([short[0] && short[0].index, short[1] && short[1].index]);
        activeIdx = edgeList.filter((e) => !skip.has(e.index)).map((e) => e.index);
      }
      /* Rectilinear gable roofs (including rotated L, T, U and cross plans) use
         their own wing solver, so each wing is a true gable with straight ridges
         and valleys. Other outlines use the exact convex planes or the fallback. */
      let solvedGable = rpSolveRectGable(eave, { pitch });
      if (solvedGable && (!solvedGable.ok || solvedGable.coverage < 0.82)) solvedGable = null;
      if (!solvedGable && isConvex && activeIdx && activeIdx.length >= 2) solvedGable = rpSolveRoofPlanes(eave, { pitch, active: activeIdx, gable: true });
      if (!solvedGable && isConvex) {
        const allEaves = rpSolveRoofPlanes(eave, { pitch, gable: true });
        if (allEaves && allEaves.ok && allEaves.coverage >= 0.88) solvedGable = allEaves;
      }
      if (solvedGable && solvedGable.ok && solvedGable.coverage >= 0.88) {
        const plen = (list) => list.reduce((s, [a, b]) => s + Math.hypot(b.x - a.x, b.y - a.y), 0);
        solvedGable.lines.ridges.forEach((s) => ridge.push(s));
        solvedGable.lines.hips.forEach((s) => hips.push(s));
        solvedGable.lines.valleys.forEach((s) => valleys.push(s));
        solvedGable.lines.rakes.forEach((s) => rakes.push(s));
        faces = solvedGable.faces;
        roofPlanes = solvedGable.planes;
        heightAt = solvedGable.heightAt;
        ridgeFt = plen(ridge);
        hipFt = plen(hips);
        valleyFt = plen(valleys);
        rakeFt = plen(rakes);
        eaveFt = plen(solvedGable.lines.eaves);
        flatRakeFt = 0;
      } else {
      /* The ridge of a gable runs along the building, not along north, so the outline is
         turned onto its own longest wall and the ridge, the two rakes and the eaves are
         worked out there before being turned back. */
      /* The ridge of a gable runs along the building, not along north, so the outline is
         turned onto its own longest wall and the ridge, the two rakes and the eaves are
         worked out there before being turned back. */
      let longest = null;
      eave.forEach((p, i) => {
        const q = eave[(i + 1) % eave.length];
        const len = Math.hypot(q.x - p.x, q.y - p.y);
        if (!longest || len > longest.len) longest = { len, angle: Math.atan2(q.y - p.y, q.x - p.x) };
      });
      const angle = longest ? longest.angle : 0;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const cx = (minX + maxX) / 2;
      const cy = (minY + maxY) / 2;
      const toAxis = (p) => ({ x: (p.x - cx) * cos + (p.y - cy) * sin, y: -(p.x - cx) * sin + (p.y - cy) * cos });
      const fromAxis = (p) => ({ x: cx + p.x * cos - p.y * sin, y: cy + p.x * sin + p.y * cos });
      const axis = eave.map(toAxis);
      const axisX = axis.map((p) => p.x);
      const axisY = axis.map((p) => p.y);
      const aMinX = Math.min(...axisX);
      const aMaxX = Math.max(...axisX);
      const aMinY = Math.min(...axisY);
      const aMaxY = Math.max(...axisY);
      const half = (aMinY + aMaxY) / 2;
      const a = fromAxis({ x: aMinX, y: half });
      const b = fromAxis({ x: aMaxX, y: half });
      ridge.push([a, b]);
      ridgeFt = aMaxX - aMinX;
      const shortSpan = aMaxY - aMinY;
      /* On a gable the rakes are the two end walls: in plan they are the outline edges
         at each end of the ridge, one full short span at each end. */
      const ridgeDirection = { x: cos, y: sin };
      [a, b].forEach((end) => {
        let index = -1;
        let nearest = Infinity;
        eave.forEach((p, i) => {
          const d = Math.hypot(p.x - end.x, p.y - end.y);
          if (d < nearest) {
            nearest = d;
            index = i;
          }
        });
        if (index < 0) return;
        const options = [
          [eave[(index - 1 + eave.length) % eave.length], eave[index]],
          [eave[index], eave[(index + 1) % eave.length]]
        ];
        let edge = null;
        options.forEach(([p, q]) => {
          const len = Math.hypot(q.x - p.x, q.y - p.y);
          if (len < 1) return;
          const dot = Math.abs(((q.x - p.x) * ridgeDirection.x + (q.y - p.y) * ridgeDirection.y) / len);
          if (!edge || dot < edge.dot) edge = { p, q, len, dot };
        });
        if (!edge) return;
        rakes.push([edge.p, edge.q]);
        rakeFt += edge.len;
      });
      eaveFt = Math.max(0, rpPerimeterFt(eave) - 2 * shortSpan);
      }
    }
    return {
      ok: true,
      kind,
      pitch: rpNum(pitch, 6),
      slope,
      overhangFt: overhang,
      points: eave,
      footprint,
      ridge,
      hips,
      valleys,
      rakes,
      faces,
      planes: roofPlanes,
      heightAt,
      planSqFt: rpRound(planSqFt, 1),
      roofSqFt: Math.round(planSqFt * slope),
      runs: {
        ridgeLF: Math.round(ridgeFt),
        hipLF: Math.round(hipFt * diagFactor),
        valleyLF: Math.round(valleyFt * diagFactor),
        rakesLF: Math.round(rakeFt * slope + flatRakeFt),
        eavesLF: Math.round(eaveFt)
      }
    };
  };
  /* The sheet itself: a framed plan with the runs labelled on the drawing, the overall
     dimensions, a north arrow, a scale bar and a legend, and the areas and runs printed
     beside it. Used by the quote and the work order so both carry the same drawing. */
