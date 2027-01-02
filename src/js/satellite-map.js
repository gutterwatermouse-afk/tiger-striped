  // files/js/satellite-map.js
  var TILE = 256;
  var MIN_Z = 4;
  var MAX_Z = 21;
  var HOME = { lat: 53.9, lon: -114.6, z: 6 };
  var IMAGERY = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile";
  var PLACES_LABELS = "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile";
  var ROADS = "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile";
  var view = { ...HOME };
  var fitted = false;
  var pins = [];
  var routes = [];
  var places = [];
  var wired = false;
  var drag = null;
  var activePin = null;
  var userPin = null;
  var placingPin = null;
  var clamp2 = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  var worldSize = (z) => TILE * 2 ** z;
  var project = (lon, lat, z) => {
    const size = worldSize(z);
    const x = (lon + 180) / 360 * size;
    const s2 = Math.sin(clamp2(lat, -85, 85) * (Math.PI / 180));
    const y = (0.5 - Math.log((1 + s2) / (1 - s2)) / (4 * Math.PI)) * size;
    return { x, y };
  };
  var unproject = (x, y, z) => {
    const size = worldSize(z);
    const lon = x / size * 360 - 180;
    const n4 = Math.PI - 2 * Math.PI * y / size;
    const lat = 180 / Math.PI * Math.atan(0.5 * (Math.exp(n4) - Math.exp(-n4)));
    return { lon, lat };
  };
  var setSatelliteData = (data = {}) => {
    if (Array.isArray(data.pins)) {
      const before = pins.map((p) => `${p.lat.toFixed(4)},${p.lon.toFixed(4)}`).join("|");
      const after = data.pins.map((p) => `${p.lat.toFixed(4)},${p.lon.toFixed(4)}`).join("|");
      pins = data.pins;
      if (before !== after) fitted = false;
    }
    if (Array.isArray(data.routes)) routes = data.routes;
    if (Array.isArray(data.places)) places = data.places;
    if (data.user !== void 0) userPin = data.user;
  };
  var focusUser = () => {
    if (!userPin) return false;
    view = { lat: userPin.lat, lon: userPin.lon, z: 17 };
    fitted = true;
    activePin = null;
    paintSatelliteMap();
    return true;
  };
  var setPlacingPin = (id) => {
    placingPin = id || null;
    activePin = null;
    if (placingPin) {
      const p = pins.find((x) => x.id === placingPin);
      if (p) view = { lat: p.lat, lon: p.lon, z: Math.max(view.z, 18) };
      fitted = true;
    }
    paintSatelliteMap();
  };
  var focusRoof = (id) => {
    const p = pins.find((x) => x.id === id);
    if (!p) return false;
    const lat = Number(p.roof?.lat ?? p.lat);
    const lon = Number(p.roof?.lon ?? p.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return false;
    view = { lat, lon, z: 20 };
    fitted = true;
    activePin = id;
    paintSatelliteMap();
    return true;
  };
  var setSatelliteFull = (on) => {
    const host = document.querySelector("[data-sat-map]");
    if (!host) return false;
    const wrap3 = host.closest(".sat-wrap") || host;
    wrap3.classList.toggle("sat-fullscreen", Boolean(on));
    document.body.classList.toggle("sat-full-open", Boolean(on));
    const btn = host.querySelector("[data-map-full]");
    if (btn) btn.textContent = on ? "Exit full screen" : "Full screen";
    paintSatelliteMap();
    return true;
  };
  var focusPlace = (name) => {
    const p = places.find((x) => x.name === name);
    if (!p) return;
    view = { lat: p.lat, lon: p.lon, z: 12 };
  };
  var tileUrl = (set, z, x, y) => `${set}/${z}/${y}/${x}`;
  var fitPins = (W, H) => {
    if (!pins.length) return null;
    const lats = pins.map((p) => p.lat);
    const lons = pins.map((p) => p.lon);
    const lat0 = Math.min(...lats), lat1 = Math.max(...lats);
    const lon0 = Math.min(...lons), lon1 = Math.max(...lons);
    const centreLat = (lat0 + lat1) / 2;
    const centreLon = (lon0 + lon1) / 2;
    for (let z = MAX_Z; z >= 4; z -= 1) {
      const tl = project(lon0, lat1, z);
      const br = project(lon1, lat0, z);
      if (br.x - tl.x <= W * 0.7 && br.y - tl.y <= H * 0.7) {
        return { lat: centreLat, lon: centreLon, z: Math.min(z + 1, 14) };
      }
    }
    return { lat: centreLat, lon: centreLon, z: 8 };
  };
  var fitProvince = (W, H) => {
    const boxed = fitPins(W, H);
    if (boxed) {
      view = boxed;
      return;
    }
    view = { lat: 53.4, lon: -114.3, z: W < 620 ? 5 : 6 };
  };
  function paintSatelliteMap() {
    const host = document.querySelector("[data-sat-map]");
    if (!host) return;
    const layer = host.querySelector("[data-sat-tiles]");
    const overlay = host.querySelector("[data-sat-overlay]");
    if (!layer || !overlay) return;
    const W = host.clientWidth || 640;
    const H = host.clientHeight || 460;
    if (!fitted) {
      fitProvince(W, H);
      fitted = true;
    }
    const z = clamp2(Math.round(view.z), MIN_Z, MAX_Z);
    const center = project(view.lon, view.lat, z);
    const left = center.x - W / 2;
    const top = center.y - H / 2;
    const n4 = 2 ** z;
    const x0 = Math.floor(left / TILE);
    const x1 = Math.floor((left + W) / TILE);
    const y0 = Math.floor(top / TILE);
    const y1 = Math.floor((top + H) / TILE);
    let tiles = "";
    for (let ty = y0; ty <= y1; ty += 1) {
      if (ty < 0 || ty >= n4) continue;
      for (let tx = x0; tx <= x1; tx += 1) {
        const wrapped = (tx % n4 + n4) % n4;
        const x = tx * TILE - left;
        const y = ty * TILE - top;
        tiles += `<img src="${tileUrl(IMAGERY, z, wrapped, ty)}" alt="" decoding="async"
        style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px" data-tile="1"
        onerror="this.closest('[data-sat-map]')?.classList.add('sat-offline')" loading="lazy">`;
      }
    }
    const labelSet = z <= 10 ? PLACES_LABELS : ROADS;
    let labels = "";
    for (let ty = y0; ty <= y1; ty += 1) {
      if (ty < 0 || ty >= n4) continue;
      for (let tx = x0; tx <= x1; tx += 1) {
        const wrapped = (tx % n4 + n4) % n4;
        const x = tx * TILE - left;
        const y = ty * TILE - top;
        labels += `<img src="${tileUrl(labelSet, z, wrapped, ty)}" alt="" decoding="async" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px" data-label="1" loading="lazy">`;
      }
    }
    layer.innerHTML = `${tiles}<div class="sat-labels">${labels}</div>`;
    const projected = [];
    pins.forEach((p) => {
      const w = project(p.lon, p.lat, z);
      const x = w.x - left;
      const y = w.y - top;
      if (x < -60 || y < -60 || x > W + 60 || y > H + 60) return;
      projected.push({ p, x, y });
    });
    const pinSpots = [];
    const clusterSpots = [];
    const fixedSpots = projected.filter((pt) => pt.p.pinKind === "driver");
    const mapSpots = projected.filter((pt) => pt.p.pinKind !== "driver");
    if (z <= 9) {
      const cells = /* @__PURE__ */ new Map();
      mapSpots.forEach((pt) => {
        const key = `${Math.floor(pt.x / 66)}:${Math.floor(pt.y / 66)}`;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(pt);
      });
      cells.forEach((group) => {
        if (group.length === 1) {
          pinSpots.push(group[0]);
          return;
        }
        const x = group.reduce((n5, q) => n5 + q.x, 0) / group.length;
        const y = group.reduce((n5, q) => n5 + q.y, 0) / group.length;
        const lat = group.reduce((n5, q) => n5 + q.p.lat, 0) / group.length;
        const lon = group.reduce((n5, q) => n5 + q.p.lon, 0) / group.length;
        clusterSpots.push({ x, y, lat, lon, count: group.length, ids: group.map((q) => q.p.id) });
      });
    } else {
      const placed = [];
      mapSpots.forEach((pt) => {
        let x = pt.x;
        let y = pt.y;
        let angle = 0.6;
        let radius = 16;
        let tries = 0;
        while (tries < 40 && placed.some((q) => Math.hypot(q.x - x, q.y - y) < 18)) {
          x = pt.x + Math.cos(angle) * radius;
          y = pt.y + Math.sin(angle) * radius;
          angle += 0.9;
          radius += 2.4;
          tries += 1;
        }
        placed.push({ x, y });
        pinSpots.push({ ...pt, x, y });
      });
    }
    fixedSpots.forEach((pt) => pinSpots.push(pt));
    const trailShapes = routes.map((r) => ({
      id: r.id, tone: r.tone || "driver",
      points: (Array.isArray(r.points) ? r.points : []).map((pt) => {
        const xy = project(Number(pt.lon), Number(pt.lat), z);
        return `${(xy.x - left).toFixed(1)},${(xy.y - top).toFixed(1)}`;
      }).join(" ")
    })).filter((r) => r.points);
    const trailLayer = trailShapes.length ? `<svg class="sat-trails" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${trailShapes.map((r) => `<polyline points="${r.points}" class="sat-trail ${escapeAttr(r.tone)}" data-sat-trail="${escapeAttr(r.id)}"/>`).join("")}</svg>` : "";
    const pinHtml = pinSpots.map(({ p, x, y }) => {
      const open = activePin === p.id ? " open" : "";
      const numbered = Number.isFinite(Number(p.order)) && Number(p.order) > 0;
      const dot = p.glyph ? `<span class="sat-pin-glyph">${escapeHtml(p.glyph)}</span>` : p.photo ? '<span class="sat-pin-dot photo"></span>' : numbered ? `<span class="sat-pin-num">${Number(p.order)}</span>` : '<span class="sat-pin-dot"></span>';
      const title2 = p.pinKind === "driver" ? `${p.label} \xB7 ${p.attention || ""}` : `${p.id} \xB7 ${p.label}${p.approx ? " \xB7 address needs review" : ""}`;
      return `<button class="sat-pin ${p.tone || "auction"}${open}${numbered ? " numbered" : ""}${p.photo ? " photo" : ""}${p.approx ? " approx" : ""}${p.pinKind === "driver" ? " driver" : ""}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px"
      data-sat-pin="${escapeAttr(p.id)}" data-pin-kind="${escapeAttr(p.pinKind || "job")}" title="${escapeAttr(title2)}" aria-label="${escapeAttr(`${p.label}${p.attention ? `, ${p.attention}` : ""}`)}">
      <span class="sat-pin-holo"></span>${dot}
    </button>`;
    }).join("");
    const clusterHtml = clusterSpots.map((c) => `<button class="sat-cluster" style="left:${c.x.toFixed(1)}px;top:${c.y.toFixed(1)}px"
    data-sat-cluster="${c.lat.toFixed(5)}|${c.lon.toFixed(5)}|${z}"
    title="${c.count} jobs here \u2014 tap to zoom in" aria-label="${c.count} jobs here, zoom in">
    <span class="sat-cluster-num">${c.count}</span><span class="sat-cluster-label">jobs</span>
  </button>`).join("");
    const roofShapes = pins.filter((p) => Array.isArray(p.roof?.ring) && p.roof.ring.length >= 3).filter((p) => z >= 15 || p.id === activePin).map((p) => {
      const points = p.roof.ring.map((pt) => {
        const xy2 = project(Number(pt.lon), Number(pt.lat), z);
        return `${(xy2.x - left).toFixed(1)},${(xy2.y - top).toFixed(1)}`;
      }).join(" ");
      const mid = p.roof.ring.reduce((n5, pt) => ({ lat: n5.lat + Number(pt.lat) / p.roof.ring.length, lon: n5.lon + Number(pt.lon) / p.roof.ring.length }), { lat: 0, lon: 0 });
      const xy = project(mid.lon, mid.lat, z);
      return { p, points, x: xy.x - left, y: xy.y - top };
    });
    const roofLayer = roofShapes.length ? `<svg class="sat-roofs" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${roofShapes.map((s2) => `<polygon points="${s2.points}" class="sat-roof${activePin === s2.p.id ? " active" : ""}"/>`).join("")}</svg>` : "";
    const activeRoof = roofShapes.find((s2) => activePin === s2.p.id);
    const roofChip = activeRoof && activeRoof.x > 40 && activeRoof.y > 40 && activeRoof.x < W - 40 && activeRoof.y < H - 40 ? `<div class="sat-roof-chip" style="left:${activeRoof.x.toFixed(1)}px;top:${(activeRoof.y - 26).toFixed(1)}px">
        <b>${activeRoof.p.measure ? `${escapeHtml(activeRoof.p.measure.value)} measured ${escapeHtml(activeRoof.p.measure.label)}` : `${Number(activeRoof.p.roof.roofSqFt || 0).toLocaleString("en-CA")} sq ft measured roof`}</b>
        <span>${activeRoof.p.measure ? escapeHtml(activeRoof.p.measure.note) : `${escapeHtml(activeRoof.p.roof.typeLabel || "Building")} \xB7 ${Number(activeRoof.p.roof.pitch || 6)}/12 pitch`}</span>
      </div>` : "";
    const roofTags = roofShapes.filter((s2) => s2.p.id !== activePin).map((s2) => `<div class="sat-roof-tag" style="left:${s2.x.toFixed(1)}px;top:${(s2.y - 18).toFixed(1)}px">
      <b>${s2.p.measure ? escapeHtml(s2.p.measure.value) : `${Number(s2.p.roof.roofSqFt || 0).toLocaleString("en-CA")} sq ft`}</b><span>${s2.p.measure ? escapeHtml(s2.p.measure.label) : `${Number(s2.p.roof.pitch || 6)}/12`}</span>
    </div>`).join("");
    const active = pins.find((p) => p.id === activePin);
    let callout = "";
    if (active) {
      const w = project(active.lon, active.lat, z);
      const cx = clamp2(w.x - left, 140, W - 140);
      const cy = clamp2(w.y - top, 110, H - 90);
      const href = active.openHref || `#/job/${active.id}`;
      const openLabel = active.openLabel || "Open job";
      const street = active.address ? String(active.address).split(" \xB7 ")[0].trim() : "";
      const copyText = street ? [street, active.city, "AB"].filter(Boolean).join(", ") : "";
      callout = `<div class="sat-callout" style="left:${cx.toFixed(1)}px;top:${cy.toFixed(1)}px">
      <button class="sat-callout-x" data-sat-close aria-label="Close">\xD7</button>
      <div class="sat-callout-kicker">${escapeHtml([active.city, active.order ? `stop ${active.order}` : "", active.id].filter(Boolean).join(" \xB7 "))}</div>
      <div class="sat-callout-title">${escapeHtml(active.label)}</div>
      ${active.photo ? `<img class="sat-callout-photo" src="${escapeAttr(active.photo)}" alt="Field photo for ${escapeAttr(active.label)}" loading="lazy" decoding="async">` : ""}
      <div class="sat-callout-sub">${escapeHtml(active.attention || active.sub || "")}</div>
      ${active.trackingNote ? `<div class="sat-callout-check">${escapeHtml(active.trackingNote)}</div>` : ""}
      ${active.next ? `<div class="sat-callout-next"><b>Next:</b> ${escapeHtml(active.next)}</div>` : ""}
      ${active.crew ? `<div class="sat-callout-meta">${escapeHtml(active.crew)}</div>` : ""}
      ${active.checkedInText ? `<div class="sat-callout-check">${escapeHtml(active.checkedInText)}</div>` : ""}
      ${active.locationNote ? `<div class="sat-callout-accuracy ${active.approx ? "warn" : "ok"}">${active.approx ? "<b>Check pin:</b> " : "<b>Address:</b> "}${escapeHtml(active.locationNote)}</div>` : ""}
      ${active.measure ? `<div class="sat-roof-read">
        <div><b>${escapeHtml(active.measure.value)} measured ${escapeHtml(active.measure.label)}</b>
        <span>${escapeHtml(active.measure.note)}</span></div>
        <button class="btn ghost sm" type="button" data-sat-roof-zoom="${escapeAttr(active.id)}">Zoom to building</button>
      </div>` : active.roof ? `<div class="sat-roof-read">
        <div><b>${Number(active.roof.roofSqFt || 0).toLocaleString("en-CA")} sq ft measured roof</b>
        <span>${escapeHtml(active.roof.typeLabel || "Building")} \xB7 ${Number(active.roof.footprintSqFt || 0).toLocaleString("en-CA")} sq ft footprint \xB7 ${Number(active.roof.squares || 0)} squares \xB7 ${Number(active.roof.pitch || 6)}/12 pitch</span></div>
        <button class="btn ghost sm" type="button" data-sat-roof-zoom="${escapeAttr(active.id)}">Zoom to roof</button>
      </div>` : active.woId ? `<div class="sat-roof-read">
        <div><b>No roof measurement yet</b><span>Measure the outline to see this roof's area on the image</span></div>
        <button class="btn ghost sm" type="button" data-action="map-measure-roof" data-id="${escapeAttr(active.id)}">Measure roof</button>
      </div>` : ""}
      <div class="sat-callout-actions">
        <a class="btn primary sm" href="${escapeAttr(href)}">${escapeHtml(openLabel)}</a>
        ${copyText ? `<button class="btn ghost sm" data-sat-copy="${escapeAttr(copyText)}">Copy address</button>` : ""}
        ${active.directions ? `<a class="btn ghost sm" href="${escapeAttr(active.directions)}" target="_blank" rel="noopener">Directions</a>` : ""}
        ${active.canCheckIn ? `<button class="btn ghost sm" data-action="map-checkin" data-id="${escapeAttr(active.id)}">${active.checkedIn ? "Check in again" : "Check in"}</button>` : ""}
        ${active.canPhoto ? `<button class="btn ghost sm" data-action="map-photo-open" data-id="${escapeAttr(active.id)}">Photo pin</button>` : ""}
        ${active.canAdjust ? `<button class="btn ghost sm" data-action="map-place-pin" data-id="${escapeAttr(active.id)}">${active.precise ? "Move pin" : "Place pin"}</button><button class="btn ghost sm" data-action="wo-edit-address" data-id="${escapeAttr(active.id)}">Fix address</button>` : ""}
      </div>
    </div>`;
    }
    let meHtml = "";
    if (userPin && Number.isFinite(userPin.lat) && Number.isFinite(userPin.lon)) {
      const u2 = project(userPin.lon, userPin.lat, z);
      const ux = u2.x - left;
      const uy = u2.y - top;
      if (ux > -40 && uy > -40 && ux < W + 40 && uy < H + 40) {
        meHtml = `<div class="sat-me" style="left:${ux.toFixed(1)}px;top:${uy.toFixed(1)}px" title="Your location"><span class="sat-me-ring"></span><span class="sat-me-dot"></span><b>You</b></div>`;
      }
    }
    const placingHtml = placingPin ? `<div class="sat-place-hint"><b>Tap the exact roof</b> for ${escapeHtml(placingPin)}<span>Pin goes where you tap \xB7 Esc to cancel</span></div>` : "";
    overlay.innerHTML = `<div class="sat-crosshair"></div>${trailLayer}${roofLayer}${roofChip}${roofTags}${clusterHtml}${pinHtml}${meHtml}${callout}${placingHtml}`;
    host.classList.toggle("sat-zoomed", z > 8);
    host.classList.toggle("sat-placing", Boolean(placingPin));
  }
  var escapeHtml = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  var escapeAttr = (v) => escapeHtml(v);
  var zoomBy = (dz) => {
    fitted = true;
    const next = clamp2(view.z + dz, MIN_Z, MAX_Z);
    if (next === view.z) return;
    view.z = next;
    paintSatelliteMap();
  };
  var wireSatelliteMap = () => {
    if (wired) return;
    wired = true;
    document.addEventListener("click", (e) => {
      const roofZoom = e.target.closest("[data-sat-roof-zoom]");
      if (roofZoom) {
        e.preventDefault();
        focusRoof(roofZoom.getAttribute("data-sat-roof-zoom"));
        return;
      }
      const fullBtn = e.target.closest("[data-map-full]");
      if (fullBtn) {
        e.preventDefault();
        const wrap3 = fullBtn.closest(".sat-wrap");
        setSatelliteFull(!wrap3?.classList.contains("sat-fullscreen"));
        return;
      }
      const copyBtn = e.target.closest("[data-sat-copy]");
      if (copyBtn) {
        e.preventDefault();
        const text = copyBtn.getAttribute("data-sat-copy") || "";
        const flash = () => {
          const label = copyBtn.textContent;
          copyBtn.textContent = "Copied";
          setTimeout(() => {
            copyBtn.textContent = label;
          }, 1400);
        };
        const byHand = () => {
          const box = document.createElement("textarea");
          box.value = text;
          box.setAttribute("readonly", "");
          box.style.position = "fixed";
          box.style.opacity = "0";
          document.body.appendChild(box);
          box.select();
          try {
            document.execCommand("copy");
            flash();
          } catch {
            copyBtn.textContent = text;
          }
          box.remove();
        };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(flash).catch(byHand);
        else byHand();
        return;
      }
      const hostForPlace = e.target.closest("[data-sat-map]");
      if (placingPin && hostForPlace && !e.target.closest(".sat-callout") && !e.target.closest(".sat-place-hint")) {
        e.preventDefault();
        const r = hostForPlace.getBoundingClientRect();
        const z2 = clamp2(Math.round(view.z), MIN_Z, MAX_Z);
        const c = project(view.lon, view.lat, z2);
        const pt = unproject(c.x + (e.clientX - r.left - r.width / 2), c.y + (e.clientY - r.top - r.height / 2), z2);
        const id = placingPin;
        placingPin = null;
        document.dispatchEvent(new CustomEvent("sat-map-place", { detail: { id, lat: pt.lat, lon: pt.lon } }));
        return;
      }
      const cluster = e.target.closest("[data-sat-cluster]");
      if (cluster) {
        e.preventDefault();
        const [lat, lon, z2] = String(cluster.getAttribute("data-sat-cluster") || "").split("|").map(Number);
        if (Number.isFinite(lat) && Number.isFinite(lon)) {
          view = { lat, lon, z: clamp2((Number(z2) || 8) + 2, MIN_Z, MAX_Z) };
          fitted = true;
          activePin = null;
          paintSatelliteMap();
        }
        return;
      }
      const pin = e.target.closest("[data-sat-pin]");
      if (pin) {
        e.preventDefault();
        const id = pin.getAttribute("data-sat-pin");
        const p = pins.find((x) => x.id === id);
        activePin = activePin === id ? null : id;
        if (p && view.z < 18) {
          view = { lat: p.lat, lon: p.lon, z: 18 };
        }
        paintSatelliteMap();
        if (activePin && p) document.dispatchEvent(new CustomEvent("sat-pin-select", { detail: { id } }));
        return;
      }
      if (e.target.closest("[data-sat-close]")) {
        activePin = null;
        paintSatelliteMap();
        return;
      }
      const z = e.target.closest("[data-map-zoom]");
      if (z) {
        zoomBy(Number(z.getAttribute("data-map-zoom")) || 0);
        return;
      }
      if (e.target.closest("[data-map-home]")) {
        activePin = null;
        fitted = false;
        paintSatelliteMap();
        return;
      }
      const city = e.target.closest("[data-map-city]");
      if (city) {
        const name = city.getAttribute("data-map-city");
        if (name === "__home") {
          activePin = null;
          fitted = false;
        } else {
          activePin = null;
          focusPlace(name);
        }
        paintSatelliteMap();
      }
    });
    document.addEventListener("dblclick", (e) => {
      if (placingPin) return;
      const host = e.target.closest("[data-sat-map]");
      if (!host || e.target.closest("[data-sat-pin]") || e.target.closest(".sat-callout")) return;
      const r = host.getBoundingClientRect();
      const z0 = clamp2(Math.round(view.z), MIN_Z, MAX_Z);
      const z1 = clamp2(z0 + 1, MIN_Z, MAX_Z);
      if (z1 === z0) return;
      const c0 = project(view.lon, view.lat, z0);
      const ox = e.clientX - r.left - r.width / 2;
      const oy = e.clientY - r.top - r.height / 2;
      const scale = 2 ** (z1 - z0);
      const pt = unproject((c0.x + ox) * scale - ox, (c0.y + oy) * scale - oy, z1);
      view = { lat: pt.lat, lon: pt.lon, z: z1 };
      paintSatelliteMap();
    });
    const endDrag = () => {
      if (drag) {
        drag = null;
        document.body.classList.remove("sat-dragging");
      }
    };
    document.addEventListener("pointerdown", (e) => {
      if (placingPin) return;
      const host = e.target.closest("[data-sat-map]");
      if (!host || e.target.closest("button") || e.target.closest(".sat-callout")) return;
      drag = { x: e.clientX, y: e.clientY, lat: view.lat, lon: view.lon, z: view.z };
      document.body.classList.add("sat-dragging");
    });
    document.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const z = Math.round(drag.z);
      const c = project(drag.lon, drag.lat, z);
      const moved = unproject(c.x - (e.clientX - drag.x), c.y - (e.clientY - drag.y), z);
      view = { lon: clamp2(moved.lon, -170, 170), lat: clamp2(moved.lat, -80, 80), z };
      paintSatelliteMap();
    });
    document.addEventListener("pointerup", endDrag);
    document.addEventListener("pointercancel", endDrag);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && placingPin) {
        placingPin = null;
        paintSatelliteMap();
        return;
      }
      if (e.key === "Escape" && document.querySelector(".sat-wrap.sat-fullscreen")) setSatelliteFull(false);
    });
    window.addEventListener("resize", () => paintSatelliteMap());
  };

