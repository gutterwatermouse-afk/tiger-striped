  // files/js/sat-camera.js
  // Live satellite roof camera for the estimate maker. Tiles come straight from the
  // public Esri World Imagery service, so there is no API key and no proxy. The map is
  // pinned by geocoding the typed address, the estimator can drag and zoom it, and the
  // shutter copies the visible frame at 1600 x 1200 into the top-view photo slot.
  var SATCAM_TILE_URL = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile";
  var SATCAM_TILE = 256;
  var SATCAM_MIN_Z = 16.2;
  var SATCAM_MAX_Z = 21;
  var SATCAM_CAP_W = 2048;
  var SATCAM_CAP_H = 1536;
  var SATCAM_IMAGES = /* @__PURE__ */ new Map();
  var SATCAM_LOADS = /* @__PURE__ */ new Map();
  var SATCAM = {};
  var SATCAM_OPTS = {};
  var SATCAM_WIRED = false;
  var SATCAM_OBSERVER = null;
  var SATCAM_OBSERVE_TIMER = null;

  var satcamClamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));
  var satcamProject = (lat, lon, z) => {
    const size = 256 * Math.pow(2, z);
    const s = Math.sin(satcamClamp(Number(lat) || 0, -85, 85) * Math.PI / 180);
    return {
      x: (Number(lon) + 180) / 360 * size,
      y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * size
    };
  };
  var satcamUnproject = (x, y, z) => {
    const size = 256 * Math.pow(2, z);
    const lon = x / size * 360 - 180;
    const n = Math.PI - 2 * Math.PI * y / size;
    const lat = 180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
    return { lat, lon };
  };
  var satcamCoordText = (lat, lon) => `${Number(lat).toFixed(6)}, ${Number(lon).toFixed(6)}`;
  var satcamTileLoad = (z, x, y) => {
    const n = Math.pow(2, z);
    const tx = ((x % n) + n) % n;
    const key = `${z}/${y}/${tx}`;
    if (SATCAM_IMAGES.has(key)) return Promise.resolve(SATCAM_IMAGES.get(key));
    if (SATCAM_LOADS.has(key)) return SATCAM_LOADS.get(key);
    const promise = new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.decoding = "async";
      img.onload = () => {
        SATCAM_IMAGES.set(key, img);
        SATCAM_LOADS.delete(key);
        resolve(img);
      };
      img.onerror = () => {
        SATCAM_LOADS.delete(key);
        resolve(null);
      };
      img.src = `${SATCAM_TILE_URL}/${z}/${y}/${tx}`;
    });
    SATCAM_LOADS.set(key, promise);
    if (SATCAM_IMAGES.size > 240) {
      const first = SATCAM_IMAGES.keys().next().value;
      if (first) SATCAM_IMAGES.delete(first);
    }
    return promise;
  };
  var satcamCentroid = (ring = []) => ({
    lat: ring.reduce((sum, p) => sum + Number(p.lat || 0), 0) / Math.max(1, ring.length),
    lon: ring.reduce((sum, p) => sum + Number(p.lon || 0), 0) / Math.max(1, ring.length)
  });
  var satcamFitZoom = (ring = [], state = {}, fill = 0.58) => {
    if (!Array.isArray(ring) || ring.length < 3) return 19.25;
    const lats = ring.map((p) => Number(p.lat));
    const lons = ring.map((p) => Number(p.lon));
    const lat0 = Math.min(...lats), lat1 = Math.max(...lats);
    const lon0 = Math.min(...lons), lon1 = Math.max(...lons);
    const spanX0 = Math.abs((lon1 - lon0) / 360 * 256);
    const spanY0 = Math.abs(satcamProject(lat1, lon0, 0).y - satcamProject(lat0, lon0, 0).y);
    const w = state.canvas?.clientWidth || 720;
    const h = state.canvas?.clientHeight || Math.round(w * 0.75);
    const targetW = Math.max(120, w * fill);
    const targetH = Math.max(90, h * fill);
    const zx = spanX0 > 0 ? Math.log2(targetW / spanX0) : 19.25;
    const zy = spanY0 > 0 ? Math.log2(targetH / spanY0) : 19.25;
    return satcamClamp(Math.min(zx, zy), 17.2, SATCAM_MAX_Z);
  };

  /* Roof blueprint from the overhead satellite view: the building outline the camera
     found is turned into the same eave, ridge, hip, valley and rake drawing the
     satellite measure uses, with the estimate's pitch and roof type. */
  var satcamCleanRing = (ring = []) => (Array.isArray(ring) ? ring : [])
    .map((p) => ({ lat: Number(p && p.lat), lon: Number(p && p.lon) }))
    .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon));
  /* One address key for every scope: a placeholder postal code counts as empty. */
  var satcamAddrKey = (address, city, postal) => [String(address || "").trim(), String(city || "").trim(), String(postal || "").trim().replace(/^[\u2014\u2013-]+$/, "")].join("|").toLowerCase();
  var satcamRoofOptions = (scope) => {
    const state = SATCAM[scope] || {};
    const saved = state.savedMeta?.blueprint || {};
    let pitch = Number(saved.pitch) || Number(state.roofPitch) || 0;
    let roofType = saved.roofType || state.roofType || "";
    if (scope === "est" && typeof document !== "undefined") {
      const pf = document.querySelector('[data-est-field="pitch"]');
      const tf = document.querySelector('[data-est-field="roofType"]');
      if (!pitch && pf && Number(pf.value)) pitch = Number(pf.value);
      if (!roofType && tf && tf.value) roofType = tf.value;
    }
    return { pitch: Math.max(2, Math.min(24, pitch || 6)), roofType: roofType || "gable" };
  };
  /* Puts the pitch and roof type the keyless AI sees on the overhead picture onto
     the roof preview only (tb870). The estimate, quote or work order is changed
     only when the Blueprint and 3D drawings are good button is pressed. Returns
     the list of things it changed, for the on-screen AI note. */
  var satcamApplyAiRoof = (scope, data) => {
    const state = SATCAM[scope];
    if (!state || !data) return [];
    const changed = [];
    const rawPitch = Number(data.pitch);
    const pitch = Number.isFinite(rawPitch) && rawPitch >= 2 && rawPitch <= 12 ? Math.round(rawPitch * 2) / 2 : null;
    const rtRaw = String(data.roofType || "").trim().toLowerCase();
    const roofType = rtRaw === "hip" ? "hip" : rtRaw === "gable" ? "gable" : null;
    /* The City LiDAR pitch is measured from the real roof faces, so a picture guess
       does not replace it. The roof type still follows the picture. */
    const measuredPitch = state.pitchSource === "calgary-3d" || state.foundOption?.pitchSource === "calgary-3d";
    if (pitch && !measuredPitch && pitch !== Number(state.roofPitch)) {
      state.roofPitch = pitch;
      changed.push(`pitch ${pitch}/12`);
    }
    if (roofType && roofType !== String(state.roofType)) {
      state.roofType = roofType;
      changed.push(`${roofType} roof`);
    }
    if (!changed.length) return changed;
    state.geoCache = null;
    state.bpSig = "";
    return changed;
  };
  var satcamGeometry = (scope) => {
    const state = SATCAM[scope];
    const savedRing = state?.saved && state?.savedMeta?.blueprint && Array.isArray(state.savedMeta.blueprint.ring) && state.savedMeta.blueprint.ring.length >= 3 ? state.savedMeta.blueprint.ring : null;
    const ring = satcamCleanRing(savedRing || state?.ring);
    if (!state || ring.length < 3 || typeof rpRoofGeometry !== "function") return null;
    const { pitch, roofType } = satcamRoofOptions(scope);
    const overhang = Number.isFinite(Number(state.roofOverhang))
      ? Number(state.roofOverhang)
      : Number.isFinite(Number(state.foundOption?.overhangFt))
        ? Number(state.foundOption.overhangFt)
        : (typeof RP_OVERHANG_FT === "number" ? RP_OVERHANG_FT : 1.5);
    const key = `${ring.map((p) => `${p.lat.toFixed(6)},${p.lon.toFixed(6)}`).join("|")}|${pitch}|${roofType}|${overhang}`;
    if (state.geoCache && state.geoCache.key === key) return state.geoCache.value;
    const geo = rpRoofGeometry(ring, { pitch, roofType, overhangFt: overhang });
    if (!geo || !geo.ok) {
      state.geoCache = { key, value: null };
      return null;
    }
    const origin = typeof rpRingOrigin === "function" ? rpRingOrigin(ring) : null;
    let model3d = null;
    let design3d = null;
    if (typeof r3ModelFromRing === "function") {
      try {
        const built = r3ModelFromRing(ring, { pitch, roofType, overhangFt: overhang, name: state.foundAddress || state.address || "Measured roof" });
        if (built) {
          model3d = built.model;
          design3d = built.design;
        }
      } catch (err) {
        model3d = null;
        design3d = null;
      }
    }
    const value = { ring, pitch, roofType, geo, origin, key, overhang, model3d, design3d };
    state.geoCache = { key, value };
    return value;
  };
  var satcamBlueprintMeta = (scope) => {
    const b = satcamGeometry(scope);
    if (!b || !b.geo) return null;
    const g = b.geo;
    const state = SATCAM[scope] || {};
    const opt = state.foundOption || {};
    const lat = b.ring.reduce((sum, p) => sum + p.lat, 0) / b.ring.length;
    const lon = b.ring.reduce((sum, p) => sum + p.lon, 0) / b.ring.length;
    const s3 = b.model3d && b.model3d.stats ? b.model3d.stats : null;
    const roofSqFt = Math.round(Number(s3 ? s3.roofSqFt : g.roofSqFt) || 0);
    const footprintSqFt = s3
      ? Math.round(Number(s3.footprintSqFt) || 0)
      : (typeof rpAreaFt === "function" && Array.isArray(g.footprint) ? Math.round(rpAreaFt(g.footprint)) : 0);
    const runs = s3
      ? { ridgeLF: s3.ridgeLF, hipLF: s3.hipLF, valleyLF: s3.valleyLF, eavesLF: s3.eaveLF, rakesLF: s3.rakeLF }
      : (g.runs || {});
    return {
      source: "Roof blueprint from the overhead satellite view",
      ring: b.ring.map((p) => ({ lat: Math.round(p.lat * 1e7) / 1e7, lon: Math.round(p.lon * 1e7) / 1e7 })),
      lat: Math.round(lat * 1e7) / 1e7,
      lon: Math.round(lon * 1e7) / 1e7,
      pitch: b.pitch,
      roofType: b.roofType,
      overhangFt: b.overhang,
      footprintSqFt,
      planSqFt: Math.round(Number(s3 ? s3.footprintSqFt : g.planSqFt) || 0),
      roofSqFt,
      squares: Math.round(roofSqFt / 100 * 10) / 10,
      ridgeLF: runs.ridgeLF || 0,
      hipLF: runs.hipLF || 0,
      valleyLF: runs.valleyLF || 0,
      eavesLF: runs.eavesLF || 0,
      rakesLF: runs.rakesLF || 0,
      model3d: s3 ? { facets: s3.facets, footprintSqFt: Math.round(s3.footprintSqFt || 0), roofSqFt, peakHeightFt: s3.peakHeightFt } : null,
      estimated: opt.estimated === true || state.estimated === true,
      typeLabel: opt.typeLabel || "Roof from the overhead satellite view",
      addressLabel: opt.addressLabel || state.foundAddress || state.address || "",
      pitchBasis: opt.pitchBasis || "",
      pitchSource: opt.pitchSource || ""
    };
  };
  var satcamBlueprintSig = (scope) => {
    const state = SATCAM[scope];
    if (!state) return "";
    const ring = satcamCleanRing(state.ring);
    const { pitch, roofType } = satcamRoofOptions(scope);
    return `${state.found ? 1 : 0}|${ring.map((p) => `${p.lat.toFixed(6)},${p.lon.toFixed(6)}`).join("|")}|${pitch}|${roofType}|${state.showOverlay === false ? 0 : 1}|${state.estimated ? 1 : 0}|${state.saved ? 1 : 0}|${state.savedMeta?.blueprint ? 1 : 0}|${state.goodDone ? 1 : 0}`;
  };
  var satcamBlueprintHtml = (scope) => {
    const state = SATCAM[scope];
    if (!state) return "";
    if (!state.saved) {
      return `<div class="satcam-bp roof-plan-preview satcam-bp-empty" data-sat-bp-panel>
        <b>Blueprint and 3D drawings</b>
        <div class="tiny">Take a picture of the roof from the top view, then press Use this photo. The blueprint and 3D drawings are made from that picture and shown here. Measurements and materials change only after you press Blueprint and 3D drawings are good.</div>
      </div>`;
    }
    const savedBp = state.savedMeta && state.savedMeta.blueprint && Array.isArray(state.savedMeta.blueprint.ring) && state.savedMeta.blueprint.ring.length >= 3 ? state.savedMeta.blueprint : null;
    const ring = satcamCleanRing(savedBp ? savedBp.ring : state.ring);
    if (!state.found && !ring.length) return "";
    const b = ring.length >= 3 ? satcamGeometry(scope) : null;
    if (!b || !b.geo) {
      return `<div class="satcam-bp roof-plan-preview satcam-bp-empty" data-sat-bp-panel>
        <b>Blueprint and 3D drawings</b>
        <div class="tiny">No roof outline was found for this address, so there is no blueprint to draw yet. Type the full street address with the city and press Find property, or press AI draw roof outline above, then take the picture again.</div>
      </div>`;
    }
    const g = b.geo;
    const W = 760;
    const H = 420;
    const pad = 52;
    const all = (g.points || []).concat(g.footprint || []);
    const xs = all.map((p) => p.x);
    const ys = all.map((p) => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const spanX = Math.max(1, maxX - minX);
    const spanY = Math.max(1, maxY - minY);
    const scale = Math.min((W - pad * 2) / spanX, (H - pad * 2) / spanY);
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const to = (p) => ({ x: W / 2 + (p.x - cx) * scale, y: H / 2 - (p.y - cy) * scale });
    const poly = (pts, attrs = "") => (pts && pts.length >= 3 ? `<polygon points="${pts.map((p) => { const q = to(p); return `${q.x.toFixed(1)},${q.y.toFixed(1)}`; }).join(" ")}" ${attrs}/>` : "");
    const line = (a, b2, attrs) => { const p = to(a); const q = to(b2); return `<line x1="${p.x.toFixed(1)}" y1="${p.y.toFixed(1)}" x2="${q.x.toFixed(1)}" y2="${q.y.toFixed(1)}" ${attrs}/>`; };
    const segs = (list, attrs) => (list || []).map(([a, b2]) => line(a, b2, attrs)).join("");
    const rakePairs = Array.isArray(g.rakes) ? g.rakes : [];
    const isRakeEdge = (a, b2) => rakePairs.some(([ra, rb]) => {
      const fwd = Math.hypot(ra.x - a.x, ra.y - a.y) + Math.hypot(rb.x - b2.x, rb.y - b2.y);
      const rev = Math.hypot(ra.x - b2.x, ra.y - b2.y) + Math.hypot(rb.x - a.x, rb.y - a.y);
      return Math.min(fwd, rev) < 2.5;
    });
    const sidePoints = typeof rpMergeCollinear === "function" ? rpMergeCollinear(g.points) : g.points;
    const labels = (sidePoints || []).map((p, i) => {
      const q = sidePoints[(i + 1) % sidePoints.length];
      const a = to(p);
      const b2 = to(q);
      if (Math.hypot(b2.x - a.x, b2.y - a.y) < 46) return "";
      const ft = Math.hypot(q.x - p.x, q.y - p.y);
      if (ft < 3) return "";
      const rake = isRakeEdge(p, q);
      let angle = Math.atan2(b2.y - a.y, b2.x - a.x) * 180 / Math.PI;
      if (angle > 90 || angle < -90) angle += 180;
      const mid = { x: (a.x + b2.x) / 2, y: (a.y + b2.y) / 2 };
      const nx = mid.x - W / 2;
      const ny = mid.y - H / 2;
      const nl = Math.hypot(nx, ny) || 1;
      const px = mid.x + (nx / nl) * 11;
      const py = mid.y + (ny / nl) * 11;
      const label = typeof rpFtIn === "function" ? rpFtIn(ft) : `${Math.round(ft)} ft`;
      return `<g transform="translate(${px.toFixed(1)} ${py.toFixed(1)}) rotate(${angle.toFixed(1)})"><text x="0" y="0" text-anchor="middle" dominant-baseline="middle" class="rp-label${rake ? " rake" : ""}">${esc(label)}${ft < 14 ? "" : ` ${rake ? "RAKE" : "EAVE"}`}</text></g>`;
    }).join("");
    const s3 = b.model3d && b.model3d.stats ? b.model3d.stats : null;
    const planSvg = s3 && b.design3d && typeof r3PlanSvg === "function"
      ? r3PlanSvg(b.model3d, b.design3d, 10, 10, W - 20, H - 20, { detail: true })
      : null;
    const planSqFt = Math.round(Number(s3 ? s3.footprintSqFt : g.planSqFt) || 0);
    const roofSqFt = Math.round(Number(s3 ? s3.roofSqFt : g.roofSqFt) || 0);
    const squares = Math.round(roofSqFt / 100 * 10) / 10;
    const runs = s3
      ? { ridgeLF: s3.ridgeLF, hipLF: s3.hipLF, valleyLF: s3.valleyLF, eavesLF: s3.eaveLF, rakesLF: s3.rakeLF }
      : (g.runs || {});
    const runsText = [runs.ridgeLF ? `Ridge ${Math.round(runs.ridgeLF)} LF` : "", runs.hipLF ? `Hips ${Math.round(runs.hipLF)} LF` : "", runs.valleyLF ? `Valleys ${Math.round(runs.valleyLF)} LF` : "", runs.eavesLF ? `Eaves ${Math.round(runs.eavesLF)} LF` : "", runs.rakesLF ? `Rakes ${Math.round(runs.rakesLF)} LF` : ""].filter(Boolean).join(" \xB7 ");
    const overlayOn = state.showOverlay !== false;
    const note = state.estimated || state.foundOption?.estimated === true ? " \xB7 estimated outline" : "";
    const modelNote = planSvg ? " \xB7 same 3D Roof Studio model" : "";
    let img3d = "";
    try {
      if (typeof roofDrawImages === "function") {
        const drawPlan = {
          ring: ring.map((p) => ({ lat: Number(p.lat), lon: Number(p.lon) })),
          pitch: b.pitch,
          roofType: b.roofType,
          overhangFt: b.overhang,
          roofSqFt,
          planSqFt,
          footprintSqFt: Math.round(Number(s3 ? s3.footprintSqFt : g.planSqFt) || 0),
          squares,
          ridgeLF: runs.ridgeLF || 0,
          hipLF: runs.hipLF || 0,
          valleyLF: runs.valleyLF || 0,
          eavesLF: runs.eavesLF || 0,
          rakesLF: runs.rakesLF || 0,
          estimated: state.estimated === true || state.foundOption?.estimated === true,
          typeLabel: state.foundOption?.typeLabel || "Roof from the overhead picture",
          addressLabel: state.foundOption?.addressLabel || state.foundAddress || state.address || ""
        };
        const imgs = roofDrawImages(drawPlan);
        img3d = imgs && imgs.roof3d && imgs.roof3d.data ? imgs.roof3d.data : "";
      }
    } catch (err) {
      img3d = "";
    }
    const goodBlock = state.goodDone
      ? `<div class="satcam-good"><span class="satcam-good-done">${icon("check")}Blueprint and 3D drawings are good</span><span class="tiny dim">Approved. The measurements and materials are updated.</span></div>`
      : `<div class="satcam-good"><button class="btn sm primary" type="button" data-sat-good>Blueprint and 3D drawings are good</button><span class="tiny dim">Measurements and materials update only after you press this button.</span></div>`;
    return `<div class="satcam-bp roof-plan-preview" data-sat-bp-panel>
      <div class="satcam-bp-head">
        <div><b>Blueprint and 3D drawings from your photo</b><span class="satcam-bp-sub">${planSqFt.toLocaleString("en-CA")} sq ft top view \xB7 ${roofSqFt.toLocaleString("en-CA")} sq ft roof \xB7 ${b.pitch}/12${state.foundOption?.pitchSource === "calgary-3d" ? " (City 3D roof model)" : ""} \xB7 ${squares} squares${modelNote}${note}</span></div>
        <button class="btn xs ghost" type="button" data-sat-overlay>${overlayOn ? "Hide on picture" : "Show on picture"}</button>
      </div>
      ${planSvg ? `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Roof blueprint from the 3D roof model with the length of every side">
        <rect width="${W}" height="${H}" rx="10" fill="#06182a"/>
        ${typeof r3SvgDefs === "function" ? r3SvgDefs() : ""}
        ${planSvg.svg}
      </svg>` : `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Roof blueprint from the overhead satellite view with the length of every side">
        ${poly(g.points, "class=\"rpp-eave\"")}
        ${poly(g.footprint, "class=\"rpp-wall\"")}
        ${segs(g.hips, "class=\"rpp-hip\"")}${segs(g.valleys, "class=\"rpp-valley\"")}${segs(g.rakes, "class=\"rpp-rake\"")}${segs(g.ridge, "class=\"rpp-ridge\"")}
        ${labels}
        <g transform="translate(716 42)" aria-hidden="true"><path d="M0 16 L0 -14 M0 -14 L-6 -4 M0 -14 L6 -4" fill="none" stroke="#2f2b26" stroke-width="2" stroke-linecap="round"/><text x="0" y="32" text-anchor="middle" class="rp-label" style="font-size:10px">N</text></g>
      </svg>`}
      <div class="rpp-runs">${runsText || "Roof runs come from the overhead outline."}</div>
      <div class="satcam-bp-legend"><span><i class="lg-eave"></i>Eave</span><span><i class="lg-ridge"></i>Ridge</span><span><i class="lg-hip"></i>Hip</span><span><i class="lg-valley"></i>Valley</span><span><i class="lg-rake"></i>Rake</span></div>
      ${img3d ? `<figure class="satcam-bp-3d"><img src="${img3d}" alt="3D roof drawing made from the picture of the roof" loading="lazy" decoding="async"><figcaption>3D drawing from your picture</figcaption></figure>` : ""}
      ${goodBlock}
    </div>`;
  };

  var satcamStatus = (scope, text, tone = "") => {
    const state = SATCAM[scope];
    if (!state) return;
    state.status = String(text || "");
    state.statusTone = tone || "";
    const host = state.host;
    if (!host) return;
    const el = host.querySelector("[data-sat-status]");
    if (el) {
      el.textContent = state.status;
      el.className = `satcam-status${tone ? ` ${tone}` : ""}`;
    }
    host.classList.toggle("is-loading", tone === "loading");
  };

  var satcamDrawNow = (state) => {
    if (!state || !state.canvas) return;
    const canvas = state.canvas;
    const w = Math.max(220, Math.round(canvas.clientWidth || 720));
    const h = Math.max(165, Math.round(canvas.clientHeight || w * 0.75));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.round(w * dpr);
    const ch = Math.round(h * dpr);
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#0b0f0c";
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    const z = state.zoom;
    const centre = satcamProject(state.center.lat, state.center.lon, z);
    const left = centre.x - w / 2;
    const top = centre.y - h / 2;
    const tz = satcamClamp(Math.floor(z), 15, SATCAM_MAX_Z);
    const tilePx = SATCAM_TILE * Math.pow(2, z - tz);
    ctx.filter = "contrast(1.05) saturate(1.05)";
    const n = Math.pow(2, tz);
    const x0 = Math.floor(left / tilePx);
    const x1 = Math.floor((left + w) / tilePx);
    const y0 = Math.floor(top / tilePx);
    const y1 = Math.floor((top + h) / tilePx);
    let missing = 0;
    let drawn = 0;
    for (let ty = y0; ty <= y1; ty += 1) {
      if (ty < 0 || ty >= n) continue;
      for (let tx = x0; tx <= x1; tx += 1) {
        const wrapped = ((tx % n) + n) % n;
        const key = `${tz}/${ty}/${wrapped}`;
        const x = tx * tilePx - left;
        const y = ty * tilePx - top;
        const img = SATCAM_IMAGES.get(key);
        if (img) {
          ctx.drawImage(img, x - 0.5, y - 0.5, tilePx + 1, tilePx + 1);
          drawn += 1;
        } else {
          missing += 1;
          satcamTileLoad(tz, tx, ty).then((loaded) => {
            if (!loaded) return;
            const current = SATCAM[state.scope];
            if (current === state && current.canvas === canvas) satcamDrawNow(current);
          });
        }
      }
    }
    ctx.filter = "none";
    if (state.showOverlay !== false) {
      const bp = satcamGeometry(state.scope);
      if (bp && bp.origin) satcamDrawOverlay(ctx, bp, z, left, top);
    }
    state.viewKey = `${state.center.lat.toFixed(6)}|${state.center.lon.toFixed(6)}|${z.toFixed(3)}|${w}x${h}`;
    state.drawnTiles = drawn;
    state.missingTiles = missing;
  };
  /* The blueprint is painted straight on top of the satellite picture, in the same
     projection and framing as the tiles, so the roof lines sit on the real roof. */
  var satcamDrawOverlay = (ctx, bp, z, left, top) => {
    const g = bp.geo;
    const origin = bp.origin;
    if (!g || !origin || !g.points || g.points.length < 3) return;
    const ftPerM = typeof RP_FT_PER_M === "number" ? RP_FT_PER_M : 3.280839895;
    const mLon = 111320 * Math.cos(origin.lat * Math.PI / 180) * ftPerM;
    const mLat = 110574 * ftPerM;
    const at = (p) => {
      const q = satcamProject(origin.lat + p.y / mLat, origin.lon + p.x / mLon, z);
      return { x: q.x - left, y: q.y - top };
    };
    const path = (pts, close = true) => {
      if (!pts || pts.length < 2) return;
      ctx.beginPath();
      pts.forEach((p, i) => {
        const q = at(p);
        if (i === 0) ctx.moveTo(q.x, q.y);
        else ctx.lineTo(q.x, q.y);
      });
      if (close) ctx.closePath();
    };
    const stroke = (pts, color, width, dash = null) => {
      path(pts, false);
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      /* Dark casing keeps the lines readable over snow as well as dark shingles. */
      ctx.strokeStyle = "rgba(6,10,8,.62)";
      ctx.lineWidth = width + 2.6;
      if (dash) ctx.setLineDash(dash);
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
      ctx.restore();
    };
    path(g.points, true);
    ctx.fillStyle = "rgba(244,162,89,.16)";
    ctx.fill();
    if (g.footprint?.length >= 3) stroke(g.footprint.concat([g.footprint[0]]), "rgba(255,255,255,.82)", 1.2, [5, 4]);
    (g.rakes || []).forEach(([a, b]) => stroke([a, b], "#ffd7b0", 1.7, [5, 3]));
    (g.valleys || []).forEach(([a, b]) => stroke([a, b], "#ffd7b0", 1.7, [5, 3]));
    (g.hips || []).forEach(([a, b]) => stroke([a, b], "#ffffff", 2));
    (g.ridge || []).forEach(([a, b]) => stroke([a, b], "#ffffff", 3));
    stroke(g.points.concat([g.points[0]]), "#f4a259", 2.6);
  };

  var satcamPaintHost = (scope) => {
    const state = SATCAM[scope];
    if (!state || !state.host) return;
    const host = state.host;
    const coords = host.querySelector("[data-sat-coords]");
    if (coords) coords.textContent = `Coordinates: ${satcamCoordText(state.center.lat, state.center.lon)} \u00B7 zoom ${state.zoom.toFixed(1)}`;
    const review = host.querySelector("[data-sat-review]");
    const shoot = host.querySelector("[data-sat-shoot]");
    const pending = state.pending;
    if (review) {
      review.hidden = !pending;
      if (pending) {
        review.innerHTML = `<img src="${pending.data}" alt="Top view of the roof ready to use">
          <div class="satcam-review-bar">
            <div><b>Top view ready</b><span class="tiny dim">${pending.width} \u00D7 ${pending.height} px \u00B7 ${satcamCoordText(pending.lat, pending.lon)}</span></div>
            <div class="btn-row">
              <button class="btn sm ghost" type="button" data-sat-retake>Retake</button>
              <button class="btn sm primary" type="button" data-sat-accept>Use this photo</button>
            </div>
          </div>`;
      } else {
        review.innerHTML = "";
      }
    }
    if (shoot) shoot.hidden = Boolean(pending) || Boolean(state.busy);
    host.classList.toggle("is-busy", Boolean(state.busy));
    host.classList.toggle("is-pending", Boolean(pending));
    host.classList.toggle("is-found", Boolean(state.found || state.saved));
    const bpHost = host.querySelector("[data-sat-bp]");
    if (bpHost) {
      const sig = satcamBlueprintSig(scope);
      if (state.bpSig !== sig) {
        state.bpSig = sig;
        bpHost.innerHTML = satcamBlueprintHtml(scope);
      }
    }
    const savedBox = host.querySelector("[data-sat-saved]");
    if (savedBox) {
      if (state.saved && !pending) {
        const meta = state.savedMeta || {};
        const where = Number.isFinite(Number(meta.lat)) && Number.isFinite(Number(meta.lon)) ? ` \u00B7 ${satcamCoordText(Number(meta.lat), Number(meta.lon))}` : "";
        savedBox.innerHTML = `<div class="satcam-saved-box">
          <img src="${state.saved}" alt="Saved top view of the house">
          <div><b>Top view saved</b><div class="tiny dim">${Number(meta.width) || SATCAM_CAP_W} \u00D7 ${Number(meta.height) || SATCAM_CAP_H} px${where} \u00B7 ${state.goodDone ? "Blueprint and 3D drawings are good." : "Check the blueprint and 3D drawings below."}</div></div>
        </div>`;
      } else {
        savedBox.innerHTML = "";
      }
    }
    const status = host.querySelector("[data-sat-status]");
    if (status && state.status) {
      status.textContent = state.status;
      status.className = `satcam-status${state.statusTone ? ` ${state.statusTone}` : ""}`;
    }
    const ai = satcamAiEnsure(state);
    const aiModel = host.querySelector("[data-sat-ai-model]");
    if (aiModel) {
      const modelName = ai.label || ai.model;
      if (ai.busy) aiModel.textContent = "AI looking\u2026";
      else if (satcamAdmin() && modelName) aiModel.textContent = `Model: ${modelName}${ai.keyless ? " \u00B7 no key" : ""}`;
      else aiModel.textContent = modelName ? "Keyless AI" : "Keyless AI ready";
      aiModel.title = satcamAdmin() && modelName ? `The server used ${ai.model || modelName}${ai.provider ? ` (${ai.provider})` : ""}` : "Free AI lane, no API key";
    }
    const aiState = host.querySelector("[data-sat-ai-state]");
    if (aiState) {
      const names = { locate: "Checking coordinates", center: "Finding the house", review: "Checking the roof", outline: "Drawing the roof outline" };
      if (ai.busy) aiState.textContent = `${names[ai.busy] || "Working"} \u2026`;
      else if (ai.suggestion) aiState.textContent = "AI framing ready";
      else if (ai.last === "center") aiState.textContent = "House centered by AI";
      else if (ai.last === "review") aiState.textContent = "Roof checked by AI";
      else if (ai.last === "outline") aiState.textContent = "Roof outline drawn by AI";
      else if (ai.last === "locate") aiState.textContent = "Coordinates checked by AI";
      else if (ai.last === "error" || ai.last === "locate-error") aiState.textContent = "AI busy \u2014 try again";
      else aiState.textContent = "Ready to help";
    }
    const aiNote = host.querySelector("[data-sat-ai-note]");
    if (aiNote) {
      let html = "";
      if (ai.busy) {
        html = `<span class="satcam-ai-think">${ai.busy === "center" ? "AI is reading the overhead picture to find the main house and frame the roof\u2026" : ai.busy === "review" ? "AI is checking the roof outline, framing and pitch\u2026" : ai.busy === "outline" ? "AI is tracing the roof edge on the overhead picture to draw a sharper outline\u2026" : "AI is checking the property coordinates\u2026"}</span>`;
      } else {
        const parts = [];
        if (ai.advice) parts.push(`<b>AI advice:</b> ${esc(ai.advice)}`);
        if (ai.hint) parts.push(`<span class="dim">${esc(ai.hint)}</span>`);
        if (ai.next) parts.push(`<span class="satcam-ai-next">${esc(ai.next)}</span>`);
        if (ai.note) parts.push(`<span>${esc(ai.note)}</span>`);
        if (ai.confidence != null && satcamAdmin()) parts.push(`<span class="tiny dim">Confidence ${Math.round(ai.confidence * 100)}%${ai.model ? ` \u00B7 ${esc(ai.model)}` : ""}${ai.provider ? ` \u00B7 ${esc(ai.provider)}` : ""}</span>`);
        if (!parts.length) parts.push("Free AI checks the address point, finds the main house in the overhead picture, centers the roof, draws the roof outline and reviews the roof plan. No API key needed. With no company key, the address and roof picture go to a free public third-party AI provider outside Tiger Striped. With a company AI key, the address check uses your provider, but the picture checks still use the free public vision lane.");
        html = parts.join(" ");
      }
      aiNote.innerHTML = html;
    }
    const aiApply = host.querySelector("[data-sat-ai-applybox]");
    if (aiApply) {
      const show = Boolean(ai.suggestion && !ai.busy);
      aiApply.hidden = !show;
      aiApply.innerHTML = show ? `<button class="btn xs primary" type="button" data-sat-ai-apply>Use AI framing</button>` : "";
    }
    host.querySelectorAll("[data-sat-ai-action]").forEach((btn) => { btn.disabled = Boolean(ai.busy); });
  };

  var satcamHtml = (scope = "est") => `<div class="satcam" data-sat-camera="${esc(scope)}">
    <div class="satcam-head">
      <div>
        <div class="flex gap8 mb6" style="align-items:center;flex-wrap:wrap">${badge("Roof camera", "tiger")}${badge("Live satellite", "ok")}${badge("No API key", "muted")}</div>
        <div style="font-weight:650;font-size:16px">Top view of the house from live satellite</div>
      </div>
    </div>
    <div class="small muted mb10">Type the property address above, then press <b>Find property</b>. The top view of the house appears. Drag the picture or use the zoom buttons to center and zoom the roof, then press the circle to take a picture. Press <b>Use this photo</b>. The blueprint and 3D drawings are made from that picture and shown below. If they look right, press <b>Blueprint and 3D drawings are good</b> \u2014 only then do the measurements and materials update.</div>
    <div class="satcam-bar">
      <button class="btn sm primary" type="button" data-sat-find>Find property</button>
      <span class="satcam-coords" data-sat-coords>Coordinates: waiting for an address</span>
      <button class="btn xs ghost" type="button" data-sat-recenter title="Go back to the exact property point">Center on property</button>
    </div>
    <div class="satcam-ai" data-sat-ai>
      <div class="satcam-ai-head">
        <div class="satcam-ai-title"><b>Satellite AI</b>${badge("No key needed", "ok")}<span class="satcam-ai-model" data-sat-ai-model>Keyless AI ready</span></div>
        <span class="satcam-ai-state tiny dim" data-sat-ai-state>Ready to help</span>
      </div>
      <div class="satcam-ai-actions">
        <button class="btn xs primary" type="button" data-sat-ai-action="frame">AI find &amp; center house</button>
        <button class="btn xs ghost" type="button" data-sat-ai-action="locate">AI check coordinates</button>
        <button class="btn xs ghost" type="button" data-sat-ai-action="center">AI center roof</button>
        <button class="btn xs ghost" type="button" data-sat-ai-action="outline">AI draw roof outline</button>
        <button class="btn xs ghost" type="button" data-sat-ai-action="review">AI check roof</button>
      </div>
      <div class="satcam-ai-note small" data-sat-ai-note>Free AI checks the address point, finds the main house in the overhead picture, centers the roof, draws the roof outline and reviews the roof plan. No API key needed. With no company key, the address and roof picture go to a free public third-party AI provider outside Tiger Striped. With a company AI key, the address check uses your provider, but the picture checks still use the free public vision lane.</div>
      <div class="satcam-ai-apply" data-sat-ai-applybox hidden></div>
    </div>
    <div class="satcam-frame">
      <canvas class="satcam-canvas" data-sat-canvas aria-label="Live satellite view for the roof camera"></canvas>
      <div class="satcam-live"><span class="satcam-dot"></span>LIVE \u00B7 Esri World Imagery</div>
      <div class="satcam-tools">
        <button type="button" data-sat-zoom="in" aria-label="Zoom in" title="Zoom in">+</button>
        <button type="button" data-sat-zoom="out" aria-label="Zoom out" title="Zoom out">\u2212</button>
      </div>
      <div class="satcam-reticle" aria-hidden="true"></div>
      <div class="satcam-status" data-sat-status>Type the property address above to find the house.</div>
      <button class="satcam-shutter" type="button" data-sat-shoot aria-label="Take a picture of the roof" title="Take a picture"></button>
      <div class="satcam-review" data-sat-review hidden></div>
    </div>
    <div class="satcam-foot tiny dim">Drag to move \u00B7 pinch or scroll to zoom \u00B7 shutter makes a 1600 \u00D7 1200 top view. Imagery \u00A9 Esri, Maxar, Earthstar Geographics, GIS User Community.</div>
    <div data-sat-bp></div>
    <div data-sat-saved></div>
  </div>`;

  /* ---------- Satellite AI (keyless) ---------- */
  var satcamAdmin = () => {
    try {
      return typeof get === "function" && get() && get().role === "admin";
    } catch {
      return false;
    }
  };
  var satcamAiEnsure = (state) => {
    if (!state) return {};
    if (!state.ai) state.ai = { busy: "", model: "", label: "", provider: "", keyless: false, note: "", advice: "", next: "", hint: "", confidence: null, suggestion: null, at: 0, last: "", token: 0 };
    return state.ai;
  };
  var satcamViewSize = (state) => {
    const w = Math.max(220, Math.round(state?.canvas?.clientWidth || 720));
    const h = Math.max(165, Math.round(state?.canvas?.clientHeight || w * 0.75));
    return { w, h };
  };
  /* Turns a point in the overhead picture (0 to 1 on each axis) into a map point. */
  var satcamViewTarget = (state, fx, fy, zoom = state.zoom) => {
    const size = satcamViewSize(state);
    const centre = satcamProject(state.center.lat, state.center.lon, zoom);
    const x = centre.x - size.w / 2 + fx * size.w;
    const y = centre.y - size.h / 2 + fy * size.h;
    return satcamUnproject(x, y, zoom);
  };
  var satcamRingBox = (state) => {
    const ring = satcamCleanRing(state?.ring);
    if (ring.length < 3) return null;
    const size = satcamViewSize(state);
    const z = state.zoom;
    const centre = satcamProject(state.center.lat, state.center.lon, z);
    const left = centre.x - size.w / 2;
    const top = centre.y - size.h / 2;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    ring.forEach((p) => {
      const q = satcamProject(p.lat, p.lon, z);
      const fx = (q.x - left) / size.w;
      const fy = (q.y - top) / size.h;
      if (fx < x0) x0 = fx;
      if (fy < y0) y0 = fy;
      if (fx > x1) x1 = fx;
      if (fy > y1) y1 = fy;
    });
    const r = (n) => Math.round(n * 1000) / 1000;
    return { x0: r(x0), y0: r(y0), x1: r(x1), y1: r(y1) };
  };
  var satcamWaitTiles = (state, ms = 5000) => new Promise((resolve) => {
    const start = Date.now();
    const tick = () => {
      if (!state || !state.canvas) return resolve(false);
      if ((state.drawnTiles || 0) > 0 && !(state.missingTiles > 0)) return resolve(true);
      if (Date.now() - start > ms) return resolve((state.drawnTiles || 0) > 0);
      setTimeout(tick, 120);
    };
    tick();
  });
  /* A small clean JPEG of exactly what the camera shows, for the vision model. */
  /* Feet per pixel at a map point and zoom (Web Mercator, 256 px tiles). */
  var satcamFeetPerPixel = (lat, zoom) => 156543.03392 * Math.cos((Number(lat) || 0) * Math.PI / 180) / Math.pow(2, zoom) * 3.280839895;
  /* A map point as a fraction of the view the estimator sees right now. */
  var satcamViewFraction = (state, lat, lon) => {
    const size = satcamViewSize(state);
    const z = state.zoom;
    const c = satcamProject(state.center.lat, state.center.lon, z);
    const q = satcamProject(lat, lon, z);
    return [(q.x - (c.x - size.w / 2)) / size.w, (q.y - (c.y - size.h / 2)) / size.h];
  };
  /* Paints a sharp tile picture at any output size. Tiles come from the sharpest
     zoom the imagery service has, drawn with high-quality smoothing and a small
     contrast lift, so saved pictures and the pictures the AI reads are clear. */
  var satcamGrab = async (center, zoom, viewW, viewH, outW, outH, opts = {}) => {
    const vw = Math.max(1, viewW), vh = Math.max(1, viewH);
    const zOut = zoom + Math.log2(outW / vw);
    /* Esri World Imagery has 21-level tiles in Calgary (about 0.3 in per pixel),
       so saved pictures use that top tile level for the clearest roof image. */
    const tzCap = Number(opts.tzCap) || SATCAM_MAX_Z;
    const tz = satcamClamp(Math.floor(zOut), 15, tzCap);
    const scale = Math.pow(2, zOut - tz);
    const centreTile = satcamProject(center.lat, center.lon, tz);
    const halfWt = outW / 2 / scale;
    const halfHt = outH / 2 / scale;
    const leftT = centreTile.x - halfWt;
    const topT = centreTile.y - halfHt;
    const n = Math.pow(2, tz);
    const x0 = Math.floor(leftT / SATCAM_TILE);
    const x1 = Math.floor((leftT + halfWt * 2) / SATCAM_TILE);
    const y0 = Math.floor(topT / SATCAM_TILE);
    const y1 = Math.floor((topT + halfHt * 2) / SATCAM_TILE);
    const tiles = [];
    for (let ty = y0; ty <= y1; ty += 1) {
      if (ty < 0 || ty >= n) continue;
      for (let tx = x0; tx <= x1; tx += 1) tiles.push({ tx, ty });
    }
    if (tiles.length > 140) return { canvas: null, ok: 0 };
    const loaded = await Promise.all(tiles.map((tile) => satcamTileLoad(tz, tile.tx, tile.ty)));
    const ok = loaded.filter(Boolean).length;
    if (!ok && tzCap > 18) return satcamGrab(center, zoom, viewW, viewH, outW, outH, { ...opts, tzCap: 18 });
    if (!ok) return { canvas: null, ok: 0 };
    const out = document.createElement("canvas");
    out.width = outW;
    out.height = outH;
    const ctx = out.getContext("2d");
    if (!ctx) return { canvas: null, ok: 0 };
    ctx.fillStyle = "#0b0f0c";
    ctx.fillRect(0, 0, outW, outH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.filter = opts.filter || "contrast(1.06) saturate(1.06)";
    tiles.forEach((tile, i) => {
      const img = loaded[i];
      if (!img) return;
      const x = (tile.tx * SATCAM_TILE - leftT) * scale;
      const y = (tile.ty * SATCAM_TILE - topT) * scale;
      const size = SATCAM_TILE * scale;
      ctx.drawImage(img, x - 0.5, y - 0.5, size + 1, size + 1);
    });
    ctx.filter = "none";
    return { canvas: out, ok };
  };
  /* A closer, clearer picture for the keyless vision model. When a roof outline
     is known the view zooms around it so the house fills most of the frame, and
     the picture is drawn 1408 px wide so the ridge and hip lines have more pixels.
     The returned view gives the true scale in feet per picture pixel, and
     map(fx, fy) turns a picture point back into coordinates. */
  var satcamAiFrame = async (state, overlay = false) => {
    const size = satcamViewSize(state);
    const ring = satcamCleanRing(state.ring);
    let centre = { lat: state.center.lat, lon: state.center.lon };
    let zoom = state.zoom;
    if (ring.length >= 3) {
      const cen = satcamCentroid(ring);
      centre = { lat: cen.lat, lon: cen.lon };
      const fit = satcamFitZoom(ring, { canvas: { clientWidth: size.w, clientHeight: size.h } }, 0.88);
      zoom = satcamClamp(fit, state.zoom - 2.2, Math.min(SATCAM_MAX_Z, state.zoom + 2.0));
    } else {
      zoom = satcamClamp(state.zoom + 0.7, SATCAM_MIN_Z, SATCAM_MAX_Z);
    }
    const outW = 1408;
    const outH = Math.max(320, Math.round(outW * size.h / size.w));
    const frame2 = await satcamGrab(centre, zoom, size.w, size.h, outW, outH, { filter: "contrast(1.08) saturate(1.08)" });
    if (!frame2.canvas) return null;
    if (overlay) {
      const bp = satcamGeometry(state.scope);
      if (bp && bp.origin) {
        const ctx = frame2.canvas.getContext("2d");
        const k = outW / size.w;
        ctx.save();
        ctx.setTransform(k, 0, 0, k, 0, 0);
        const c = satcamProject(centre.lat, centre.lon, zoom);
        satcamDrawOverlay(ctx, bp, zoom, c.x - size.w / 2, c.y - size.h / 2);
        ctx.restore();
      }
    }
    let data = "";
    for (const q of [0.86, 0.8, 0.74, 0.68, 0.62, 0.56, 0.5, 0.44]) {
      data = frame2.canvas.toDataURL("image/jpeg", q);
      if (data.length <= 1250000) break;
    }
    if (!data || !data.startsWith("data:image/jpeg")) return null;
    const fpp = satcamFeetPerPixel(centre.lat, zoom);
    /* The picture is outW pixels across a view that is size.w map pixels wide, so one
       picture pixel covers fpp * size.w / outW feet. Give the model the true scale of
       the picture it sees, so its size check and corner placement use real feet. */
    const outFpp = fpp * (size.w / outW);
    const view = {
      width: outW,
      height: outH,
      zoom: Math.round(zoom * 1000) / 1000,
      center: { lat: Math.round(centre.lat * 1e7) / 1e7, lon: Math.round(centre.lon * 1e7) / 1e7 },
      feetPerPixel: Math.round(outFpp * 1000) / 1000,
      frameWidthFt: Math.round(outW * outFpp),
      frameHeightFt: Math.round(outH * outFpp)
    };
    const map = (fx, fy) => {
      const c = satcamProject(centre.lat, centre.lon, zoom);
      const left = c.x - size.w / 2;
      const top = c.y - size.h / 2;
      return satcamUnproject(left + satcamClamp(Number(fx), 0, 1) * size.w, top + satcamClamp(Number(fy), 0, 1) * size.h, zoom);
    };
    return { data, view, map, zoom };
  };
  /* Length in feet of the ridge, hip or valley lines the vision model traced, using
     the true scale of the picture it read. */
  var satcamAiLineFt = (framed, segs) => {
    if (!framed || !framed.view || !Array.isArray(segs)) return 0;
    const fpp = Number(framed.view.feetPerPixel) || 0;
    const w = Number(framed.view.width) || 0;
    const h = Number(framed.view.height) || 0;
    return segs.reduce((sum, seg) => {
      if (!Array.isArray(seg) || seg.length < 2) return sum;
      const a = Array.isArray(seg[0]) ? seg[0] : seg;
      const b = Array.isArray(seg[1]) ? seg[1] : seg.slice(2, 4);
      const dx = (Number(b && b[0]) - Number(a && a[0])) * w * fpp;
      const dy = (Number(b && b[1]) - Number(a && a[1])) * h * fpp;
      return sum + (Number.isFinite(dx) && Number.isFinite(dy) ? Math.hypot(dx, dy) : 0);
    }, 0);
  };
  var satcamAiPost = async (body) => {
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 44000) : null;
    try {
      const res = await fetch("./api/reno-sat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, role: (typeof get === "function" && get() && get().role) || "" }), signal: ctrl ? ctrl.signal : undefined });
      const data = await res.json().catch(() => null);
      return data && typeof data === "object" ? data : null;
    } catch {
      return null;
    } finally {
      if (timer) clearTimeout(timer);
    }
  };
  var satcamAiTakeMeta = (ai, data) => {
    ai.model = String(data?.model || "");
    ai.label = String(data?.label || data?.model || "");
    ai.provider = String(data?.provider || "");
    ai.keyless = Boolean(data?.keyless);
    ai.at = Date.now();
  };
  /* Moves the camera so the house point from AI sits in the middle, and fits
     the roof to about two thirds of the frame. */
  var satcamApplyAiView = (scope, { house, box, zoomDelta }) => {
    const state = SATCAM[scope];
    if (!state || !Array.isArray(house)) return false;
    const fx = satcamClamp(Number(house[0]), 0.02, 0.98);
    const fy = satcamClamp(Number(house[1]), 0.02, 0.98);
    if (!Number.isFinite(fx) || !Number.isFinite(fy)) return false;
    const target = satcamViewTarget(state, fx, fy, state.zoom);
    if (!Number.isFinite(target.lat) || !Number.isFinite(target.lon)) return false;
    state.center = { lat: target.lat, lon: target.lon };
    let delta = Number(zoomDelta) || 0;
    let cap = 0.6;
    if (box && box.x1 > box.x0 && box.y1 > box.y0) {
      const span = Math.max(box.x1 - box.x0, box.y1 - box.y0);
      if (span > 0.04) {
        delta = Math.log2(0.64 / span);
        cap = 1.4;
      }
    }
    if (delta) {
      state.zoom = satcamClamp(state.zoom + satcamClamp(delta, -2.2, 2.2), SATCAM_MIN_Z, SATCAM_MAX_Z);
      state.geoCache = null;
    }
    state.centerTouched = false;
    state.foundView = { center: { ...state.center }, zoom: state.zoom };
    state.bpSig = "";
    satcamDrawNow(state);
    satcamPaintHost(scope);
    return true;
  };
  var satcamAiLocate = async (scope, { address, city, postal, places = [] }) => {
    const state = SATCAM[scope];
    if (!state || typeof fetch !== "function") return null;
    const ai = satcamAiEnsure(state);
    ai.busy = "locate";
    ai.last = "";
    satcamStatus(scope, places.length > 1 ? "AI is checking the coordinate matches \u2026" : "Finding the property coordinates \u2026", "loading");
    satcamPaintHost(scope);
    const candidates = places.slice(0, 8).map((p, i) => ({
      lat: Number(p.lat),
      lon: Number(p.lon),
      label: String(p.label || [p.houseNumber, p.road].filter(Boolean).join(" ") || address || ""),
      houseNumber: String(p.houseNumber || ""),
      road: String(p.road || ""),
      source: String(p.source || ""),
      hasRing: Array.isArray(p.ring) && p.ring.length >= 3
    }));
    const data = await satcamAiPost({ action: "locate", address, city, postal, candidates });
    if (SATCAM[scope] !== state) return null;
    ai.busy = "";
    if (!data || !data.ok) {
      ai.last = "locate-error";
      ai.note = "Coordinate AI is busy right now, so the address service result was used.";
      satcamPaintHost(scope);
      return null;
    }
    satcamAiTakeMeta(ai, data);
    ai.last = "locate";
    ai.confidence = Number.isFinite(Number(data.confidence)) ? Number(data.confidence) : null;
    const pick = Number.isInteger(data.pick) ? data.pick : -1;
    const pickOk = pick >= 0 && pick < places.length ? pick : -1;
    const picked = pickOk >= 0 ? places[pickOk] : null;
    const cleaned = String(data.address || "").trim();
    if (!places.length) ai.note = cleaned ? `AI suggests searching \u201C${cleaned}\u201D.` : (data.note || "AI checked the address.");
    else if (picked) ai.note = data.note ? `AI picked the coordinate match: ${data.note}` : `AI picked coordinate match ${pickOk + 1} of ${places.length}.`;
    else if (places.length) ai.note = data.note ? `AI was unsure, so the closest address service match was used. ${data.note}` : "AI was unsure between the coordinate matches, so the closest address service result was used.";
    else ai.note = data.note || "AI checked the coordinate candidates.";
    satcamPaintHost(scope);
    return { data, pick: pickOk, picked, address: cleaned };
  };
  var satcamAiCenter = async (scope, opts = {}) => {
    const state = SATCAM[scope];
    if (!state || !state.canvas || !state.found) {
      satcamStatus(scope, "Find the property first, then AI can center the house on the overhead picture.", "warn");
      return null;
    }
    const ai = satcamAiEnsure(state);
    if (ai.busy) return null;
    const seq = state.seq;
    const token = (ai.token = (ai.token || 0) + 1);
    ai.busy = "center";
    ai.last = "";
    ai.suggestion = null;
    ai.advice = "";
    ai.next = "";
    ai.hint = "";
    satcamStatus(scope, "AI is looking at the overhead picture to find the house \u2026", "loading");
    satcamPaintHost(scope);
    const ready = await satcamWaitTiles(state, 5000);
    if (SATCAM[scope] !== state || state.seq !== seq || ai.token !== token) {
      if (ai.busy === "center") ai.busy = "";
      return null;
    }
    const framed = ready ? await satcamAiFrame(state, false) : null;
    if (SATCAM[scope] !== state || state.seq !== seq || ai.token !== token) {
      if (ai.busy === "center") ai.busy = "";
      return null;
    }
    const image = framed ? framed.data : "";
    if (!image) {
      ai.busy = "";
      ai.last = "error";
      ai.note = "The overhead picture is still loading. Wait a moment and press AI center roof again.";
      satcamStatus(scope, "The overhead picture is still loading. Press AI center roof again in a moment.", "warn");
      satcamPaintHost(scope);
      return null;
    }
    const optsList = (state.options || []).map((o, i) => ({
      label: o.addressLabel || o.typeLabel || `Building ${i + 1}`,
      kind: o.typeLabel || (o.estimated ? "estimated" : "footprint"),
      areaSqFt: Number(o.footprintSqFt || o.planSqFt || 0),
      distanceM: Number(o.distanceM || 0),
      hasRing: Array.isArray(o.ring) && o.ring.length >= 3
    }));
    const data = await satcamAiPost({ action: "center", image, address: state.address || "", city: state.city || "", center: state.center, zoom: state.zoom, view: framed.view, candidates: optsList });
    if (SATCAM[scope] !== state || state.seq !== seq || ai.token !== token) {
      if (ai.busy === "center") ai.busy = "";
      return null;
    }
    ai.busy = "";
    if (!data || !data.ok) {
      ai.last = "error";
      ai.note = "The free AI lane is busy right now. The roof outline is already centered from the address service; press AI center roof again to retry.";
      satcamStatus(scope, "The free AI lane is busy right now. The roof outline is already centered from the address service; press AI center roof to retry.", "warn");
      satcamPaintHost(scope);
      return null;
    }
    satcamAiTakeMeta(ai, data);
    const rawHouse = Array.isArray(data.center) && data.center[0] != null ? data.center : data.box ? [(data.box[0] + data.box[2]) / 2, (data.box[1] + data.box[3]) / 2] : null;
    /* The AI picture is a closer crop than the live view, so its house point is
       mapped back to coordinates and then into the live view. */
    let house = rawHouse;
    let boxZoom = null;
    if (rawHouse && framed) {
      const g = framed.map(rawHouse[0], rawHouse[1]);
      house = satcamViewFraction(state, g.lat, g.lon);
      const bx = Array.isArray(data.box) && data.box.length >= 4 ? data.box : null;
      if (bx) {
        const span = Math.max(bx[2] - bx[0], bx[3] - bx[1]);
        if (span > 0.04) boxZoom = framed.zoom + Math.log2(0.64 / span);
      }
    }
    const conf = Number.isFinite(Number(data.confidence)) ? Number(data.confidence) : 0.5;
    ai.last = "center";
    ai.confidence = conf;
    ai.note = data.note || "AI found the main house on the overhead picture.";
    if (!house || data.found === false || conf < 0.25) {
      ai.note = "AI could not pick out the main house clearly. Zoom out a little and press AI center roof again.";
      satcamStatus(scope, "AI could not pick out the main house clearly. Zoom out a little and press AI center roof again.", "warn");
      satcamPaintHost(scope);
      return data;
    }
    /* If AI points well away from the drawn roof and is unsure, keep the outline center. */
    const ringBox = satcamRingBox(state);
    if (ringBox && conf < 0.55) {
      const rcx = (ringBox.x0 + ringBox.x1) / 2;
      const rcy = (ringBox.y0 + ringBox.y1) / 2;
      const far = Math.abs(house[0] - rcx) > 0.28 || Math.abs(house[1] - rcy) > 0.28;
      if (far) {
        ai.note = "AI pointed away from the outlined roof, so the outline center was kept. Check the roof lines, or press AI center roof again.";
        satcamStatus(scope, "AI kept the outlined roof center. Check the roof lines, or press AI center roof again.", "warn");
        satcamPaintHost(scope);
        return data;
      }
    }
    if (!opts.force && state.centerTouched) {
      ai.suggestion = { type: "center", house, box: data.box || null, note: data.note || "" };
      ai.note = "AI found the house while you were moving the picture. Press Use AI framing to center it.";
      satcamStatus(scope, "AI found the house. Press Use AI framing to center it.", "ok");
      satcamPaintHost(scope);
      return data;
    }
    satcamApplyAiView(scope, { house, box: boxZoom == null ? null : undefined, zoomDelta: boxZoom == null ? 0 : satcamClamp(boxZoom - state.zoom, -2.2, 2.2) });
    const pitchBits = satcamApplyAiRoof(scope, data);
    const centerHint = [];
    if (pitchBits.length) centerHint.push(`AI set ${pitchBits.join(" \xB7 ")}.`);
    if (data.ridgeNote) centerHint.push(`Ridge check: ${data.ridgeNote}.`);
    if (centerHint.length) ai.hint = centerHint.join(" ");
    ai.note = data.note ? `AI centered the house: ${data.note}` : "AI centered the main house on the overhead picture.";
    const modelBit = satcamAdmin() ? ` \u00B7 ${ai.label || ai.model}` : "";
    satcamStatus(scope, `AI centered the house \u00B7 ${satcamCoordText(state.center.lat, state.center.lon)}${modelBit}`, "ok");
    satcamPaintHost(scope);
    return data;
  };
  var satcamAiReview = async (scope) => {
    const state = SATCAM[scope];
    if (!state || !state.canvas || !state.found) {
      satcamStatus(scope, "Find the property first, then AI can check the roof.", "warn");
      return null;
    }
    const ai = satcamAiEnsure(state);
    if (ai.busy) return null;
    const seq = state.seq;
    const token = (ai.token = (ai.token || 0) + 1);
    ai.busy = "review";
    ai.last = "";
    ai.suggestion = null;
    ai.advice = "";
    ai.next = "";
    ai.hint = "";
    satcamStatus(scope, "AI is checking the roof plan against the overhead picture \u2026", "loading");
    satcamPaintHost(scope);
    const ready = await satcamWaitTiles(state, 5000);
    if (SATCAM[scope] !== state || state.seq !== seq || ai.token !== token) {
      if (ai.busy === "review") ai.busy = "";
      return null;
    }
    const framed = ready ? await satcamAiFrame(state, true) : null;
    if (SATCAM[scope] !== state || state.seq !== seq || ai.token !== token) {
      if (ai.busy === "review") ai.busy = "";
      return null;
    }
    const image = framed ? framed.data : "";
    if (!image) {
      ai.busy = "";
      ai.last = "error";
      ai.note = "The overhead picture is still loading. Wait a moment and press AI check roof again.";
      satcamStatus(scope, "The overhead picture is still loading. Press AI check roof again in a moment.", "warn");
      satcamPaintHost(scope);
      return null;
    }
    const meta = satcamBlueprintMeta(scope);
    const { pitch, roofType } = satcamRoofOptions(scope);
    const roof = {
      pitch,
      roofType,
      roofSqFt: meta?.roofSqFt || 0,
      planSqFt: meta?.planSqFt || 0,
      squares: meta?.squares || 0,
      footprintSqFt: meta?.footprintSqFt || 0,
      estimated: Boolean(meta?.estimated),
      outlinePoints: Array.isArray(state.ring) ? state.ring.length : 0,
      ringBox: satcamRingBox(state),
      blueprintOn: state.showOverlay !== false
    };
    const data = await satcamAiPost({ action: "review", image, address: state.address || "", city: state.city || "", center: state.center, zoom: state.zoom, view: framed.view, roof });
    if (SATCAM[scope] !== state || state.seq !== seq || ai.token !== token) {
      if (ai.busy === "review") ai.busy = "";
      return null;
    }
    ai.busy = "";
    if (!data || !data.ok) {
      ai.last = "error";
      ai.note = "The free AI lane is busy right now. Press AI check roof again in a moment.";
      satcamStatus(scope, "The free AI lane is busy right now. Press AI check roof again in a moment.", "warn");
      satcamPaintHost(scope);
      return null;
    }
    satcamAiTakeMeta(ai, data);
    ai.last = "review";
    ai.advice = data.advice || "";
    ai.next = data.next || "";
    ai.confidence = Number.isFinite(Number(data.confidence)) ? Number(data.confidence) : null;
    const bits = [];
    const pitchBits = satcamApplyAiRoof(scope, data);
    if (pitchBits.length) bits.push(`AI set ${pitchBits.join(" \xB7 ")}.`);
    if (data.pitch || data.roofType) bits.push(`AI sees ${data.pitch ? `${data.pitch}/12` : "this pitch"}${data.roofType ? ` ${data.roofType}` : ""}.`);
    if (data.match != null) bits.push(`Outline match ${Math.round(Number(data.match) * 100)}%.`);
    if (data.ridgeMatch != null) bits.push(`Ridge match ${Math.round(Number(data.ridgeMatch) * 100)}%.`);
    if (data.ridgeNote) bits.push(`Ridge note: ${data.ridgeNote}.`);
    if (data.pitchWhy) bits.push(`Pitch clue: ${data.pitchWhy}.`);
    if (data.sizeOk === false) bits.push(`AI size check: the measured size does not fit the house, check the outline.`);
    else if (data.sizeOk === true) bits.push(`AI size check: the square footage fits the house.`);
    ai.hint = bits.join(" ");
    const house = Array.isArray(data.house) && data.house[0] != null && framed
      ? (() => { const g = framed.map(data.house[0], data.house[1]); return satcamViewFraction(state, g.lat, g.lon); })()
      : Array.isArray(data.house) && data.house[0] != null ? data.house : null;
    const zoomWord = data.zoom || "hold";
    const needsMove = Boolean(house && (Math.abs(house[0] - 0.5) > 0.07 || Math.abs(house[1] - 0.5) > 0.07 || data.centered === false));
    ai.suggestion = house && (needsMove || zoomWord !== "hold") ? { type: "review", house, zoomWord, box: null, note: data.advice || "" } : null;
    if (!ai.advice && !ai.next) ai.note = "AI looked at the roof plan and had no changes to suggest.";
    else ai.note = "";
    satcamStatus(scope, `AI checked the roof \u00B7 ${data.centered ? "house centered" : "framing tip ready"}${satcamAdmin() && ai.label ? ` \u00B7 ${ai.label}` : ""}`, "ok");
    satcamPaintHost(scope);
    return data;
  };
  /* AI draws the roof outline: the vision model traces the outer roof edge on the
     overhead picture, the corners are turned into map points, and the blueprint,
     measured area, quote and work order all rebuild from that outline. */
  var satcamAiOutline = async (scope) => {
    const state = SATCAM[scope];
    if (!state || !state.canvas || !state.found) {
      satcamStatus(scope, "Find the property first, then AI can draw the roof outline.", "warn");
      return null;
    }
    const ai = satcamAiEnsure(state);
    if (ai.busy) return null;
    const seq = state.seq;
    const token = (ai.token = (ai.token || 0) + 1);
    ai.busy = "outline";
    ai.last = "";
    ai.suggestion = null;
    ai.advice = "";
    ai.next = "";
    ai.hint = "";
    satcamStatus(scope, "AI is tracing the roof edge on the overhead picture \u2026", "loading");
    satcamPaintHost(scope);
    const ready = await satcamWaitTiles(state, 5000);
    if (SATCAM[scope] !== state || state.seq !== seq || ai.token !== token) {
      if (ai.busy === "outline") ai.busy = "";
      return null;
    }
    const framed = ready ? await satcamAiFrame(state, false) : null;
    if (SATCAM[scope] !== state || state.seq !== seq || ai.token !== token) {
      if (ai.busy === "outline") ai.busy = "";
      return null;
    }
    const image = framed ? framed.data : "";
    if (!image) {
      ai.busy = "";
      ai.last = "error";
      ai.note = "The overhead picture is still loading. Wait a moment and press AI draw roof outline again.";
      satcamStatus(scope, "The overhead picture is still loading. Press AI draw roof outline again in a moment.", "warn");
      satcamPaintHost(scope);
      return null;
    }
    const { pitch, roofType } = satcamRoofOptions(scope);
    const data = await satcamAiPost({ action: "outline", image, address: state.address || "", city: state.city || "", center: state.center, zoom: state.zoom, view: framed.view, roof: { pitch, roofType, frameWidthFt: framed.view.frameWidthFt, frameHeightFt: framed.view.frameHeightFt, feetPerPixel: framed.view.feetPerPixel } });
    if (SATCAM[scope] !== state || state.seq !== seq || ai.token !== token) {
      if (ai.busy === "outline") ai.busy = "";
      return null;
    }
    ai.busy = "";
    if (!data || !data.ok) {
      ai.last = "error";
      ai.note = "The free AI lane is busy right now. Press AI draw roof outline again in a moment.";
      satcamStatus(scope, "The free AI lane is busy right now. Press AI draw roof outline again in a moment.", "warn");
      satcamPaintHost(scope);
      return null;
    }
    satcamAiTakeMeta(ai, data);
    ai.last = "outline";
    ai.confidence = Number.isFinite(Number(data.confidence)) ? Number(data.confidence) : null;
    const pts = Array.isArray(data.outline) ? data.outline : [];
    const ring = pts.map((pt) => {
      const fx = Number(pt && pt[0]);
      const fy = Number(pt && pt[1]);
      if (!Number.isFinite(fx) || !Number.isFinite(fy)) return null;
      const g = framed ? framed.map(fx, fy) : satcamViewTarget(state, satcamClamp(fx, 0, 1), satcamClamp(fy, 0, 1), state.zoom);
      return g && Number.isFinite(g.lat) && Number.isFinite(g.lon) ? { lat: g.lat, lon: g.lon } : null;
    }).filter(Boolean);
    if (ring.length < 3 || data.found === false) {
      ai.note = data.note ? `AI could not trace a clear roof edge: ${data.note}` : "AI could not trace a clear roof edge. Zoom in on the roof and press AI draw roof outline again.";
      satcamStatus(scope, "AI could not trace a clear roof edge. Zoom in on the roof and try again.", "warn");
      satcamPaintHost(scope);
      return data;
    }
    const before = satcamBlueprintMeta(scope);
    state.prevRing = satcamCleanRing(state.ring);
    state.ring = satcamCleanRing(ring);
    state.estimated = false;
    if (state.foundOption) state.foundOption = { ...state.foundOption, ring: state.ring, estimated: false, typeLabel: "Roof outline drawn by AI" };
    state.geoCache = null;
    state.bpSig = "";
    const pitchBits = satcamApplyAiRoof(scope, data);
    const after = satcamBlueprintMeta(scope);
    /* Pull the camera in around the new roof so the house fills the frame. */
    try {
      if (after && Array.isArray(after.ring) && after.ring.length >= 3) {
        const cen2 = satcamCentroid(after.ring);
        state.center = { lat: cen2.lat, lon: cen2.lon };
        state.zoom = satcamClamp(satcamFitZoom(after.ring, state, 0.74), SATCAM_MIN_Z, SATCAM_MAX_Z);
        state.foundView = { center: { ...state.center }, zoom: state.zoom };
      }
    } catch (err) {}
    const bits = [`AI drew the roof outline with ${state.ring.length} corners.`];
    if (pitchBits.length) bits.push(`AI set ${pitchBits.join(" \xB7 ")}.`);
    const aiRidgeFt = satcamAiLineFt(framed, data.ridges);
    const aiHipFt = satcamAiLineFt(framed, data.hips);
    if (aiRidgeFt >= 4) bits.push(`AI traced about ${Math.round(aiRidgeFt)} LF of ridge${after && after.ridgeLF ? ` (drawing shows ${Math.round(after.ridgeLF)} LF)` : ""}.`);
    if (aiHipFt >= 4) bits.push(`AI traced about ${Math.round(aiHipFt)} LF of hips.`);
    if (data.ridgeNote) bits.push(`Ridge check: ${data.ridgeNote}.`);
    if (data.size && Number(data.size.widthFt) > 0 && Number(data.size.lengthFt) > 0) bits.push(`AI size check ${Number(data.size.widthFt)} \xD7 ${Number(data.size.lengthFt)} ft.`);
    if (data.pitchWhy) bits.push(`Pitch clue: ${data.pitchWhy}.`);
    if (before && after && before.roofSqFt !== after.roofSqFt) bits.push(`Roof area ${Number(before.roofSqFt).toLocaleString("en-CA")} \u2192 ${Number(after.roofSqFt).toLocaleString("en-CA")} sq ft.`);
    if (after) bits.push(`${after.planSqFt.toLocaleString("en-CA")} sq ft top view \xB7 ${after.squares} squares \xB7 ${after.pitch}/12 ${after.roofType}.`);
    ai.hint = bits.join(" ");
    ai.note = data.note ? `AI outline: ${data.note}` : "The blueprint preview now uses the AI outline. Take the picture, press Use this photo, then press Blueprint and 3D drawings are good to update the job.";
    satcamStatus(scope, `AI drew the roof outline \xB7 ${after ? `${Number(after.roofSqFt).toLocaleString("en-CA")} sq ft roof` : "outline ready"}${satcamAdmin() && ai.label ? ` \xB7 ${ai.label}` : ""}`, "ok");
    satcamPaintHost(scope);
    satcamDrawNow(state);
    /* tb870: the outline only changes the blueprint preview. Measurements and
       materials change when Blueprint and 3D drawings are good is pressed. */
    return data;
  };
  var satcamAiApply = (scope) => {
    const state = SATCAM[scope];
    if (!state) return;
    const ai = satcamAiEnsure(state);
    const sug = ai.suggestion;
    if (!sug || !Array.isArray(sug.house)) return;
    const delta = sug.type === "review" ? sug.zoomWord === "in" ? 0.5 : sug.zoomWord === "out" ? -0.5 : 0 : 0;
    satcamApplyAiView(scope, { house: sug.house, box: sug.box || null, zoomDelta: delta });
    ai.suggestion = null;
    ai.note = "AI framing applied. Check the roof lines, then press the circle.";
    satcamStatus(scope, `AI framing applied \u00B7 ${satcamCoordText(state.center.lat, state.center.lon)}`, "ok");
    satcamPaintHost(scope);
  };
  var satcamLocate = async (scope, input = {}) => {
    const state = SATCAM[scope];
    if (!state) return false;
    const address = String(input.address ?? state.address ?? "").trim();
    const city = String(input.city ?? state.city ?? "").trim();
    const postal = String(input.postal ?? state.postal ?? "").trim();
    state.address = address;
    state.city = city;
    state.postal = postal;
    const key = satcamAddrKey(address, city, postal);
    if (!address) {
      satcamStatus(scope, "Type the property address above first.", "warn");
      return false;
    }
    if (!input.force && state.found && state.locatedKey === key) {
      satcamStatus(scope, `Property found \u00B7 ${satcamCoordText(state.center.lat, state.center.lon)}`, "ok");
      return true;
    }
    const seq = (state.seq = (state.seq || 0) + 1);
    state.locatedKey = key;
    state.autoReviewed = false;
    state.pending = null;
    const ai = satcamAiEnsure(state);
    ai.busy = "";
    ai.suggestion = null;
    ai.note = "";
    ai.advice = "";
    ai.next = "";
    ai.hint = "";
    ai.last = "";
    satcamStatus(scope, `Finding ${[address, city].filter(Boolean).join(", ")} \u2026`, "loading");
    satcamPaintHost(scope);
    try {
      const place = await geocodeAddress2({ address, city, postal });
      if (SATCAM[scope] !== state || state.seq !== seq) return false;
      let places = [];
      if (place && Number.isFinite(Number(place.lat)) && Number.isFinite(Number(place.lon))) {
        places = [place, ...(Array.isArray(place.alternates) ? place.alternates.filter((p) => p && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lon))) : [])];
      }
      let aiLoc = null;
      if (typeof fetch === "function") {
        aiLoc = await satcamAiLocate(scope, { address, city, postal, places });
        if (SATCAM[scope] !== state || state.seq !== seq) return false;
      }
      /* If AI cleaned the address, search that line too and add any new match. */
      if (aiLoc && aiLoc.address && aiLoc.address.toLowerCase() !== address.toLowerCase()) {
        let retry = null;
        try {
          retry = await geocodeAddress2({ address: aiLoc.address, city, postal });
        } catch {
          retry = null;
        }
        if (SATCAM[scope] !== state || state.seq !== seq) return false;
        if (retry && Number.isFinite(Number(retry.lat)) && Number.isFinite(Number(retry.lon))) {
          places.push({ ...retry, alternates: [], aiCleaned: aiLoc.address });
        }
      }
      if (!places.length) {
        state.found = false;
        state.ring = [];
        state.estimated = false;
        state.foundOption = null;
        state.geoCache = null;
        state.bpSig = "";
        ai.busy = "";
        satcamStatus(scope, `No property found for that address. Check the spelling or add the city and postal code.${aiLoc?.address ? ` AI suggests: ${aiLoc.address}` : ""}`, "warn");
        satcamPaintHost(scope);
        satcamDrawNow(state);
        return false;
      }
      /* Put the AI-picked candidate, or the AI-cleaned address match, first. */
      let ordered = places.slice();
      const selected = aiLoc && aiLoc.pick >= 0 && places[aiLoc.pick] ? places[aiLoc.pick] : null;
      if (selected) {
        ordered = [selected, ...places.filter((p) => p !== selected)];
      } else if (aiLoc && aiLoc.address) {
        const cleanedPlace = places.find((p) => p.aiCleaned);
        if (cleanedPlace) ordered = [cleanedPlace, ...places.filter((p) => p !== cleanedPlace)];
      }
      let usedPlace = ordered[0];
      let ring = [];
      let foundOption = null;
      let usedOptions = [];
      for (const p of ordered) {
        usedPlace = p;
        const presetRing = Array.isArray(p.ring) && p.ring.length >= 3 ? p.ring : [];
        let options = [];
        if (typeof candidatesAt === "function") {
          options = await Promise.race([
            candidatesAt(Number(p.lat), Number(p.lon), {
              pitch: 6,
              wallHeightFt: 18,
              houseNumber: p.houseNumber || (typeof houseNumberFrom === "function" ? houseNumberFrom(p.label || address) : ""),
              road: p.road || "",
              ring: presetRing,
              osmWayId: p.osmWayId || ""
            }).catch(() => []),
            new Promise((resolve) => setTimeout(() => resolve([]), 6500))
          ]);
          if (SATCAM[scope] !== state || state.seq !== seq) return false;
          options = Array.isArray(options) ? options : [];
        }
        if (options.length && typeof calgary3dMeasureOptions === "function") {
          options = await calgary3dMeasureOptions(p, options, {
            address: p.label || address,
            rawAddress: address,
            city,
            onStart: () => satcamStatus(scope, "Reading the City 3D roof model to measure the real pitch\u2026", "loading")
          });
          if (SATCAM[scope] !== state || state.seq !== seq) return false;
        }
        usedOptions = options;
        const found = options.find((o) => Array.isArray(o.ring) && o.ring.length >= 3);
        if (found) {
          ring = found.ring;
          foundOption = found;
          break;
        }
        if (presetRing.length) {
          ring = presetRing;
          foundOption = { ...p, ring: presetRing, estimated: false, typeLabel: p.typeLabel || "Building footprint" };
          break;
        }
      }
      const activePlace = usedPlace || ordered[0];
      const cleanRing = satcamCleanRing(ring);
      const hasRing = cleanRing.length >= 3;
      const centre = hasRing ? satcamCentroid(cleanRing) : { lat: Number(activePlace.lat), lon: Number(activePlace.lon) };
      const zoom = hasRing ? satcamFitZoom(cleanRing, state) : 20.75;
      state.center = { lat: Number(centre.lat), lon: Number(centre.lon) };
      state.zoom = zoom;
      state.found = true;
      state.foundView = { center: { ...state.center }, zoom };
      state.foundAddress = aiLoc && aiLoc.address ? aiLoc.address : address;
      state.foundCity = city;
      state.ring = hasRing ? cleanRing : [];
      state.estimated = foundOption?.estimated === true;
      state.foundOption = foundOption;
      state.options = usedOptions;
      state.roofPitch = foundOption?.pitch || state.roofPitch || 0;
      state.pitchSource = foundOption?.pitchSource || "";
      state.roofType = foundOption?.roofType || state.roofType || "";
      /* tb870: the City 3D pitch stays on the blueprint preview. The estimate pitch
         changes only when Blueprint and 3D drawings are good is pressed. */
      state.roofOverhang = Number.isFinite(Number(foundOption?.overhangFt))
        ? Number(foundOption.overhangFt)
        : (typeof RP_OVERHANG_FT === "number" ? RP_OVERHANG_FT : 1.5);
      state.geoCache = null;
      state.bpSig = "";
      state.place = { lat: Number(activePlace.lat), lon: Number(activePlace.lon), label: String(activePlace.label || address) };
      state.centerTouched = false;
      ai.busy = "";
      satcamStatus(scope, `Property found \u00B7 ${satcamCoordText(state.center.lat, state.center.lon)}${hasRing ? " \u00B7 roof centered" : ""}. Center and zoom the roof, then press the circle to take a picture.`, "ok");
      satcamPaintHost(scope);
      satcamDrawNow(state);
      if (input.autoCenter !== false) {
        setTimeout(async () => {
          const current = SATCAM[scope];
          if (current === state && state.seq === seq && state.found && !state.pending && !state.busy) await satcamAiCenter(scope, { auto: true });
          const after = SATCAM[scope];
          /* One keyless AI check of the roof plan each time a property is found, so the
             pitch, roof type and outline are checked on the picture before any picture
             is taken. */
          if (after === state && state.seq === seq && state.found && !state.pending && !state.busy && !state.autoReviewed) {
            state.autoReviewed = true;
            satcamAiReview(scope);
          }
        }, 550);
      }
      return true;
    } catch {
      if (SATCAM[scope] === state && state.seq === seq) satcamStatus(scope, "The address search could not be reached. Check the connection and press Find property again.", "warn");
      return false;
    }
  };

  var satcamCapture = async (scope) => {
    const state = SATCAM[scope];
    if (!state || !state.canvas || state.busy || state.pending) return;
    if (!state.found) {
      satcamStatus(scope, "Find the property first: type the address and press Find property.", "warn");
      return;
    }
    state.busy = true;
    satcamPaintHost(scope);
    satcamStatus(scope, "Taking a high-resolution picture of the roof \u2026", "loading");
    try {
      const displayW = Math.max(1, state.canvas.clientWidth || 720);
      const displayH = Math.max(1, state.canvas.clientHeight || Math.round(displayW * 0.75));
      const outW = SATCAM_CAP_W;
      const outH = Math.round(outW / (displayW / displayH));
      const got = await satcamGrab(state.center, state.zoom, displayW, displayH, outW, outH);
      if (SATCAM[scope] !== state) return;
      if (!got.canvas) {
        state.busy = false;
        satcamStatus(scope, "Satellite tiles did not load. Check the connection and press the circle again.", "warn");
        satcamPaintHost(scope);
        return;
      }
      const out = got.canvas;
      let data = "";
      for (const q of [0.92, 0.86, 0.8, 0.72, 0.64, 0.56]) {
        data = out.toDataURL("image/jpeg", q);
        if (data.length <= 1250000) break;
      }
      if (!data || !data.startsWith("data:image/jpeg")) {
        state.busy = false;
        satcamStatus(scope, "The picture could not be saved. Try again.", "warn");
        satcamPaintHost(scope);
        return;
      }
      const meta = {
        lat: Math.round(state.center.lat * 1e7) / 1e7,
        lon: Math.round(state.center.lon * 1e7) / 1e7,
        zoom: Math.round(state.zoom * 100) / 100,
        width: outW,
        height: outH,
        source: "Esri World Imagery (live satellite tiles, no API key)",
        at: (/* @__PURE__ */ new Date()).toISOString(),
        address: state.foundAddress || state.address || "",
        city: state.foundCity || state.city || "",
        blueprint: satcamBlueprintMeta(scope)
      };
      state.pending = { data, ...meta };
      state.busy = false;
      satcamStatus(scope, "Picture ready. Press Use this photo.", "ok");
      satcamPaintHost(scope);
    } catch {
      state.busy = false;
      satcamStatus(scope, "The picture could not be taken. Check the connection and try again.", "warn");
      satcamPaintHost(scope);
    }
  };

  var satcamChangeZoom = (scope, delta) => {
    const state = SATCAM[scope];
    if (!state) return;
    state.zoom = satcamClamp(state.zoom + delta, SATCAM_MIN_Z, SATCAM_MAX_Z);
    state.centerTouched = true;
    satcamStatus(scope, `Free move \u00B7 ${satcamCoordText(state.center.lat, state.center.lon)} \u00B7 zoom ${state.zoom.toFixed(1)}`, "");
    satcamPaintHost(scope);
    satcamDrawNow(state);
  };

  /* tb870: the blueprint and 3D drawings are only approved here, with the
     Blueprint and 3D drawings are good button. This is the only place the
     estimate, quote or work order measurements and materials change. */
  var satcamConfirmGood = (scope) => {
    const state = SATCAM[scope];
    if (!state || !state.saved) return;
    const metaBp = state.savedMeta && state.savedMeta.blueprint;
    let bp = metaBp && Array.isArray(metaBp.ring) && metaBp.ring.length >= 3 ? metaBp : null;
    if (!bp) {
      const now = satcamBlueprintMeta(scope);
      if (now && Array.isArray(now.ring) && now.ring.length >= 3) bp = now;
    }
    if (!bp) {
      satcamStatus(scope, "No roof blueprint is ready yet. Center the roof in the picture, take the picture again and press Use this photo.", "warn");
      satcamPaintHost(scope);
      return;
    }
    const goodMeta = { ...(state.savedMeta || {}), blueprint: bp, good: true, goodAt: (/* @__PURE__ */ new Date()).toISOString() };
    state.savedMeta = goodMeta;
    state.goodDone = true;
    state.bpSig = "";
    satcamPaintHost(scope);
    satcamStatus(scope, "Blueprint and 3D drawings are good. Measurements and materials are updated.", "ok");
    if (typeof state.onBlueprint === "function") {
      try {
        state.onBlueprint(bp, goodMeta);
      } catch (err) {}
    }
  };
  var satcamWire = () => {
    if (SATCAM_WIRED || typeof document === "undefined") return;
    SATCAM_WIRED = true;
    const scopeOf = (el) => el?.closest?.("[data-sat-camera]")?.getAttribute("data-sat-camera") || "";
    const readEstimateAddress = () => ({
      address: document.querySelector('[data-est-field="address"]')?.value || "",
      city: document.querySelector('[data-est-field="city"]')?.value || "",
      postal: document.querySelector('[data-est-field="postal"]')?.value || ""
    });
    const readScopeAddress = (scope) => {
      if (scope === "est") return readEstimateAddress();
      if (scope === "wo") return { address: document.getElementById("wo-address")?.value || "", city: document.getElementById("wo-city")?.value || "", postal: document.getElementById("wo-postal")?.value || "" };
      if (scope === "q") return { address: document.getElementById("q-address")?.value || "", city: "", postal: "" };
      return { address: SATCAM[scope]?.address || "", city: SATCAM[scope]?.city || "", postal: SATCAM[scope]?.postal || "" };
    };
    const scopeFieldOf = (el) => {
      if (!el || !el.matches) return "";
      if (el.matches('[data-est-field="address"], [data-est-field="city"], [data-est-field="postal"]')) return "est";
      if (el.id === "wo-address" || el.id === "wo-city" || el.id === "wo-postal") return "wo";
      if (el.id === "q-address") return "q";
      return "";
    };
    const locateFromButton = (scope) => {
      const values = readScopeAddress(scope);
      satcamLocate(scope, { ...values, force: true });
    };
    document.addEventListener("click", async (event) => {
      const findBtn = event.target.closest("[data-sat-find]");
      if (findBtn) {
        locateFromButton(scopeOf(findBtn));
        return;
      }
      const recenterBtn = event.target.closest("[data-sat-recenter]");
      if (recenterBtn) {
        const scope = scopeOf(recenterBtn);
        const state = SATCAM[scope];
        if (!state) return;
        if (state.foundView) {
          state.center = { ...state.foundView.center };
          state.zoom = state.foundView.zoom;
          state.centerTouched = false;
          satcamStatus(scope, `Property point \u00B7 ${satcamCoordText(state.center.lat, state.center.lon)}`, "ok");
          satcamPaintHost(scope);
          satcamDrawNow(state);
        } else if (state.found) {
          satcamStatus(scope, "This is the property point. Press Find property to center it again.", "");
        } else {
          locateFromButton(scope);
        }
        return;
      }
      const aiBtn = event.target.closest("[data-sat-ai-action]");
      if (aiBtn) {
        const scope = scopeOf(aiBtn);
        const state = SATCAM[scope];
        if (!state) return;
        const ai = satcamAiEnsure(state);
        if (ai.busy) return;
        const action = aiBtn.getAttribute("data-sat-ai-action");
        if (action === "frame" || action === "locate") {
          const values = readScopeAddress(scope);
          if (!String(values.address || "").trim()) {
            satcamStatus(scope, "Type the property address above first, then AI can find the coordinates.", "warn");
            return;
          }
          await satcamLocate(scope, { ...values, force: true, autoCenter: action === "frame" });
          return;
        }
        if (action === "center") {
          await satcamAiCenter(scope, { force: true });
          return;
        }
        if (action === "review") {
          await satcamAiReview(scope);
          return;
        }
        if (action === "outline") {
          await satcamAiOutline(scope);
          return;
        }
        return;
      }
      const aiApplyBtn = event.target.closest("[data-sat-ai-apply]");
      if (aiApplyBtn) {
        satcamAiApply(scopeOf(aiApplyBtn));
        return;
      }
      const zoomBtn = event.target.closest("[data-sat-zoom]");
      if (zoomBtn) {
        satcamChangeZoom(scopeOf(zoomBtn), zoomBtn.getAttribute("data-sat-zoom") === "in" ? 0.45 : -0.45);
        return;
      }
      const shootBtn = event.target.closest("[data-sat-shoot]");
      if (shootBtn) {
        await satcamCapture(scopeOf(shootBtn));
        return;
      }
      const overlayBtn = event.target.closest("[data-sat-overlay]");
      if (overlayBtn) {
        const scope = scopeOf(overlayBtn);
        const state = SATCAM[scope];
        if (!state) return;
        state.showOverlay = state.showOverlay === false;
        state.bpSig = "";
        satcamPaintHost(scope);
        satcamDrawNow(state);
        return;
      }
      const retakeBtn = event.target.closest("[data-sat-retake]");
      if (retakeBtn) {
        const scope = scopeOf(retakeBtn);
        const state = SATCAM[scope];
        if (!state) return;
        state.pending = null;
        satcamStatus(scope, "Retake the picture: drag or zoom the roof, then press the circle.", "");
        satcamPaintHost(scope);
        return;
      }
      const goodBtn = event.target.closest("[data-sat-good]");
      if (goodBtn) {
        satcamConfirmGood(scopeOf(goodBtn));
        return;
      }
      const acceptBtn = event.target.closest("[data-sat-accept]");
      if (acceptBtn) {
        const scope = scopeOf(acceptBtn);
        const state = SATCAM[scope];
        const pending = state?.pending;
        if (!state || !pending) return;
        const { data, ...meta } = pending;
        state.saved = data;
        state.savedMeta = { ...meta, good: false };
        state.pending = null;
        state.goodDone = false;
        state.bpSig = "";
        satcamPaintHost(scope);
        satcamStatus(scope, "Photo saved. Check the blueprint and 3D drawings below. If they are good, press Blueprint and 3D drawings are good to update the measurements and materials.", "ok");
        if (typeof state.onAccept === "function") state.onAccept(data, state.savedMeta);
        return;
      }
    });
    const refreshEstBlueprint = () => {
      const state = SATCAM.est;
      if (!state) return;
      state.bpSig = "";
      satcamPaintHost("est");
      satcamDrawNow(state);
    };
    /* Address changes are geocoded after a pause so the pin follows what is typed. */
    document.addEventListener("input", (event) => {
      const el = event.target;
      if (!el || !el.matches) return;
      if (el.matches('[data-est-field="pitch"], [data-est-field="roofType"]')) {
        refreshEstBlueprint();
        return;
      }
      const scope = scopeFieldOf(el);
      if (!scope) return;
      const state = SATCAM[scope];
      if (!state) return;
      const values = readScopeAddress(scope);
      const key = satcamAddrKey(values.address, values.city, values.postal);
      state.address = values.address;
      state.city = values.city;
      state.postal = values.postal;
      if (state.locatedKey && key !== state.locatedKey) {
        state.pending = null;
        state.locatedKey = "";
        state.found = false;
        state.ring = [];
        state.estimated = false;
        state.foundOption = null;
        state.geoCache = null;
        state.bpSig = "";
        state.saved = "";
        state.savedMeta = null;
        state.goodDone = false;
        satcamPaintHost(scope);
      }
      clearTimeout(state.findTimer);
      if (values.address.trim().length < 5) {
        satcamStatus(scope, "Type the property address above to find the house.", "");
        return;
      }
      state.findTimer = setTimeout(() => {
        const latest = SATCAM[scope];
        if (!latest || !document.querySelector(`[data-sat-camera="${scope}"]`)) return;
        const now = readScopeAddress(scope);
        satcamLocate(scope, now);
      }, 1050);
    });
    document.addEventListener("change", (event) => {
      const el = event.target;
      if (!el || !el.matches || !el.matches('[data-est-field="pitch"], [data-est-field="roofType"]')) return;
      refreshEstBlueprint();
    });
    document.addEventListener("wheel", (event) => {
      const canvas = event.target && event.target.closest ? event.target.closest("[data-sat-canvas]") : null;
      if (!canvas) return;
      const scope = scopeOf(canvas);
      const state = SATCAM[scope];
      if (!state || state.pending) return;
      event.preventDefault();
      satcamChangeZoom(scope, event.deltaY < 0 ? 0.28 : -0.28);
    }, { passive: false });
    const pointerDown = (event) => {
      const canvas = event.target && event.target.closest ? event.target.closest("[data-sat-canvas]") : null;
      if (!canvas) return;
      const scope = scopeOf(canvas);
      const state = SATCAM[scope];
      if (!state || state.pending) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      event.preventDefault();
      if (!state.pointers) state.pointers = /* @__PURE__ */ new Map();
      state.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
      }
      if (state.pointers.size === 2) {
        const pair = [...state.pointers.values()];
        state.pinch = {
          dist: Math.hypot(pair[0].x - pair[1].x, pair[0].y - pair[1].y) || 1,
          zoom: state.zoom
        };
      }
      state.drag = { pointerId: event.pointerId };
    };
    document.addEventListener("pointerdown", pointerDown);
    document.addEventListener("pointermove", (event) => {
      const scope = Object.keys(SATCAM).find((key) => SATCAM[key].pointers && SATCAM[key].pointers.has(event.pointerId));
      if (!scope) return;
      const state = SATCAM[scope];
      if (!state || !state.canvas || state.pending) return;
      const previous = state.pointers.get(event.pointerId);
      if (!previous) return;
      const dx = event.clientX - previous.x;
      const dy = event.clientY - previous.y;
      state.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      event.preventDefault();
      if (state.pointers.size >= 2 && state.pinch) {
        const pair = [...state.pointers.values()];
        const dist = Math.hypot(pair[0].x - pair[1].x, pair[0].y - pair[1].y) || 1;
        state.zoom = satcamClamp(state.pinch.zoom + Math.log2(dist / state.pinch.dist), SATCAM_MIN_Z, SATCAM_MAX_Z);
        state.centerTouched = true;
        satcamStatus(scope, `Free move \u00B7 ${satcamCoordText(state.center.lat, state.center.lon)} \u00B7 zoom ${state.zoom.toFixed(1)}`, "");
        satcamPaintHost(scope);
        satcamDrawNow(state);
        return;
      }
      const centre = satcamProject(state.center.lat, state.center.lon, state.zoom);
      const next = satcamUnproject(centre.x - dx, centre.y - dy, state.zoom);
      state.center = next;
      state.centerTouched = true;
      satcamStatus(scope, `Free move \u00B7 ${satcamCoordText(state.center.lat, state.center.lon)} \u00B7 zoom ${state.zoom.toFixed(1)}`, "");
      satcamPaintHost(scope);
      satcamDrawNow(state);
    });
    const pointerUp = (event) => {
      const scope = Object.keys(SATCAM).find((key) => SATCAM[key].pointers && SATCAM[key].pointers.has(event.pointerId));
      if (!scope) return;
      const state = SATCAM[scope];
      state.pointers.delete(event.pointerId);
      if (state.pointers.size < 2) state.pinch = null;
      if (!state.pointers.size) {
        state.pointers = null;
        state.drag = null;
        state.pinch = null;
      }
    };
    document.addEventListener("pointerup", pointerUp);
    document.addEventListener("pointercancel", pointerUp);
  };

  var satcamAutoBind = () => {
    if (typeof document === "undefined") return;
    const hosts = document.querySelectorAll("[data-sat-camera]");
    hosts.forEach((host) => {
      if (host.dataset.satcamBound === "1") return;
      const scope = host.getAttribute("data-sat-camera") || "est";
      if (!SATCAM_OPTS[scope]) return;
      satcamMount(scope, SATCAM_OPTS[scope], host);
    });
  };
  var satcamObserve = () => {
    if (typeof document === "undefined" || !document.body || SATCAM_OBSERVER || typeof MutationObserver !== "function") return;
    SATCAM_OBSERVER = new MutationObserver(() => {
      clearTimeout(SATCAM_OBSERVE_TIMER);
      /* The page is rebuilt in one synchronous step, but waiting a moment lets the
         whole new form settle before the camera binds to its canvas. */
      SATCAM_OBSERVE_TIMER = setTimeout(satcamAutoBind, 30);
    });
    SATCAM_OBSERVER.observe(document.body, { childList: true, subtree: true });
  };
  var satcamProvide = (scope = "est", opts = {}) => {
    SATCAM_OPTS[scope] = opts;
    satcamWire();
    satcamObserve();
    /* If the form is already on the page, bind right away; otherwise the observer
       catches the card the moment it is inserted. */
    setTimeout(satcamAutoBind, 0);
  };
  var satcamMount = (scope = "est", opts = {}, directHost = null) => {
    satcamWire();
    const host = directHost || document.querySelector(`[data-sat-camera="${scope}"]`);
    if (!host) return;
    host.dataset.satcamBound = "1";
    let state = SATCAM[scope];
    if (!state) {
      state = SATCAM[scope] = {
        scope,
        center: { lat: 53.55, lon: -113.49 },
        zoom: 18.2,
        found: false,
        saved: "",
        savedMeta: null,
        pending: null,
        status: "Type the property address above to find the house.",
        statusTone: ""
      };
    }
    if (state.observer) {
      try {
        state.observer.disconnect();
      } catch {
      }
      state.observer = null;
    }
    state.host = host;
    state.canvas = host.querySelector("[data-sat-canvas]");
    state.bpSig = "";
    state.onAccept = typeof opts.onAccept === "function" ? opts.onAccept : state.onAccept;
    state.onBlueprint = typeof opts.onBlueprint === "function" ? opts.onBlueprint : state.onBlueprint;
    if ("saved" in opts) {
      const savedPhoto = opts.saved && opts.saved.data ? opts.saved : null;
      state.saved = savedPhoto ? String(savedPhoto.data) : "";
      state.savedMeta = savedPhoto ? savedPhoto : null;
      state.goodDone = Boolean(savedPhoto && savedPhoto.good === true);
      const savedBp = savedPhoto?.blueprint;
      if (savedBp && Array.isArray(savedBp.ring) && savedBp.ring.length >= 3) {
        state.ring = satcamCleanRing(savedBp.ring);
        state.estimated = savedBp.estimated === true;
        state.roofPitch = savedBp.pitch || state.roofPitch || 0;
        state.roofType = savedBp.roofType || state.roofType || "";
        if (Number.isFinite(Number(savedBp.overhangFt))) state.roofOverhang = Number(savedBp.overhangFt);
        state.geoCache = null;
      } else if (!state.found) {
        state.ring = [];
      }
    }
    state.address = String(opts.address ?? state.address ?? "");
    state.city = String(opts.city ?? state.city ?? "");
    state.postal = String(opts.postal ?? state.postal ?? "");
    /* A different address on the form moves the camera to that house. */
    const mountKey = satcamAddrKey(state.address, state.city, state.postal);
    if (state.initialized && state.locatedKey && mountKey && state.address.trim().length >= 5 && state.locatedKey !== mountKey) {
      state.locatedKey = "";
      state.found = false;
      state.ring = [];
      state.estimated = false;
      state.foundOption = null;
      state.geoCache = null;
      state.pending = null;
      state.bpSig = "";
      clearTimeout(state.findTimer);
      state.findTimer = setTimeout(() => {
        const current = SATCAM[scope];
        if (current === state && document.querySelector(`[data-sat-camera="${scope}"]`)) satcamLocate(scope, { address: current.address, city: current.city, postal: current.postal });
      }, 1100);
    }
    if (state.canvas && typeof ResizeObserver === "function") {
      state.observer = new ResizeObserver(() => {
        const current = SATCAM[scope];
        if (current === state) satcamDrawNow(current);
      });
      state.observer.observe(state.canvas);
    }
    if (!state.initialized) {
      state.initialized = true;
      const savedMeta = state.savedMeta;
      if (savedMeta && Number.isFinite(Number(savedMeta.lat)) && Number.isFinite(Number(savedMeta.lon))) {
        state.center = { lat: Number(savedMeta.lat), lon: Number(savedMeta.lon) };
        state.zoom = satcamClamp(Number(savedMeta.zoom) || 19.25, SATCAM_MIN_Z, SATCAM_MAX_Z);
        state.found = true;
        state.foundView = { center: { ...state.center }, zoom: state.zoom };
        state.locatedKey = "";
        satcamStatus(scope, `Saved top view position \u00B7 ${satcamCoordText(state.center.lat, state.center.lon)}. Drag or zoom if you need a new picture.`, "ok");
      } else if (opts.roofLookup?.place && Number.isFinite(Number(opts.roofLookup.place.lat))) {
        state.center = { lat: Number(opts.roofLookup.place.lat), lon: Number(opts.roofLookup.place.lon) };
        state.zoom = 19.25;
        state.found = true;
        state.foundView = { center: { ...state.center }, zoom: state.zoom };
        const known = (opts.roofLookup.options || []).find((o) => String(o.id) === String(opts.roofLookup.chosenId)) || (opts.roofLookup.options || [])[0];
        if (known && Array.isArray(known.ring) && known.ring.length >= 3) {
          state.ring = satcamCleanRing(known.ring);
          state.estimated = known.estimated === true;
          state.foundOption = known;
          state.roofPitch = known.pitch || opts.roofLookup.pitch || state.roofPitch || 0;
          state.roofType = known.roofType || state.roofType || "";
          state.roofOverhang = Number.isFinite(Number(known.overhangFt))
            ? Number(known.overhangFt)
            : (typeof RP_OVERHANG_FT === "number" ? RP_OVERHANG_FT : 1.5);
          state.geoCache = null;
        }
      } else if (state.address.trim().length >= 5) {
        setTimeout(() => {
          const current = SATCAM[scope];
          if (current === state) satcamLocate(scope, { address: current.address, city: current.city, postal: current.postal });
        }, 80);
      }
    }
    satcamPaintHost(scope);
    requestAnimationFrame(() => {
      if (SATCAM[scope] === state) satcamDrawNow(state);
    });
  };
