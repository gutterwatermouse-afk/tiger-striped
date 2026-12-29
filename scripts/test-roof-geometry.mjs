// Measured roof geometry check: outlines, straight roof lines, face heights and
// takeoff runs for rectangle, L, T, U, clipped and irregular roofs, including
// rotated L-shaped gables at 28 degrees.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const code = fs.readFileSync('src/js/roof-plan.js', 'utf8');
const ctx = { console, Math, Number, Array, Object, Map, Set, JSON, isFinite, parseFloat };
vm.createContext(ctx);
vm.runInContext(code + '\nthis.__rp = { rpRoofGeometry };', ctx);
const { rpRoofGeometry } = ctx.__rp;

const FT_LAT = 110574 * 3.280839895;
function toRing(pts, lat0 = 51.1, lon0 = -114.1) {
  const mPerDeg = 111320 * Math.cos(lat0 * Math.PI / 180) * 3.280839895;
  return pts.map((p) => ({ lat: lat0 + p.y / FT_LAT, lon: lon0 + p.x / mPerDeg }));
}
function rot(pts, deg, dx = 0, dy = 0) {
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return pts.map((p) => ({ x: p.x * c - p.y * s + dx, y: p.x * s + p.y * c + dy }));
}
function rect(w, h) { return [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }]; }
function lshape(w1, w2, l1, l2) {
  return [
    { x: 0, y: 0 }, { x: l1, y: 0 }, { x: l1, y: w1 }, { x: w2, y: w1 },
    { x: w2, y: l2 }, { x: 0, y: l2 }
  ];
}
function clippedRect(w, h, cut) {
  return [{ x: 0, y: 0 }, { x: w - cut, y: 0 }, { x: w, y: cut }, { x: w, y: h }, { x: 0, y: h }];
}
function tshape(w1, w2, l1, l2) {
  return [
    { x: 0, y: 0 }, { x: l1, y: 0 }, { x: l1, y: w1 }, { x: (l1 + w2) / 2, y: w1 },
    { x: (l1 + w2) / 2, y: l2 }, { x: (l1 - w2) / 2, y: l2 }, { x: (l1 - w2) / 2, y: w1 }, { x: 0, y: w1 }
  ];
}
function ushape(w, l1, l2, arm) {
  return [
    { x: 0, y: 0 }, { x: l1, y: 0 }, { x: l1, y: l2 }, { x: l1 - arm, y: l2 },
    { x: l1 - arm, y: w }, { x: arm, y: w }, { x: arm, y: l2 }, { x: 0, y: l2 }
  ];
}
function irregular() {
  return [
    { x: 0, y: 4 }, { x: 10, y: 0 }, { x: 30, y: 3 }, { x: 43, y: 12 }, { x: 40, y: 24 },
    { x: 31, y: 30 }, { x: 28, y: 22 }, { x: 15, y: 26 }, { x: 8, y: 21 }, { x: 0, y: 16 }
  ];
}
function plen([a, b]) { return Math.hypot(b.x - a.x, b.y - a.y); }

function check(name, pts, opts, expect = {}) {
  const ring = pts[0] && Number.isFinite(pts[0].lat) ? pts : toRing(pts);
  const geo = rpRoofGeometry(ring, opts);
  assert.ok(geo && geo.ok, `${name}: no roof geometry was built`);
  const issues = [];
  const wantKind = expect.kind || opts.roofType;
  if (geo.kind !== wantKind) issues.push(`kind ${geo.kind}, expected ${wantKind}`);
  const allLines = {
    ridge: geo.ridge, hip: geo.hips, valley: geo.valleys, rake: geo.rakes,
    eave: geo.points.map((p, i) => [p, geo.points[(i + 1) % geo.points.length]])
  };
  for (const key of ['ridge', 'hip', 'valley', 'rake']) {
    for (const seg of allLines[key]) {
      const l = plen(seg);
      if (l < 0.2) issues.push(`${key} tiny ${l.toFixed(2)}`);
      // Both ends must touch another roof line, a valley, a ridge, a hip or an eave.
      for (const pt of seg) {
        let best = Infinity;
        for (const k2 of ['ridge', 'hip', 'valley', 'rake', 'eave']) {
          for (const s2 of allLines[k2]) {
            if (s2 === seg) continue;
            const [a, b] = s2;
            const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1;
            const t = Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / l2));
            best = Math.min(best, Math.hypot(pt.x - (a.x + dx * t), pt.y - (a.y + dy * t)));
          }
        }
        if (best > 0.6) issues.push(`${key} dangling end ${best.toFixed(2)} at ${pt.x.toFixed(1)},${pt.y.toFixed(1)}`);
      }
    }
  }
  let areaSum = 0;
  for (const f of geo.faces || []) {
    areaSum += f.area;
    for (let i = 0; i < f.poly.length; i += 1) {
      const p = f.poly[i];
      const h = geo.heightAt ? geo.heightAt(p.x, p.y) : null;
      if (h != null && Math.abs(h - f.z[i]) > 0.02 && Math.abs(h) > 0.02) {
        issues.push(`face z ${f.z[i].toFixed(2)} vs heightAt ${h.toFixed(2)} at ${p.x.toFixed(1)},${p.y.toFixed(1)}`);
      }
    }
  }
  if (Math.abs(areaSum - geo.planSqFt) > Math.max(1.5, geo.planSqFt * 0.015)) {
    issues.push(`faces cover ${areaSum.toFixed(1)} of ${geo.planSqFt.toFixed(1)} sq ft`);
  }
  for (const [key, prop] of [['ridge', 'ridge'], ['hip', 'hips'], ['valley', 'valleys'], ['rake', 'rakes']]) {
    if (expect[key] != null && geo[prop].length !== expect[key]) {
      issues.push(`${key} lines ${geo[prop].length}, expected ${expect[key]}`);
    }
  }
  assert.deepEqual(issues, [], `${name}: ${issues.slice(0, 4).join('; ')}`);
  console.log(`ok · ${name} · ${geo.kind} · ${geo.roofSqFt} sf · ridge ${geo.runs.ridgeLF} / hip ${geo.runs.hipLF} / valley ${geo.runs.valleyLF} / rake ${geo.runs.rakesLF}`);
  return geo;
}

