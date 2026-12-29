// Roof comparison check: the measured roof blueprint geometry and the 3D Roof
// Studio model are built from the same outline, pitch and roof form. This check
// runs real house roof shapes (rectangle, L, T, U, cross wing and cut-up hips,
// axis-aligned and rotated) through both and compares the answers.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const code = [
  fs.readFileSync('src/js/roof-plan.js', 'utf8'),
  fs.readFileSync('src/js/roof3d-core.js', 'utf8')
].join('\n');
const ctx = { console, Math, Number, Array, Object, Map, Set, JSON, String, Date, isFinite, parseFloat, parseInt, eval };
vm.createContext(ctx);
vm.runInContext(code + '\nthis.__roof = { rpRoofGeometry, rpAreaFt, rpPointInside, r3Build, r3DefaultDesign, r3CellsFromRects };', ctx);
const { rpRoofGeometry, rpAreaFt, rpPointInside, r3Build, r3DefaultDesign, r3CellsFromRects } = ctx.__roof;

const FT_LAT = 110574 * 3.280839895;
const LAT0 = 51.1;
const LON0 = -114.1;
const M_PER_LON = 111320 * Math.cos(LAT0 * Math.PI / 180) * 3.280839895;
const toRing = (pts) => pts.map((p) => ({ lat: LAT0 + p.y / FT_LAT, lon: LON0 + p.x / M_PER_LON }));
const rot = (pts, deg, dx = 0, dy = 0) => {
  const a = deg * Math.PI / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return pts.map((p) => ({ x: p.x * c - p.y * s + dx, y: p.x * s + p.y * c + dy }));
};
const lshape = (w1, w2, l1, l2) => [
  { x: 0, y: 0 }, { x: l1, y: 0 }, { x: l1, y: w1 }, { x: w2, y: w1 },
  { x: w2, y: l2 }, { x: 0, y: l2 }
];
const clippedRect = (w, h, cut) => [
  { x: 0, y: 0 }, { x: w - cut, y: 0 }, { x: w, y: cut }, { x: w, y: h }, { x: 0, y: h }
];
const len = ([a, b]) => Math.hypot(b.x - a.x, b.y - a.y);

function lineChecks(name, geo) {
  const all = {
    ridge: geo.ridge || [], hip: geo.hips || [], valley: geo.valleys || [], rake: geo.rakes || [],
    eave: (geo.points || []).map((p, i, arr) => [p, arr[(i + 1) % arr.length]])
  };
  const issues = [];
  for (const key of ['ridge', 'hip', 'valley', 'rake']) {
    for (const seg of all[key]) {
      const l = len(seg);
      if (l < 0.2) issues.push(`${key} tiny ${l.toFixed(2)}`);
      for (const pt of seg) {
        let best = Infinity;
        for (const k2 of Object.keys(all)) {
          for (const s2 of all[k2]) {
            if (s2 === seg) continue;
            const [a, b] = s2;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const l2 = dx * dx + dy * dy || 1;
            const t = Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / l2));
            best = Math.min(best, Math.hypot(pt.x - (a.x + dx * t), pt.y - (a.y + dy * t)));
          }
        }
        if (best > 0.7) issues.push(`${key} dangling end ${best.toFixed(2)} at ${pt.x.toFixed(1)},${pt.y.toFixed(1)}`);
      }
    }
  }
  assert.deepEqual(issues, [], `${name}: roof lines have dangling or tiny segments: ${issues.slice(0, 4).join('; ')}`);
  const faceArea = (geo.faces || []).reduce((sum, f) => sum + f.area, 0);
  assert.ok((geo.faces || []).length >= 1, `${name}: no roof faces were built`);
  assert.ok(Math.abs(faceArea - geo.planSqFt) <= Math.max(1.5, geo.planSqFt * 0.015),
    `${name}: roof faces cover ${faceArea.toFixed(1)} of ${geo.planSqFt.toFixed(1)} sq ft`);
}

function near(name, label, got, want, tolerance) {
  const diff = Math.abs(got - want);
  assert.ok(diff <= tolerance, `${name}: ${label} is ${got.toFixed(2)} but the comparison roof says ${want.toFixed(2)} (diff ${diff.toFixed(2)})`);
}