try {
  check('rect 40x20 hip', rect(40, 20), { roofType: 'hip', pitch: 6 }, { hips: 4 });
  check('rot rect 40x20 hip 28deg', rot(rect(40, 20), 28), { roofType: 'hip', pitch: 6 }, { hips: 4 });
  check('L-shape hip axis', lshape(14, 14, 44, 34), { roofType: 'hip', pitch: 6 }, { valleys: 1 });
  check('rot L-shape hip 28deg', rot(lshape(14, 14, 44, 34), 28), { roofType: 'hip', pitch: 6 }, { valleys: 1 });
  check('clipped corner hip rot 20deg', rot(clippedRect(40, 24, 8), 20), { roofType: 'hip', pitch: 6 });
  check('rot rect 40x20 gable 28deg', rot(rect(40, 20), 28), { roofType: 'gable', pitch: 6 }, { hips: 0, ridges: 1, rakes: 2 });
  const axisL = check('L gable axis', lshape(14, 14, 44, 34), { roofType: 'gable', pitch: 6 }, { hips: 0, ridges: 2, valleys: 2, rakes: 3 });
  const rotL = check('rot L gable 28deg', rot(lshape(14, 14, 44, 34), 28), { roofType: 'gable', pitch: 6 }, { hips: 0, ridges: 2, valleys: 2, rakes: 3 });
  assert.equal(rotL.runs.ridgeLF, axisL.runs.ridgeLF, 'rot L gable: rotated ridge run differs from axis-aligned roof');
  assert.equal(rotL.runs.valleyLF, axisL.runs.valleyLF, 'rot L gable: rotated valley run differs from axis-aligned roof');
  assert.equal(rotL.runs.rakesLF, axisL.runs.rakesLF, 'rot L gable: rotated rake run differs from axis-aligned roof');
  check('rot rect shed', rot(rect(40, 20), 20), { roofType: 'shed', pitch: 6 });
  check('147 Deer Park Place SE gable (satellite corner drift)', [
    { lat: 50.9192255, lon: -114.0087079 }, { lat: 50.9192203, lon: -114.0087084 },
    { lat: 50.9192134, lon: -114.008516 }, { lat: 50.919297, lon: -114.0085085 },
    { lat: 50.9192981, lon: -114.0085378 }, { lat: 50.9193363, lon: -114.0085343 },
    { lat: 50.9193421, lon: -114.008698 }, { lat: 50.9192618, lon: -114.0087053 },
    { lat: 50.9192634, lon: -114.008748 }, { lat: 50.9192295, lon: -114.0087511 },
    { lat: 50.919228, lon: -114.0087077 }, { lat: 50.9192255, lon: -114.0087079 }
  ], { roofType: 'gable', pitch: 6 }, { hips: 0, ridges: 3, valleys: 4, rakes: 4 });
  check('rot T-shape hip 17deg', rot(tshape(26, 22, 50, 42), 17), { roofType: 'hip', pitch: 7 });
  check('rot U-shape hip 33deg', rot(ushape(22, 54, 40, 15), 33), { roofType: 'hip', pitch: 6 });
  check('irregular diagonal hip 12deg', rot(irregular(), 12), { roofType: 'hip', pitch: 8 });
  console.log('ROOF GEOMETRY PASSED');
} catch (err) {
  console.error('ROOF GEOMETRY FAILED:', err.message);
  process.exit(1);
}