function compareStudio(name, cells, form, pitch, expect = {}) {
  const base = r3DefaultDesign('hip-ranch');
  const design = { ...base, form, twoPitch: false, pitch, overhang: 0, cells: r3CellsFromRects(cells), name };
  const model = r3Build(design);
  assert.ok(model && model.ok, `${name}: 3D Roof Studio did not build`);
  const loop = model.loops[0];
  const ring = toRing(loop.map((p) => ({ x: p.x, y: p.z })));
  const geo = rpRoofGeometry(ring, { pitch, roofType: form, overhangFt: 0 });
  assert.ok(geo && geo.ok, `${name}: measured blueprint did not build`);
  assert.equal(geo.kind, form, `${name}: measured roof kind is ${geo.kind}, expected ${form}`);
  lineChecks(name, geo);
  const s = model.stats;
  const slopeFactor = Math.hypot(1, pitch / 12);
  near(name, 'footprint area', geo.planSqFt, rpAreaFt(loop.map((p) => ({ x: p.x, y: p.z }))), 0.5);
  near(name, 'roof area', geo.roofSqFt, s.roofSqFt, Math.max(2.5, s.roofSqFt * 0.01));
  near(name, '3D roof area / slope factor', s.roofSqFt / slopeFactor, rpAreaFt(loop.map((p) => ({ x: p.x, y: p.z }))), Math.max(2.5, s.roofSqFt * 0.015));
  for (const [label, measuredKey, studioKey] of [
    ['ridge', 'ridgeLF', 'ridgeLF'], ['hip', 'hipLF', 'hipLF'], ['valley', 'valleyLF', 'valleyLF'],
    ['rake', 'rakesLF', 'rakeLF'], ['eave', 'eavesLF', 'eaveLF']
  ]) {
    const got = geo.runs[measuredKey] || 0;
    const want = s[studioKey] || 0;
    near(name, `${label} length`, got, want, Math.max(2.5, Math.max(got, want) * 0.04));
  }
  if (form === 'gable') {
    assert.ok((geo.hips || []).length === 0 && s.hipLF <= 0.1, `${name}: a gable roof should have no hips`);
    assert.ok((geo.rakes || []).length >= 2 && s.rakeLF > 1, `${name}: a gable roof should have gable ends (rakes)`);
    if (expect.valleys) assert.ok((geo.valleys || []).length > 0 && s.valleyLF > expect.valleys, `${name}: cross wing should make valleys`);
    if (expect.ridges) assert.ok((geo.ridge || []).length >= expect.ridges && s.ridgeLF > 1, `${name}: should have ${expect.ridges} ridge lines`);
    // Sample the roof height over the footprint: both the blueprint and the 3D model must agree.
    // The measured outline is centred on its vertex mean, the studio loop on its bounding box.
    const xs = loop.map((p) => p.x);
    const zs = loop.map((p) => p.z);
    const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
    const mz = zs.reduce((a, b) => a + b, 0) / zs.length;
    const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
    let tested = 0;
    for (let i = 1; i < 9; i += 1) {
      for (let j = 1; j < 9; j += 1) {
        const x = minX + (maxX - minX) * i / 9;
        const z = minZ + (maxZ - minZ) * j / 9;
        if (!rpPointInside({ x, y: z }, loop.map((p) => ({ x: p.x, y: p.z })))) continue;
        const hMeasured = geo.heightAt(x - mx, z - mz);
        const hStudio = model.roofSets[0].roofEval ? model.roofSets[0].roofEval(x, z) : 0;
        near(name, `roof height at ${x.toFixed(1)},${z.toFixed(1)}`, hMeasured, hStudio, 0.12);
        tested += 1;
      }
    }
    assert.ok(tested >= 4, `${name}: too few height samples inside the footprint`);
  }
  console.log(`ok · ${name} · ${geo.roofSqFt} sf · ridge ${geo.runs.ridgeLF} / valley ${geo.runs.valleyLF} / rake ${geo.runs.rakesLF} / eave ${geo.runs.eavesLF}`);
  return { model, geo };
}

function compareRotation(name, pts, form, pitch, expect = {}) {
  const axis = rpRoofGeometry(toRing(pts), { pitch, roofType: form, overhangFt: 1.5 });
  const turned = rpRoofGeometry(toRing(rot(pts, 28)), { pitch, roofType: form, overhangFt: 1.5 });
  assert.ok(axis && axis.ok && turned && turned.ok, `${name}: rotated roof did not build`);
  lineChecks(name, axis);
  lineChecks(name, turned);
  assert.equal(turned.kind, form);
  assert.ok(Math.abs(axis.planSqFt - turned.planSqFt) < 0.5, `${name}: rotation changed the roof plan area`);
  assert.ok(Math.abs(axis.roofSqFt - turned.roofSqFt) <= 1, `${name}: rotation changed the roof area`);
  for (const key of ['ridgeLF', 'hipLF', 'valleyLF', 'rakesLF', 'eavesLF']) {
    near(name, `rotated ${key}`, turned.runs[key], axis.runs[key], Math.max(2, axis.runs[key] * 0.03));
  }
  if (form === 'gable') {
    assert.equal(axis.hips.length, 0, `${name}: gable sample has hips`);
    assert.ok(axis.valleys.length >= expect.valleys, `${name}: L-shape gable has ${axis.valleys.length} valleys, expected at least ${expect.valleys}`);
    assert.ok(axis.rakes.length >= expect.rakes, `${name}: L-shape gable has ${axis.rakes.length} rakes, expected at least ${expect.rakes}`);
    assert.ok(axis.ridge.length >= expect.ridges, `${name}: L-shape gable has ${axis.ridge.length} ridge lines, expected at least ${expect.ridges}`);
    // The ridge meets the cross wing and the ridge ends sit on valley lines, not in mid-air.
    assert.ok(axis.faces.length > 0 && Math.abs(axis.faces.reduce((s, f) => s + f.area, 0) - axis.planSqFt) < 2,
      `${name}: gable faces do not cover the roof plan`);
  }
  console.log(`ok · ${name} · rotated 28° agrees · ${axis.roofSqFt} sf · ridge ${axis.runs.ridgeLF} / valley ${axis.runs.valleyLF} / rake ${axis.runs.rakesLF}`);
}

try {
  /* Real roof forms from the Roof Studio house templates, compared against the measured blueprint. */
  compareStudio('Craftsman rectangle gable', [['rect', 2, 2, 10, 6]], 'gable', 9, { ridges: 1 });
  compareStudio('L-shape gable', [['rect', 2, 1, 9, 5], ['rect', 2, 6, 5, 3]], 'gable', 7, { valleys: 1, ridges: 2 });
  compareStudio('Cross-wing farmhouse gable', [['rect', 1, 3, 12, 4], ['rect', 5, 1, 4, 8]], 'gable', 8, { valleys: 1, ridges: 2 });
  compareStudio('T-wing gable', [['rect', 1, 2, 12, 4], ['rect', 5, 6, 4, 3]], 'gable', 6, { valleys: 1, ridges: 2 });
  compareStudio('Courtyard U-shape gable', [['rect', 1, 1, 10, 4], ['rect', 1, 5, 3, 4], ['rect', 8, 5, 3, 4]], 'gable', 6, { valleys: 1, ridges: 2 });
  compareStudio('L-shape hip', [['rect', 2, 1, 9, 5], ['rect', 2, 6, 5, 3]], 'hip', 7);
  compareStudio('Cut-up hip', [['rect', 1, 2, 11, 4], ['rect', 2, 1, 4, 3], ['rect', 8, 6, 4, 3]], 'hip', 6);

  /* Measured house samples at an angle: the satellite outline is rarely square to north. */
  compareRotation('Rotated L-shape gable (equal wings)', lshape(14, 14, 44, 34), 'gable', 6, { valleys: 2, rakes: 3, ridges: 2 });
  compareRotation('Rotated L-shape gable (wider cross wing)', lshape(18, 20, 48, 38), 'gable', 6, { valleys: 2, rakes: 3, ridges: 2 });
  compareRotation('Rotated L-shape gable (narrow cross wing)', lshape(18, 12, 46, 34), 'gable', 6, { valleys: 2, rakes: 3, ridges: 2 });
  compareRotation('Rotated cut-up hip (Calgary-style)', clippedRect(62, 42, 9), 'hip', 6);
  compareRotation('Rotated L-shape hip', lshape(14, 14, 44, 34), 'hip', 6);

  console.log('ROOF COMPARISON PASSED');
} catch (err) {
  console.error('ROOF COMPARISON FAILED:', err.message);
  process.exit(1);
}
