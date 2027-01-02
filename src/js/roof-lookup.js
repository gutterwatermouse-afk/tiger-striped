  // files/js/roof-lookup.js
  var NOMINATIM = "https://nominatim.openstreetmap.org/search";
  var OVERPASS_HOSTS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
    "https://overpass.osm.ch/api/interpreter"
  ];
  /* The address search can hand back the outline of the building it matched. That
     outline is the one measurement needs, and it arrives with the address itself,
     so a busy building server can no longer stop a roof being measured. */
  var ringFromGeoJson = (geometry) => {
    const ring = geometry && geometry.type === "Polygon" && Array.isArray(geometry.coordinates) ? geometry.coordinates[0] : null;
    if (!Array.isArray(ring) || ring.length < 4) return [];
    const points = ring.map((pair) => ({ lat: Number(pair[1]), lon: Number(pair[0]) })).filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon));
    return points.length >= 4 ? points : [];
  };
  var lastIssue = "";
  var IMAGERY2 = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export";
  var M2_TO_FT2 = 10.7639104167;
  var cache = /* @__PURE__ */ new Map();
  var round1 = (value) => Math.round((Number(value) || 0) * 10) / 10;
  /* One address search, returning every candidate the map has for that line. */
  var nominatimHits = async (query) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6500);
    try {
      const url = `${NOMINATIM}?format=jsonv2&limit=5&countrycodes=ca&addressdetails=1&polygon_geojson=1&q=${encodeURIComponent(query)}`;
      const res = await fetch(url, { headers: { Accept: "application/json" }, signal: ctrl.signal });
      if (!res.ok) return [];
      const rows = await res.json();
      return (Array.isArray(rows) ? rows : []).map((hit) => ({
        lat: Number(hit.lat),
        lon: Number(hit.lon),
        label: String(hit.display_name || query),
        houseNumber: String(hit.address?.house_number || "").trim(),
        road: String(hit.address?.road || "").trim(),
        osmWayId: hit.osm_type === "way" ? String(hit.osm_id || "") : "",
        ring: ringFromGeoJson(hit.geojson || hit.geometry),
        source: "OpenStreetMap address search"
      })).filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon));
    } catch {
      return [];
    } finally {
      clearTimeout(timer);
    }
  };
  /* The City of Calgary publishes every named parcel address as a polygon. It is the
     local authority for Calgary doors, so a Calgary address lands on its own lot even
     when the province-wide geocoder only knows the street. */
  var calgaryParcelHit = async (address = "") => {
    const raw = String(address || "").toUpperCase().replace(/\s+/g, " ").trim();
    if (!raw) return null;
    const line = raw
      .replace(/,\s*(CALGARY|AB|ALBERTA|CANADA).*$/i, "")
      .replace(/\bT\d[A-Z]\s?\d[A-Z]\d\b/g, "")
      .replace(/\s{2,}/g, " ")
      .trim();
    if (!/^\d+[A-Z]?\s+/.test(line)) return null;
    const where = `UPPER(ADDRESS)='${line.replace(/'/g, "''")}'`;
    const params = new URLSearchParams({
      where,
      outFields: "ADDRESS,CPID",
      returnGeometry: "true",
      outSR: "4326",
      resultRecordCount: "3",
      f: "geojson"
    });
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6000);
    try {
      const res = await fetch(`https://services1.arcgis.com/AVP60cs0Q9PEA8rH/arcgis/rest/services/MyProperty_Parcel_Address/FeatureServer/0/query?${params.toString()}`, { signal: ctrl.signal, headers: { Accept: "application/json" } });
      if (!res.ok) return null;
      const body = await res.json();
      const features = Array.isArray(body?.features) ? body.features : [];
      for (const feature of features) {
        const g = feature?.geometry || {};
        const rings = g.type === "Polygon" ? [g.coordinates?.[0]] : g.type === "MultiPolygon" ? (g.coordinates || []).map((c) => c?.[0]) : [];
        let best = null;
        rings.forEach((ring) => {
          if (!Array.isArray(ring) || ring.length < 4) return;
          let sx = 0, sy = 0, n = 0;
          ring.forEach((pair) => {
            const lon = Number(pair?.[0]), lat = Number(pair?.[1]);
            if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
            sx += lon; sy += lat; n += 1;
          });
          if (n && (!best || n > best.n)) best = { lon: sx / n, lat: sy / n, n };
        });
        if (!best) continue;
        const addr = String(feature?.properties?.ADDRESS || line).replace(/\s+/g, " ").trim();
        return {
          lat: best.lat,
          lon: best.lon,
          label: `${addr}, Calgary, Alberta, Canada`,
          houseNumber: houseNumberFrom(addr) || "",
          road: addr.replace(/^\s*\d+[A-Za-z]?\s+/, ""),
          cpid: String(feature?.properties?.CPID || ""),
          ring: [],
          source: "City of Calgary address parcels"
        };
      }
      return null;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  };
  /* SE and SW are different streets on an Alberta grid, and often only one of them has the
     houses drawn on it, so the other is tried before giving up on the address. */
  var quadrantVariants = (address = "") => {
    const hit = String(address).match(/\b(SE|SW|NE|NW)\b/i);
    if (!hit) return [];
    const cur = hit[1].toUpperCase();
    const swap = { SE: "SW", SW: "SE", NE: "NW", NW: "NE" }[cur];
    return [
      address.replace(new RegExp("\\b" + cur + "\\b", "i"), swap),
      address.replace(new RegExp("\\s*\\b" + cur + "\\b", "i"), "")
    ];
  };
  var geocodeAddress2 = async ({ address = "", city = "", postal = "" } = {}) => {
    const clean8 = String(address || "").trim();
    if (!clean8) return null;
    const key = `geo|${clean8}|${city}|${postal}`.toLowerCase();
    if (cache.has(key)) return cache.get(key);
    const postalClean = /^[A-Za-z]\d[A-Za-z] ?\d[A-Za-z]\d$/.test(String(postal || "").trim()) ? String(postal).trim() : "";
    const q = [clean8, city, postalClean, "Alberta", "Canada"].filter(Boolean).join(", ");
    const tryParcel = /calgary/i.test(city) || (!city && /\b(NE|NW|SE|SW)\b/i.test(clean8));
    /* The three address sources run side by side so an address lookup waits for the
       fastest answer, not the slowest public server. */
    const [nom, local, parcelRaw] = await Promise.all([
      nominatimHits(q).catch(() => []),
      geocodeAddress(clean8, city, postalClean).catch(() => null),
      tryParcel ? calgaryParcelHit(clean8).catch(() => null) : Promise.resolve(null)
    ]);
    const nomHasHouse = nom.some((p) => String(p.houseNumber || "").trim());
    let out = nom.find((p) => String(p.houseNumber || "").trim()) || nom[0] || null;
    /* The address search often comes back with the street rather than the house. The
       provincial address search knows the exact door, so it is asked as well and wins
       whenever it lands on a house number. */
    const seconds = [];
    const parcel = parcelRaw && (!local || local.precision !== "exact") ? parcelRaw : null;
    if (parcel) {
      const parcelPlace = {
        lat: Number(parcel.lat),
        lon: Number(parcel.lon),
        label: parcel.label,
        houseNumber: parcel.houseNumber || houseNumberFrom(clean8),
        road: parcel.road || "",
        cpid: parcel.cpid || "",
        ring: [],
        source: parcel.source
      };
      const better = !out || !String(out.houseNumber || "").trim();
      if (better) {
        if (out) seconds.push(out);
        out = parcelPlace;
      } else {
        seconds.push(parcelPlace);
      }
    }
    if (local && Number.isFinite(Number(local.lat)) && Number.isFinite(Number(local.lon))) {
      const localNumber = String(local.number || "").trim();
      const wantNumber = houseNumberFrom(clean8);
      const localPlace = {
        lat: Number(local.lat),
        lon: Number(local.lon),
        label: String(local.label || q),
        houseNumber: localNumber || wantNumber,
        road: String(local.street || ""),
        ring: [],
        source: local.source === "arcgis" ? "Address search (ArcGIS)" : "Property address search"
      };
      const better = !out || (!String(out.houseNumber || "").trim() && (localNumber || local.precision === "exact"));
      if (better) {
        if (out) seconds.push(out);
        out = localPlace;
      } else {
        seconds.push(localPlace);
      }
    }
    if (!out) {
      if (!seconds.length) return null;
      out = seconds.shift();
    }
    /* Two address services can put the same street in different quadrants, and one of those
       points can land on empty ground. The other answer is kept so the building search can
       try it when the first has no houses at all. */
    /* If the point landed on a street with no houses on it, the other quadrant and the
       street without a quadrant are searched for the same house number. */
    const wantNo = houseNumberFrom(clean8);
    if (wantNo && !nomHasHouse) {
      const queries = quadrantVariants(clean8).map((v) => [v, city, postalClean, "Alberta", "Canada"].filter(Boolean).join(", "));
      const lists = await Promise.all(queries.map((vq) => nominatimHits(vq)));
      lists.flat().forEach((h) => {
        if (String(h.houseNumber || "").trim() === wantNo) seconds.push(h);
      });
    }
    /* And once more from the map's own house-number points, which often know a door the
       address services only know as a street. */
    if (wantNo) {
      const streetLine = clean8.replace(/^\s*\d+[A-Za-z]?(?:-\d+)?\s*/, "");
      const door = await overpassAddressHit(wantNo, streetLine, city).catch(() => null);
      if (door) seconds.push({ lat: door.lat, lon: door.lon, label: `${wantNo} ${streetLine}`, houseNumber: wantNo, road: streetLine, ring: [], source: "OpenStreetMap house-number points" });
    }
    if (parcelRaw && parcelRaw.cpid && !out.cpid) out.cpid = String(parcelRaw.cpid);
    out.alternates = seconds.filter((p) => p && distanceM(out, p) > 30).slice(0, 3);
    cache.set(key, out);
    return out;
  };
  var ringPerimeterFt = (ring = []) => {
    if (!Array.isArray(ring) || ring.length < 3) return 0;
    const lat0 = ring.reduce((n4, p) => n4 + (Number(p.lat) || 0), 0) / ring.length;
    const cos = Math.cos(lat0 * Math.PI / 180);
    let sum8 = 0;
    for (let i = 0; i < ring.length; i += 1) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      const dx = ((Number(b.lon) || 0) - (Number(a.lon) || 0)) * 111320 * cos;
      const dy = ((Number(b.lat) || 0) - (Number(a.lat) || 0)) * 110540;
      sum8 += Math.hypot(dx, dy);
    }
    return round2(sum8 * 3.280839895);
  };
  var ringAreaSqFt = (ring = []) => {
    if (!Array.isArray(ring) || ring.length < 3) return 0;
    const lat0 = ring.reduce((n4, p) => n4 + (Number(p.lat) || 0), 0) / ring.length;
    const cos = Math.cos(lat0 * Math.PI / 180);
    const pts = ring.map((p) => ({
      x: (Number(p.lon) || 0) * 111320 * cos,
      y: (Number(p.lat) || 0) * 110540
    }));
    let sum8 = 0;
    for (let i = 0; i < pts.length; i += 1) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      sum8 += a.x * b.y - b.x * a.y;
    }
    return round2(Math.abs(sum8) / 2 * M2_TO_FT2);
  };
  var boundsOf = (ring = []) => {
    const lats = ring.map((p) => Number(p.lat) || 0);
    const lons = ring.map((p) => Number(p.lon) || 0);
    return {
      lat0: Math.min(...lats),
      lat1: Math.max(...lats),
      lon0: Math.min(...lons),
      lon1: Math.max(...lons)
    };
  };
  var ringDimsFt = (ring = []) => {
    const b = boundsOf(ring);
    if (!ring.length) return { lengthFt: 0, widthFt: 0 };
    const latMid = (b.lat0 + b.lat1) / 2;
    const widthM = Math.abs(b.lon1 - b.lon0) * 111320 * Math.cos(latMid * Math.PI / 180);
    const depthM = Math.abs(b.lat1 - b.lat0) * 110540;
    const sides = [widthM * 3.28084, depthM * 3.28084].sort((x, y) => y - x);
    return { lengthFt: round1(sides[0]), widthFt: round1(sides[1]) };
  };
  var pointInRing = (lat, lon, ring = []) => {
    let inside2 = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
      const xi = Number(ring[i].lon), yi = Number(ring[i].lat);
      const xj = Number(ring[j].lon), yj = Number(ring[j].lat);
      if (yi > lat !== yj > lat && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) inside2 = !inside2;
    }
    return inside2;
  };
  var centroid = (ring = []) => ({
    lat: ring.reduce((n4, p) => n4 + Number(p.lat), 0) / Math.max(1, ring.length),
    lon: ring.reduce((n4, p) => n4 + Number(p.lon), 0) / Math.max(1, ring.length)
  });
  var distanceM = (a, b) => {
    const dLat = (a.lat - b.lat) * 111320;
    const dLon = (a.lon - b.lon) * 111320 * Math.cos(a.lat * Math.PI / 180);
    return Math.round(Math.hypot(dLat, dLon));
  };
  var buildingsFromOsmApi = async (lat, lon) => {
    const dLat = 14e-4;
    const dLon = dLat / Math.max(0.2, Math.cos(lat * Math.PI / 180));
    const bbox = [lon - dLon, lat - dLat, lon + dLon, lat + dLat].map((n4) => n4.toFixed(6)).join(",");
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20e3);
    try {
      const res = await fetch(`https://api.openstreetmap.org/api/0.6/map?bbox=${bbox}`, { signal: ctrl.signal });
      if (!res.ok || typeof res.text !== "function") return [];
      const xml = await res.text();
      const nodes = /* @__PURE__ */ new Map();
      const nodeRe = /<node\b[^>]*\bid="([^"]+)"[^>]*\blat="([^"]+)"[^>]*\blon="([^"]+)"/g;
      let m = nodeRe.exec(xml);
      while (m) {
        nodes.set(m[1], { lat: Number(m[2]), lon: Number(m[3]) });
        m = nodeRe.exec(xml);
      }
      const out = [];
      const wayRe = /<way\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/way>/g;
      let w = wayRe.exec(xml);
      while (w) {
        const id = w[1];
        const body = w[2];
        const tags = {};
        const tagRe = /<tag\b[^>]*\bk="([^"]+)"[^>]*\bv="([^"]*)"/g;
        let t = tagRe.exec(body);
        while (t) {
          tags[t[1]] = t[2];
          t = tagRe.exec(body);
        }
        if (tags.building) {
          const refs = [...body.matchAll(/<nd\b[^>]*\bref="([^"]+)"/g)].map((r) => r[1]);
          const ring = refs.map((r) => nodes.get(r)).filter(Boolean);
          const closed = refs.length >= 3 && refs[0] === refs[refs.length - 1];
          if (closed && ring.length >= 3) out.push({ type: "way", id, tags, geometry: ring });
        }
        w = wayRe.exec(xml);
      }
      return out;
    } catch {
      return [];
    } finally {
      clearTimeout(timer);
    }
  };
  var KIND = {
    house: /^(house|detached|semidetached_house|semi-detached|residential|terrace|bungalow|dwelling|apartments|cabin)$/,
    garage: /^(garage|garages|garage_boxes|carport|shed|hut|parking|garage_shed)$/
  };
  var buildingKind = (tags = {}) => {
    const value = String(tags.building || tags["building:type"] || "").toLowerCase();
    if (KIND.house.test(value)) return "house";
    if (KIND.garage.test(value)) return "garage";
    if (/church|school|commercial|retail|industrial|warehouse/.test(value)) return "other";
    return "building";
  };
  var buildingLabel = (tags = {}) => {
    const kind = buildingKind(tags);
    const name = String(tags.name || "").trim();
    if (kind === "house") return name || "House";
    if (kind === "garage") return String(tags.building || "") === "shed" ? "Shed" : "Detached garage";
    if (kind === "other") return name || "Non-residential building";
    return name || "Building";
  };
  var addressOf = (tags = {}) => {
    const number2 = String(tags["addr:housenumber"] || "").trim();
    const street = String(tags["addr:street"] || "").trim();
    return [number2, street].filter(Boolean).join(" ");
  };
  var imageFor = (ring = []) => {
    if (!ring.length) return "";
    const b = boundsOf(ring);
    const padLat = Math.max(6e-5, (b.lat1 - b.lat0) * 0.45);
    const padLon = Math.max(9e-5, (b.lon1 - b.lon0) * 0.45);
    const bbox = [b.lon0 - padLon, b.lat0 - padLat, b.lon1 + padLon, b.lat1 + padLat].map((n4) => n4.toFixed(6)).join(",");
    return `${IMAGERY2}?bbox=${bbox}&bboxSR=4326&imageSR=4326&size=360,220&format=png&f=image`;
  };
  /* The confirmation map: the building the address matched, big enough to check that it
     is the right house. Zooming asks the imagery service for a tighter box and redraws
     the outline on exactly those pixels, so the outline never drifts off the roof. */
  /* The map is drawn at 1080 x 608 so it stays sharp on a phone or a laptop screen
     at twice the pixel density. ROOF_MAP_K scales the fixed stroke and handle sizes
     that were written for the old 720 x 405 map. */
  var ROOF_MAP_W = 1080;
  var ROOF_MAP_H = 608;
  var IMAGERY_TILE = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile";
  var roofMapState = {};
  /* Eight stops from a wide look at the block down to the ridge line, so a hip or a valley
     can be read instead of only two settings. */
  var ROOF_MAP_FILLS = [0.22, 0.3, 0.42, 0.58, 0.8, 1.1, 1.5, 2.1, 2.9];
  var ROOF_MAP_DEFAULT_ZOOM = 5;
  var roofMapRot = {};
  /* Turning the picture leaves empty wedges at the corners, so it is scaled just enough to
     cover them; the outline is turned by the same amount, so they stay lined up. */
  var rotScale = (deg) => 1 + 0.42 * Math.abs(Math.sin((Number(deg) || 0) * Math.PI / 90));
  /* A tap on a turned picture comes back to map pixels through the same turn. */
  var mapPointFromFraction = (state, fx, fy) => {
    const cx = ROOF_MAP_W / 2;
    const cy = ROOF_MAP_H / 2;
    const k = rotScale(state.rot || 0);
    const rad = -((Number(state.rot) || 0) * Math.PI / 180);
    const dx = (fx * ROOF_MAP_W - cx) / k;
    const dy = (fy * ROOF_MAP_H - cy) / k;
    return {
      x: cx + dx * Math.cos(rad) - dy * Math.sin(rad),
      y: cy + dx * Math.sin(rad) + dy * Math.cos(rad)
    };
  };
  var roofMapZoomOf = (zoom) => Math.max(1, Math.min(ROOF_MAP_FILLS.length, Math.round(Number(zoom) || ROOF_MAP_DEFAULT_ZOOM)));
  var mercX = (lon, z) => (Number(lon) + 180) / 360 * 256 * Math.pow(2, z);
  var mercY = (lat, z) => {
    const s = Math.sin(Number(lat) * Math.PI / 180);
    return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256 * Math.pow(2, z);
  };
  var unmercX = (px, z) => Number(px) / (256 * Math.pow(2, z)) * 360 - 180;
  var unmercY = (py, z) => {
    const n4 = Math.PI - 2 * Math.PI * Number(py) / (256 * Math.pow(2, z));
    return 180 / Math.PI * Math.atan(0.5 * (Math.exp(n4) - Math.exp(-n4)));
  };
  /* The imagery service's export endpoint is unreliable, so the map is built from the same
     satellite tiles the job map uses: pick the tile zoom that fills the frame with the roof,
     lay the tiles under it, then draw the outline in those same pixels. */
  var roofMapView = (ring = [], zoom = 2) => {
    const b = boundsOf(ring);
    const fill = ROOF_MAP_FILLS[roofMapZoomOf(zoom) - 1];
    const targetW = ROOF_MAP_W * fill;
    const targetH = ROOF_MAP_H * fill;
    const spanLon = Math.max(1e-7, b.lon1 - b.lon0);
    const spanMerc = Math.max(1e-6, mercY(b.lat0, 0) - mercY(b.lat1, 0));
    /* Fractional zoom lets the roof fill the frame at any size; tiles are then drawn at
       the nearest whole zoom, upscaled a little when the roof is very small. The frame is
       fitted on both sides so a house wider than it is deep still sits fully inside. */
    const zFit = Math.min(Math.log2(targetW * 360 / (spanLon * 256)), Math.log2(targetH / spanMerc));
    const zEff = Math.max(14, Math.min(21.8, zFit));
    const z = Math.min(21, Math.floor(zEff));
    const scale = Math.pow(2, zEff - z);
    const left = mercX((b.lon0 + b.lon1) / 2, zEff) - ROOF_MAP_W / 2;
    const top = mercY((b.lat0 + b.lat1) / 2, zEff) - ROOF_MAP_H / 2;
    return { z, zEff, scale, left, top };
  };
  var roofMapTiles = (view = {}) => {
    const count = Math.pow(2, view.z);
    const size = 256 * view.scale;
    const tx0 = Math.floor(view.left / size);
    const ty0 = Math.floor(view.top / size);
    const tx1 = Math.floor((view.left + ROOF_MAP_W) / size);
    const ty1 = Math.floor((view.top + ROOF_MAP_H) / size);
    const out = [];
    for (let ty = ty0; ty <= ty1; ty += 1) {
      if (ty < 0 || ty >= count) continue;
      for (let tx = tx0; tx <= tx1; tx += 1) {
        const x = ((tx % count) + count) % count;
        const leftPct = (tx * size - view.left) / ROOF_MAP_W * 100;
        const topPct = (ty * size - view.top) / ROOF_MAP_H * 100;
        out.push(`<img src="${IMAGERY_TILE}/${view.z}/${ty}/${x}" alt="" decoding="async" style="left:${leftPct.toFixed(3)}%;top:${topPct.toFixed(3)}%;width:${(size / ROOF_MAP_W * 100).toFixed(3)}%" loading="lazy">`);
      }
    }
    return out.join("");
  };
  var roofMapOverlay = (ring = [], view = {}, badge = "", extra = [], handles = true) => {
    const px = (p) => [mercX(p.lon, view.zEff) - view.left, mercY(p.lat, view.zEff) - view.top];
    const extraRings = (extra || []).filter((x) => Array.isArray(x.ring) && x.ring.length >= 3);
    const extraSvg = extraRings.map((x) => {
      const pts = x.ring.map((p) => px(p).map((n4) => n4.toFixed(1)).join(",")).join(" ");
      const mid = x.ring.reduce((acc, p) => {
        const q = px(p);
        return { x: acc.x + q[0] / x.ring.length, y: acc.y + q[1] / x.ring.length };
      }, { x: 0, y: 0 });
      return `<polygon data-ring-extra="${extraRings.indexOf(x)}" points="${pts}" fill="rgba(226,149,63,.1)" stroke="#e2953f" stroke-width="3.6" stroke-dasharray="10.5 6" stroke-linejoin="round"/>\n        <text x="${mid.x.toFixed(1)}" y="${(mid.y + 6).toFixed(1)}" fill="#ffd7b0" font-family="Inter,system-ui,sans-serif" font-size="19.5" font-weight="700" text-anchor="middle">${esc(x.label || "")}</text>`;
    }).join("");
    const pts = ring.map((p) => px(p).map((n4) => n4.toFixed(1)).join(",")).join(" ");
    const add = ring.reduce((acc, p) => {
      const q = px(p);
      return { x: acc.x + q[0], y: acc.y + q[1] };
    }, { x: 0, y: 0 });
    const cx = Math.max(81, Math.min(ROOF_MAP_W - 81, add.x / Math.max(1, ring.length)));
    const cy = Math.max(60, Math.min(ROOF_MAP_H - 60, add.y / Math.max(1, ring.length)));
    const label = String(badge || "").trim();
    const chipW = Math.max(84, label.length * 19.5 + 36);
    return `<polygon data-ring-main="1" points="${pts}" fill="rgba(226,149,63,.16)" stroke="#e2953f" stroke-width="4.5" stroke-linejoin="round"/>
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="6.8" fill="#e2953f" stroke="#ffffff" stroke-width="3"/>${label ? `
      <g>
        <rect x="${(cx - chipW / 2).toFixed(1)}" y="${(cy - 51).toFixed(1)}" width="${chipW.toFixed(0)}" height="36" rx="10.5" fill="rgba(12,16,12,.86)" stroke="#e2953f" stroke-width="1.8"/>
        <text x="${cx.toFixed(1)}" y="${(cy - 25.5).toFixed(1)}" fill="#ffffff" font-family="Inter,system-ui,sans-serif" font-size="24" font-weight="700" text-anchor="middle">${esc(label)}</text>
      </g>` : ""}${extraSvg}${handles ? `<g class="rp-handles">${ring.map((p, i) => {
      const q = px(p);
      return `<circle class="rp-handle" data-ring-point="${i}" cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="13.5"/>`;
    }).join("")}</g>` : ""}${handles ? extraRings.map((x, gi) => `<g class="rp-handles garage">${x.ring.map((p, i) => {
      const q = px(p);
      return `<circle class="rp-handle garage" data-ring-extra="${gi}" data-ring-point="${i}" cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="12"/>`;
    }).join("")}</g>`).join("") : ""}`;
  };
  var applyRoofMapZoom = (scope, zoom) => {
    const state = roofMapState[scope];
    const wrap = typeof document === "undefined" ? null : document.querySelector(`[data-roof-map="${scope}"]`);
    if (!state || !wrap || !Array.isArray(state.ring) || state.ring.length < 3) return;
    state.zoom = roofMapZoomOf(zoom);
    const view = roofMapView(state.fitRing || state.ring, state.zoom);
    state.view = view;
    const layer = wrap.querySelector(".roof-map-tiles");
    if (layer) layer.innerHTML = roofMapTiles(view);
    const svg = wrap.querySelector("svg");
    if (svg) svg.innerHTML = roofMapOverlay(state.ring, view, state.badge, state.extra);
  };
  /* Clicking a roof in the picture measures that house: the click is turned back into a
     coordinate and matched to the nearest building already found on this block. */
  var roofMapClicked = (event, mapEl) => {
    if (event.target.closest(".roof-map-tools") || event.target.closest(".roof-map-tag")) return;
    const scope = mapEl.getAttribute("data-roof-map");
    const state = roofMapState[scope];
    if (!state || !state.view || !Array.isArray(state.options) || !state.options.length) return;
    const frame = mapEl.querySelector(".roof-map");
    if (!frame) return;
    const rect = frame.getBoundingClientRect();
    const fx = (event.clientX - rect.left) / Math.max(1, rect.width);
    const fy = (event.clientY - rect.top) / Math.max(1, rect.height);
    if (fx < 0 || fy < 0 || fx > 1 || fy > 1) return;
    const tapped = mapPointFromFraction(state, fx, fy);
    const lat = unmercY(state.view.top + tapped.y, state.view.zEff);
    const lon = unmercX(state.view.left + tapped.x, state.view.zEff);
    /* The map is re-wired on every repaint, so a single tap can arrive twice; only the
       first of a pair counts. */
    if (state.lastClickAt && Date.now() - state.lastClickAt < 500) return;
    /* A corner that was just dragged must not be read as a tap on another roof. */
    if (state.lastDragAt && Date.now() - state.lastDragAt < 700) return;
    state.lastClickAt = Date.now();
    const options2 = state.options.filter((o) => Array.isArray(o.ring) && o.ring.length >= 3);
    /* When the address has no mapped building, the outline is a guess: a click drops it on
       the roof the estimator actually tapped. */
    const current = options2.find((o) => String(o.id) === String(state.optionId));
    if (current?.estimated) {
      document.dispatchEvent(new CustomEvent("roof-estimate-place", { detail: { scope, lat, lon } }));
      return;
    }
    const inside2 = options2.find((o) => pointInRing(lat, lon, o.ring));
    const nearest = options2.map((o) => ({ o, d: edgeDistanceM(lat, lon, o.ring) })).sort((a, b) => a.d - b.d)[0];
    const pick = inside2 || (nearest && nearest.d <= 14 ? nearest.o : null);
    if (!pick) {
      toast("No building there", "Click straight on a roof in the picture, or use the building buttons under it.", "info");
      return;
    }
    if (String(pick.id) === String(state.optionId)) return;
    const btn = document.querySelector(`[data-sat-pick="${String(pick.id).replace(/"/g, "")}"][data-sat-scope="${scope}"]`);
    if (btn) {
      btn.click();
      return;
    }
    toast("That building is not on the list", "Measure it from its own address instead.", "warn");
  };
  var findGarageFor = async (scope) => {
    const state = roofMapState[scope];
    if (!state || !state.place) return;
    const progress2 = toastProgress("Measuring the detached garage", "Looking for the garage on this property\u2026");
    try {
      const garage = await garageAt(state.place, { pitch: state.pitch || 6, wallHeightFt: state.wallHeightFt || 18, exclude: [state.optionId] });
      if (!garage) {
        toast("No detached garage found", "Nothing is mapped as a separate garage within 70 m of this house. If it is there, measure it by hand.", "warn");
        return;
      }
      document.dispatchEvent(new CustomEvent("roof-garage-found", { detail: { scope, garage } }));
    } finally {
      progress2.done();
    }
  };
  var roofMapWired = false;
  /* The picture can fill the window, which is the only way to read a hip or a valley on a
     phone. The map is rebuilt at one and a half times the pixels so it stays sharp instead
     of stretched. */
  var roofMapBig = false;
  var toggleRoofMapFull = (scope = "wo") => {
    const wrap = document.querySelector(`[data-roof-map="${scope}"]`);
    const state = roofMapState[scope];
    if (!wrap || !state) return;
    roofMapBig = !roofMapBig;
    ROOF_MAP_W = roofMapBig ? 2160 : 1080;
    ROOF_MAP_H = roofMapBig ? 1215 : 608;
    const option = (state.options || []).find((o) => String(o.id) === String(state.optionId)) || (state.options || [])[0] || { ring: state.ring, id: state.optionId };
    const lookup = {
      options: state.options,
      chosenId: state.optionId,
      place: state.place,
      pitch: state.pitch,
      garage: Array.isArray(state.extra) && state.extra[0] ? { ring: state.extra[0].ring } : null
    };
    const holder = document.createElement("div");
    holder.innerHTML = roofMapHtml(option, lookup, scope);
    const fresh = holder.firstElementChild;
    if (!fresh) return;
    wrap.replaceWith(fresh);
    document.body.classList.toggle("roof-map-fullon", roofMapBig);
  };
  var wireRoofMap = () => {
    if (roofMapWired || typeof document === "undefined") return;
    roofMapWired = true;
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || !roofMapBig) return;
      const scope = document.querySelector("[data-roof-map]")?.getAttribute("data-roof-map") || "wo";
      toggleRoofMapFull(scope);
    });
    /* Dragging a corner of the outline redraws it live, shows the area as it changes and
       hands the new shape back to the page when the finger lifts. */
    document.addEventListener("pointerdown", (event) => {
      const handle = event.target && event.target.closest ? event.target.closest("[data-ring-point]") : null;
      if (!handle) return;
      const wrap = handle.closest("[data-roof-map]");
      if (!wrap) return;
      const scope = wrap.getAttribute("data-roof-map");
      const state = roofMapState[scope];
      if (!state || !state.view || !Array.isArray(state.ring)) return;
      const extraIdx = handle.getAttribute("data-ring-extra");
      const onGarage = extraIdx != null && Array.isArray(state.extra) && state.extra[Number(extraIdx)];
      const live = onGarage ? state.extra[Number(extraIdx)].ring : state.ring;
      const index = Number(handle.getAttribute("data-ring-point"));
      if (!Array.isArray(live) || !Number.isInteger(index) || index < 0 || index >= live.length) return;
      const map = wrap.querySelector(".roof-map");
      if (!map) return;
      event.preventDefault();
      const rect = map.getBoundingClientRect();
      const svg = wrap.querySelector("svg");
      let chip = wrap.querySelector(".roof-map-live");
      if (!chip) {
        chip = document.createElement("div");
        chip.className = "roof-map-live";
        map.appendChild(chip);
      }
      /* Only the outline and the point being dragged are touched while the finger moves, and
         the area is worked out at most a dozen times a second: the shape follows the pointer
         instead of waiting for the whole overlay to be rebuilt. */
      const pxPt = (p) => [mercX(p.lon, state.view.zEff) - state.view.left, mercY(p.lat, state.view.zEff) - state.view.top];
      const poly = svg ? svg.querySelector(onGarage ? `polygon[data-ring-extra="${extraIdx}"]` : "polygon[data-ring-main]") : null;
      const dot = svg ? svg.querySelector(`[data-ring-point="${index}"]${onGarage ? `[data-ring-extra="${extraIdx}"]` : ":not([data-ring-extra])"}`) : null;
      /* The points are magnetic to the other building outlines on the block, so an edge can
         be pulled onto the neighbour's line instead of being eyeballed. */
      const otherSegs = () => {
        const segs = [];
        (state.options || []).forEach((o) => {
          if (!Array.isArray(o.ring) || o.ring.length < 3) return;
          if (String(o.id) === String(state.optionId) && !onGarage) return;
          o.ring.forEach((a, i) => {
            const b = o.ring[(i + 1) % o.ring.length];
            segs.push([pxPt(a), pxPt(b)]);
          });
        });
        /* The garage is a magnet too, so a house corner can be lined up with it. */
        if (!onGarage) (state.extra || []).forEach((x) => {
          const ring = x.ring || [];
          ring.forEach((a, i) => segs.push([pxPt(a), pxPt(ring[(i + 1) % ring.length])]));
        });
        return segs;
      };
      const SNAP_PX = 13;
      const snapTo = (p) => {
        let best = null;
        otherSegs().forEach(([a, b]) => {
          const vx = b[0] - a[0];
          const vy = b[1] - a[1];
          const len = vx * vx + vy * vy;
          const t = len > 0 ? Math.max(0, Math.min(1, ((p.x - a[0]) * vx + (p.y - a[1]) * vy) / len)) : 0;
          const q = { x: a[0] + vx * t, y: a[1] + vy * t };
          const d = Math.hypot(p.x - q.x, p.y - q.y);
          if (d <= SNAP_PX && (!best || d < best.d)) best = { d, q };
        });
        return best ? best.q : null;
      };
      let raf = 0;
      let lastCalc = 0;
      let grabbed = false;
      const paintRing = () => {
        if (raf) return;
        raf = requestAnimationFrame(() => {
          raf = 0;
          if (poly) poly.setAttribute("points", live.map((p) => pxPt(p).map((v) => v.toFixed(1)).join(",")).join(" "));
          if (dot) {
            const q = pxPt(live[index]);
            dot.setAttribute("cx", q[0].toFixed(1));
            dot.setAttribute("cy", q[1].toFixed(1));
          }
          if (Date.now() - lastCalc > 80) {
            lastCalc = Date.now();
                          const dragOverhang = Number.isFinite(Number(state.overhangFt)) ? Number(state.overhangFt) : RP_OVERHANG_FT;
              const geo = rpRoofGeometry(live, { pitch: state.pitch || 6, roofType: onGarage ? "gable" : state.roofType || "gable", overhangFt: dragOverhang });
            const sq = geo.ok ? geo.roofSqFt : Math.round(ringAreaSqFt(live) * pitchFactor2(state.pitch || 6));
            chip.textContent = `${grabbed ? "Snapped \xB7 " : ""}${onGarage ? "Garage " : ""}${Math.round(sq).toLocaleString("en-CA")} sq ft \u00B7 ${(sq / 100).toFixed(1)} squares`;
          }
        });
      };
      let moved = false;
      const move = (ev) => {
        moved = true;
        const fx = Math.max(0, Math.min(1, (ev.clientX - rect.left) / Math.max(1, rect.width)));
        const fy = Math.max(0, Math.min(1, (ev.clientY - rect.top) / Math.max(1, rect.height)));
        const p = mapPointFromFraction(state, fx, fy);
        const hit = snapTo(p);
        grabbed = Boolean(hit);
        const point = hit || p;
        live[index] = {
          lat: unmercY(state.view.top + point.y, state.view.zEff),
          lon: unmercX(state.view.left + point.x, state.view.zEff)
        };
        paintRing();
      };
      const up = () => {
        document.removeEventListener("pointermove", move);
        document.removeEventListener("pointerup", up);
        document.removeEventListener("pointercancel", up);
        if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
        if (chip) chip.remove();
        state.lastDragAt = Date.now();
        if (onGarage) {
          document.dispatchEvent(new CustomEvent("roof-garage-ring-changed", { detail: { scope, ring: live.map((p) => ({ lat: p.lat, lon: p.lon })) } }));
          return;
        }
        state.fitRing = state.ring.slice();
        document.dispatchEvent(new CustomEvent("roof-ring-changed", { detail: { scope, ring: state.ring.map((p) => ({ lat: p.lat, lon: p.lon })) } }));
      };
      document.addEventListener("pointermove", move);
      document.addEventListener("pointerup", up);
      document.addEventListener("pointercancel", up);
    });
    document.addEventListener("click", (event) => {
      const target = event.target && event.target.closest ? event.target : null;
      if (!target) return;
      const garageBtn = target.closest("[data-sat-garage]");
      if (garageBtn) {
        event.preventDefault();
        void findGarageFor(garageBtn.getAttribute("data-sat-garage") || "wo");
        return;
      }
      const garageOff = target.closest("[data-sat-garage-remove]");
      if (garageOff) {
        event.preventDefault();
        document.dispatchEvent(new CustomEvent("roof-garage-removed", { detail: { scope: garageOff.getAttribute("data-sat-garage-remove") || "wo" } }));
        return;
      }
      const fullBtn = target.closest("[data-sat-full]");
      if (fullBtn) {
        event.preventDefault();
        toggleRoofMapFull(fullBtn.getAttribute("data-sat-full") || "wo");
        return;
      }
      const streetBtn = target.closest("[data-sat-street]");
      if (streetBtn) {
        event.preventDefault();
        const scope = streetBtn.getAttribute("data-sat-street") || "wo";
        const slot = document.querySelector(`[data-street-view="${scope}"]`);
        if (!slot) return;
        const fig = slot.querySelector(".street-photo");
        if (!fig) {
          slot.scrollIntoView({ block: "center", behavior: "smooth" });
          void loadStreetView(scope);
          return;
        }
        fig.classList.toggle("big");
        fig.scrollIntoView({ block: "center", behavior: "smooth" });
        streetBtn.classList.toggle("on", fig.classList.contains("big"));
        return;
      }
      const rotBtn = target.closest("[data-sat-rot]");
      if (rotBtn) {
        event.preventDefault();
        const scope = rotBtn.getAttribute("data-sat-scope") || "wo";
        const state = roofMapState[scope];
        if (!state) return;
        state.rot = ((Number(state.rot) || 0) + (Number(rotBtn.getAttribute("data-sat-rot")) || 0) + 720) % 360;
        roofMapRot[scope] = state.rot;
        const wrap = rotBtn.closest("[data-roof-map]");
        const rotor = wrap && wrap.querySelector(".roof-map-rotor");
        if (rotor) rotor.style.transform = `rotate(${state.rot}deg) scale(${rotScale(state.rot).toFixed(3)})`;
        return;
      }
      const btn = target.closest("[data-sat-zoom]");
      if (btn) {
        event.preventDefault();
        const scope = btn.getAttribute("data-sat-scope") || "wo";
        const state = roofMapState[scope];
        if (!state) return;
        const mode = btn.getAttribute("data-sat-zoom");
        applyRoofMapZoom(scope, mode === "fit" ? ROOF_MAP_DEFAULT_ZOOM : (Number(state.zoom) || ROOF_MAP_DEFAULT_ZOOM) + (mode === "in" ? 1 : -1));
        return;
      }
      const mapEl = target.closest("[data-roof-map]");
      if (mapEl) roofMapClicked(event, mapEl);
    }, true);
  };
  /* Bring the confirmation map into view once the measurement lands, so the house that was
     measured is what the person sees next instead of the top of a long form. */
  /* The same top view the print sheet carries, drawn on screen, so the side lengths and the
     area can be checked before anything is printed. */
  var roofPlanPreviewHtml = (plan = {}) => {
    const ring = Array.isArray(plan.ring) ? plan.ring : [];
    if (ring.length < 3) return "";
    const pitch = Number(plan.pitch) || 6;
    const overhangFt = Number.isFinite(Number(plan.overhangFt)) ? Number(plan.overhangFt) : RP_OVERHANG_FT;
    const geo = rpRoofGeometry(ring, { pitch, roofType: plan.roofType || "gable", overhangFt });
    if (!geo || !geo.ok) return "";
    const garageRing = Array.isArray(plan.garage?.ring) ? plan.garage.ring : [];
    const garageOverhang = Number.isFinite(Number(plan.garage?.overhangFt)) ? Number(plan.garage.overhangFt) : overhangFt;
    const garageGeo = garageRing.length >= 3 ? rpRoofGeometry(garageRing, { pitch: Number(plan.garage?.pitch) || pitch, roofType: plan.garage?.roofType || "gable", overhangFt: garageOverhang }) : null;
    const origin = rpRingOrigin(ring);
    const gOrigin = garageGeo ? rpRingOrigin(garageRing) : null;
    const shift = garageGeo && origin && gOrigin ? {
      x: (gOrigin.lon - origin.lon) * 111320 * Math.cos(origin.lat * Math.PI / 180) * RP_FT_PER_M,
      y: (gOrigin.lat - origin.lat) * 110574 * RP_FT_PER_M
    } : { x: 0, y: 0 };
    const gPts = garageGeo ? garageGeo.points.map((p) => ({ x: p.x + shift.x, y: p.y + shift.y })) : [];
    const gLines = (segments) => (segments || []).map(([a, b]) => [
      { x: a.x + shift.x, y: a.y + shift.y },
      { x: b.x + shift.x, y: b.y + shift.y }
    ]);
    const all = geo.points.concat(gPts);
    const W = 760;
    const H = 360;
    const pad = 46;
    const minX = Math.min(...all.map((p) => p.x));
    const maxX = Math.max(...all.map((p) => p.x));
    const minY = Math.min(...all.map((p) => p.y));
    const maxY = Math.max(...all.map((p) => p.y));
    const spanX = Math.max(1, maxX - minX);
    const spanY = Math.max(1, maxY - minY);
    const scale = Math.min((W - pad * 2) / spanX, (H - pad * 2) / spanY);
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const to = (p) => ({ x: W / 2 + (p.x - cx) * scale, y: H / 2 - (p.y - cy) * scale });
    const poly = (pts, attrs = "") => (pts.length < 3 ? "" : `<polygon points="${pts.map((p) => { const q = to(p); return `${q.x.toFixed(1)},${q.y.toFixed(1)}`; }).join(" ")}" ${attrs}/>`);
    const line = (a, b, attrs) => { const p = to(a); const q = to(b); return `<line x1="${p.x.toFixed(1)}" y1="${p.y.toFixed(1)}" x2="${q.x.toFixed(1)}" y2="${q.y.toFixed(1)}" ${attrs}/>`; };
    const rakePairs = Array.isArray(geo.rakes) ? geo.rakes : [];
    const isRakeEdge = (a, b) => rakePairs.some(([ra, rb]) => {
      const fwd = Math.hypot(ra.x - a.x, ra.y - a.y) + Math.hypot(rb.x - b.x, rb.y - b.y);
      const rev = Math.hypot(ra.x - b.x, ra.y - b.y) + Math.hypot(rb.x - a.x, rb.y - a.y);
      return Math.min(fwd, rev) < 2.5;
    });
    const centre = geo.points.reduce((acc, p) => ({ x: acc.x + p.x / geo.points.length, y: acc.y + p.y / geo.points.length }), { x: 0, y: 0 });
    const sidePoints = rpMergeCollinear(geo.points);
    const edgeLabels = sidePoints.map((p, i) => {
      const q = sidePoints[(i + 1) % sidePoints.length];
      const a = to(p);
      const b = to(q);
      /* Short sides are left bare rather than stacking two labels on top of each other;
         the printed sheet has the room to label every side. */
      if (Math.hypot(b.x - a.x, b.y - a.y) < 46) return "";
      const ft = Math.hypot(q.x - p.x, q.y - p.y);
      if (ft < 3) return "";
      const rake = isRakeEdge(p, q);
      let angle = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
      if (angle > 90 || angle < -90) angle += 180;
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const nx = mid.x - W / 2;
      const ny = mid.y - H / 2;
      const nl = Math.hypot(nx, ny) || 1;
      const px = mid.x + (nx / nl) * 11;
      const py = mid.y + (ny / nl) * 11;
      void centre;
      return `<g transform="translate(${px.toFixed(1)} ${py.toFixed(1)}) rotate(${angle.toFixed(1)})"><text x="0" y="0" text-anchor="middle" dominant-baseline="middle" class="rp-label${rake ? " rake" : ""}">${esc(rpFtIn(ft))}${ft < 14 ? "" : ` ${rake ? "RAKE" : "EAVE"}`}</text></g>`;
    }).join("");
    const segs = (list, attrs) => (list || []).map(([a, b]) => line(a, b, attrs)).join("");
    const planSqFt = Math.round(Number(plan.planSqFt) || geo.planSqFt || 0);
    const roofSqFt = Math.round(Number(plan.roofSqFt) || geo.roofSqFt || 0);
    const run = (key, fallback) => (Number(plan[key]) > 0 ? Math.round(Number(plan[key])) : Math.round(fallback || 0));
    const runs = { ridge: run("ridgeLF", geo.runs?.ridgeLF), hip: run("hipLF", geo.runs?.hipLF), valley: run("valleyLF", geo.runs?.valleyLF), eave: run("eavesLF", geo.runs?.eavesLF), rake: run("rakesLF", geo.runs?.rakesLF) };
    return `<div class="roof-plan-preview" data-roof-plan-preview="${esc(plan.scope || "")}">
      <div class="rpp-head"><b>Top view of the roof</b><span>${planSqFt.toLocaleString("en-CA")} sq ft top view \xB7 ${roofSqFt.toLocaleString("en-CA")} sq ft roof \xB7 ${pitch}/12${plan.estimated ? " \xB7 estimated outline" : ""}</span></div>
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Plan of the roof with the length of every side">
        ${poly(geo.points, "class=\"rpp-eave\"")}
        ${poly(geo.footprint, "class=\"rpp-wall\"")}
        ${garageGeo ? poly(gPts, "class=\"rpp-eave garage\"") : ""}
        ${garageGeo ? poly(garageGeo.footprint.map((p) => ({ x: p.x + shift.x, y: p.y + shift.y })), "class=\"rpp-wall\"") : ""}
        ${segs(geo.hips, "class=\"rpp-hip\"")}${segs(geo.valleys, "class=\"rpp-valley\"")}${segs(geo.rakes, "class=\"rpp-rake\"")}${segs(geo.ridge, "class=\"rpp-ridge\"")}
        ${garageGeo ? segs(gLines(garageGeo.hips), "class=\"rpp-hip\"") + segs(gLines(garageGeo.rakes), "class=\"rpp-rake\"") + segs(gLines(garageGeo.ridge), "class=\"rpp-ridge\"") : ""}
        ${edgeLabels}
        ${garageGeo ? `<text x="${(gPts.reduce((s, p) => s + to(p).x, 0) / Math.max(1, gPts.length)).toFixed(1)}" y="${(gPts.reduce((s, p) => s + to(p).y, 0) / Math.max(1, gPts.length)).toFixed(1)}" text-anchor="middle" class="rp-label garage">GARAGE</text>` : ""}
      </svg>
      <div class="rpp-runs">${[runs.ridge ? `Ridge ${runs.ridge} LF` : "", runs.hip ? `Hips ${runs.hip} LF` : "", runs.valley ? `Valleys ${runs.valley} LF` : "", runs.eave ? `Eaves ${runs.eave} LF` : "", runs.rake ? `Rakes ${runs.rake} LF` : ""].filter(Boolean).join(" \xB7 ")}</div>
    </div>`;
  };
  /* Street-level photos come from Mapillary, which needs a free access token made in the
     owner's own Mapillary account: the token is kept on this device and never sent
     anywhere but to Mapillary. */
  /* The photo comes from the app's own worker: the Mapillary token stays on the server and
     one fetch per address serves the card, the job page, the auction header and the sheet. */
  var loadStreetView = async (scope) => {
    const slot = document.querySelector(`[data-street-view="${scope}"]`);
    const state = roofMapState[scope];
    if (!slot || !state) return;
    const lat = Number(state.place?.lat) || Number(state.ring?.[0]?.lat);
    const lon = Number(state.place?.lon) || Number(state.ring?.[0]?.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
    if (!slot.querySelector("img")) slot.innerHTML = `<div class="street-note">Looking for a street-level picture of this house\u2026</div>`;
    const photo = await streetPhotoLoad(lat, lon);
    if (!photo) {
      slot.innerHTML = `<div class="street-note">Mapillary has no street-level picture within a couple of kilometres of this address \u2014 it is crowd-sourced, and most of Alberta outside the cities is not covered.</div>`;
      return;
    }
    const metres = Math.round(Number(photo.metres) || 0);
    const far = metres > 60 ? `<b class="warn">nearest photo is ${metres} m away \u2014 check it is this house</b> \xB7 ` : "";
    slot.innerHTML = `<figure class="street-photo"><img src="${streetImageSrc(lat, lon)}" alt="Street-level photo of the property" loading="lazy" decoding="async"><figcaption>${far}<b>Street view</b> \xB7 ${esc(streetWhenLabel(photo.when))} \xB7 ${metres} m from the house${photo.facing != null ? ` \xB7 camera facing ${streetCompass(photo.facing)}` : ""} \xB7 <a href="https://www.mapillary.com/app/?focus=photo&pKey=${encodeURIComponent(photo.id || "")}" target="_blank" rel="noopener">Open in Mapillary</a></figcaption></figure>`;
  };
  var roofMapHtml = (option = {}, lookup = {}, scope = "wo") => {
    const ring = Array.isArray(option.ring) ? option.ring : [];
    if (ring.length < 3) return "";
    const typedNo = String(lookup?.place?.houseNumber || "").trim();
    const outlineNo = (String(option.addressLabel || "").match(/^\d+[A-Za-z]?/) || [""])[0];
    const badge = typedNo || outlineNo;
    const garageRing = Array.isArray(lookup?.garage?.ring) ? lookup.garage.ring : [];
    const houseRing = ring;
    const fitRing = garageRing.length >= 3 ? ring.concat(lookup.garage.ring) : ring;
    const zoom0 = roofMapZoomOf((roofMapState[scope] || {}).zoom || ROOF_MAP_DEFAULT_ZOOM);
    const rot = Number(roofMapRot[scope]) || 0;
    const view = roofMapView(fitRing, zoom0);
    roofMapState[scope] = {
      ring: houseRing,
      fitRing,
      badge,
      zoom: zoom0,
      view,
      rot,
      options: Array.isArray(lookup?.options) ? lookup.options : [],
      optionId: option.id,
      roofType: option.roofType || "gable",
      overhangFt: Number.isFinite(Number(option.overhangFt)) ? Number(option.overhangFt) : RP_OVERHANG_FT,
      place: lookup?.place || { lat: Number(option.lat), lon: Number(option.lon) },
      pitch: Number(option.pitch) || Number(lookup?.pitch) || 6,
      wallHeightFt: Number(option.wallHeightFt) || 18,
      extra: garageRing.length >= 3 ? [{ ring: garageRing, label: "GARAGE" }] : []
    };
    wireRoofMap();
    setTimeout(() => loadStreetView(scope), 120);
    const where = String(option.addressLabel || lookup?.place?.label || "the property point");
    const same = !typedNo || !outlineNo || typedNo === outlineNo;
    const line = same ? badge ? `<b>This is ${esc(badge)}</b> \u2014 the outlined roof is the one being measured.` : `<b>This is the roof being measured.</b>` : `<b class="warn">Check the house number</b> \u2014 you typed ${esc(typedNo || badge)} and this building is labelled ${esc(outlineNo)}.`;
    const pitchLine = option.pitchSource === "calgary-3d" ? `<div class="tiny dim">${esc(option.pitchBasis || "Pitch measured from the City 3D roof model")}${option.roofEdge ? " \xB7 roof edge from the City aerial survey" : ""}</div>` : "";
    return `<div class="roof-map-wrap" data-roof-map="${esc(scope)}">
      <div class="roof-map" role="img" aria-label="Satellite view of the roof at ${esc(where)}">
        <div class="roof-map-rotor" style="transform:rotate(${rot}deg) scale(${rotScale(rot).toFixed(3)})">
          <div class="roof-map-tiles">${roofMapTiles(view)}</div>
          <svg viewBox="0 0 ${ROOF_MAP_W} ${ROOF_MAP_H}" preserveAspectRatio="none" aria-hidden="true">${roofMapOverlay(houseRing, view, badge, roofMapState[scope].extra)}</svg>
        </div>
        <div class="roof-map-tools">
          <button class="roof-map-btn" type="button" data-sat-zoom="in" data-sat-scope="${esc(scope)}" aria-label="Zoom in on the roof" title="Zoom in">+</button>
          <button class="roof-map-btn" type="button" data-sat-zoom="out" data-sat-scope="${esc(scope)}" aria-label="Zoom out" title="Zoom out">\u2212</button>
          <button class="roof-map-btn wide" type="button" data-sat-zoom="fit" data-sat-scope="${esc(scope)}" title="Show the whole building">Fit</button>
          <button class="roof-map-btn" type="button" data-sat-rot="-15" data-sat-scope="${esc(scope)}" aria-label="Turn the picture left" title="Turn the picture left">\u21BA</button>
          <button class="roof-map-btn" type="button" data-sat-rot="15" data-sat-scope="${esc(scope)}" aria-label="Turn the picture right" title="Turn the picture right">\u21BB</button>
          <button class="roof-map-btn wide" type="button" data-sat-street="${esc(scope)}" title="The street photo of the house, big enough to read the roof from the ground">Street</button>
          <button class="roof-map-btn wide" type="button" data-sat-full="${esc(scope)}" title="Full screen \u2014 Esc to close">${roofMapBig ? "Close" : "Full"}</button>
        </div>
        ${badge ? `<div class="roof-map-tag">House ${esc(badge)}</div>` : ""}
      </div>
      <div class="roof-map-foot">
        <div class="small">${line}</div>
        ${pitchLine}
        <div class="tiny dim">Click another roof to measure that one \xB7 drag any orange point to fit the roof \xB7 blue points fit the garage \xB7 the arrows turn the picture</div>
      </div>
      ${roofPlanPreviewHtml({
        scope,
        ring: option.ring,
        pitch: option.pitch,
        roofType: option.roofType,
        overhangFt: option.overhangFt,
        roofSqFt: option.roofSqFt,
        planSqFt: option.planSqFt,
        ridgeLF: option.ridgeLF,
        hipLF: option.hipLF,
        valleyLF: option.valleyLF,
        eavesLF: option.eavesLF,
        rakesLF: option.rakesLF,
        estimated: option.estimated === true,
        garage: lookup?.garage || null
      })}
      <div class="street-slot" data-street-view="${esc(scope)}"></div>
    </div>`;
  };
  /* How far the click or address point sits from the building itself, not from its centre
     point: a long bungalow whose centre is 30 m away can still touch the address. */
  var pointToSegmentM = (p, a, b) => {
    const cos = Math.cos(Number(p.lat) * Math.PI / 180);
    const px = (Number(p.lon) - Number(a.lon)) * 111320 * cos;
    const py = (Number(p.lat) - Number(a.lat)) * 110574;
    const vx = (Number(b.lon) - Number(a.lon)) * 111320 * cos;
    const vy = (Number(b.lat) - Number(a.lat)) * 110574;
    const len = vx * vx + vy * vy;
    const t = len > 0 ? Math.max(0, Math.min(1, (px * vx + py * vy) / len)) : 0;
    return Math.hypot(px - vx * t, py - vy * t);
  };
  var edgeDistanceM = (lat, lon, ring = []) => {
    if (!Array.isArray(ring) || ring.length < 2) return Infinity;
    const p = { lat, lon };
    return ring.reduce((best, a, i) => Math.min(best, pointToSegmentM(p, a, ring[(i + 1) % ring.length])), Infinity);
  };
  /* Extra places the outlines are published, so a roof is found even when the map itself
     has nothing drawn: the city's own aerial-survey buildings and a second copy of the
     world's building outlines served over ArcGIS, which answers when the Overpass
     servers are down. Both take a point and give back the same kind of outline. */
  var FOOTPRINT_LAYERS = [
    { id: "calgary-survey", name: "City of Calgary aerial roof survey", url: "https://services1.arcgis.com/AVP60cs0Q9PEA8rH/arcgis/rest/services/Buildings_from_Digital_Aerial_Survey/FeatureServer/0", roofEdge: true },
    { id: "osm-arcgis", name: "OpenStreetMap outlines via ArcGIS", url: "https://services6.arcgis.com/Do88DoK2xjTUCXd1/arcgis/rest/services/OSM_NA_Buildings/FeatureServer/0", roofEdge: false }
  ];
  var footprintLayerCache = /* @__PURE__ */ new Map();
  var footprintLayerRows = async (layer, lat, lon, bufferM = 55) => {
    const key = `${layer.id}|${Number(lat).toFixed(4)},${Number(lon).toFixed(4)}`;
    const cached = footprintLayerCache.get(key);
    if (cached && Date.now() - cached.at < 6e5) return cached.rows;
    const dLat = bufferM / 110574;
    const dLon = bufferM / Math.max(1, 111320 * Math.cos(lat * Math.PI / 180));
    const box = { xmin: lon - dLon, ymin: lat - dLat, xmax: lon + dLon, ymax: lat + dLat, spatialReference: { wkid: 4326 } };
    const url = `${layer.url}/query?where=1%3D1&geometry=${encodeURIComponent(JSON.stringify(box))}&geometryType=esriGeometryEnvelope&inSR=4326&spatialRel=esriSpatialRelIntersects&outFields=*&returnGeometry=true&outSR=4326&f=geojson&resultRecordCount=60`;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 7e3);
    try {
      const res = await fetch(url, { signal: ctrl.signal });
      if (!res.ok) return [];
      const body = await res.json();
      const features = Array.isArray(body?.features) ? body.features : [];
      const rows = [];
      features.forEach((feature, i) => {
        const g = feature?.geometry || {};
        const rings = g.type === "Polygon" ? [g.coordinates[0]] : g.type === "MultiPolygon" ? g.coordinates.map((c) => c[0]) : [];
        rings.forEach((ringPt, j) => {
          if (!Array.isArray(ringPt) || ringPt.length < 3) return;
          const props = feature.properties || {};
          const street = String(props.ADDRESS || props.address || props.FULL_ADDRESS || props.ADDR || props.STREET || "").trim();
          const number = String(props.HOUSE_NUM || props.HOUSE_NUMBER || "").trim();
          /* The survey names the building type, so a garage is not scored as a house. */
          const desc = String(props.BLDG_CODE_DESC || props.BLDG_DESC || props.BUILDING_TYPE || "").toLowerCase();
          let buildingTag = String(props.building || props.BLDG_TYPE || props.TYPE || "").toLowerCase();
          if (desc) {
            if (/garage|carport|shed/.test(desc)) buildingTag = /shed/.test(desc) ? "shed" : "garage";
            else if (/apartment|condo/.test(desc)) buildingTag = "apartments";
            else if (/commercial|retail|office|industrial|warehouse|institution|school|church/.test(desc)) buildingTag = "commercial";
            else if (/roof outline|dwelling|house|residential|duplex|town|row/.test(desc)) buildingTag = "house";
          }
          const tags = { building: buildingTag || "yes" };
          const obscured = String(props.OBSCURED || "").toUpperCase() === "Y";
          if (obscured) tags["roof:obscured"] = "yes";
          if (street) tags["addr:street"] = street;
          if (number) tags["addr:housenumber"] = number;
          rows.push({
            type: "way",
            id: `${layer.id}-${props.OBJECTID ?? props.objectid ?? i}-${j}`,
            tags,
            source: layer.name,
            roofEdge: layer.roofEdge === true,
            obscured,
            geometry: ringPt.map(([x, y]) => ({ lat: Number(y), lon: Number(x) }))
          });
        });
      });
      footprintLayerCache.set(key, { at: Date.now(), rows });
      return rows;
    } catch {
      return [];
    } finally {
      clearTimeout(timer);
    }
  };
  var extraFootprintRows = async (lat, lon) => {
    const all = await Promise.all(FOOTPRINT_LAYERS.map((layer) => footprintLayerRows(layer, lat, lon).catch(() => [])));
    return all.flat();
  };
  var buildingsAt = async (lat, lon, { houseNumber = "", road = "", ring = [], osmWayId = "", radius = 90, maxEdgeDist = 60 } = {}) => {
    if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lon))) return [];
    const query = `[out:json][timeout:20];way(around:${Math.max(30, Math.round(radius))},${Number(lat)},${Number(lon)})["building"];out geom;`;
    let rows = [];
    let answered = false;
    lastIssue = "";
    const firstNonEmpty = (promises) => new Promise((resolve) => {
      let pending = promises.length;
      promises.forEach((p) => Promise.resolve(p).then((list2) => {
        if (Array.isArray(list2) && list2.length) resolve(list2);
        else if (--pending === 0) resolve([]);
      }, () => {
        if (--pending === 0) resolve([]);
      }));
    });
    const askHost = async (host) => {
              const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 4e3);
      try {
        const res = await fetch(`${host}?data=${encodeURIComponent(query)}`, { signal: ctrl.signal, headers: { Accept: "application/json" } });
        if (!res.ok) return null;
        answered = true;
        const body = await res.json();
        const elements = Array.isArray(body?.elements) ? body.elements : [];
        return elements.length ? elements : null;
      } catch {
        return null;
      } finally {
        clearTimeout(timer);
      }
    };
    const overpass = Promise.all(OVERPASS_HOSTS.map(askHost)).then((answers) => answers.find((a) => Array.isArray(a) && a.length) || []);
    const osmApi = buildingsFromOsmApi(Number(lat), Number(lon));
    const fromAddress = Promise.resolve(
      Array.isArray(ring) && ring.length >= 3
        ? [{ type: "way", id: osmWayId || `address-${Number(lat).toFixed(5)},${Number(lon).toFixed(5)}`, tags: { building: "yes" }, geometry: ring, match: true }]
        : []
    );
    /* The City of Calgary aerial-survey buildings are asked at the same time, so a
       Calgary address gets the city's own building outline without waiting for a
       map server that may not have the house drawn. */
    const extraPromise = extraFootprintRows(Number(lat), Number(lon)).catch(() => []);
    rows = await firstNonEmpty([fromAddress, overpass, osmApi, extraPromise]);
    if (rows.length) {
      answered = true;
      lastIssue = "";
    }
    if (!rows.length && !answered) lastIssue = "service";
    const target = { lat: Number(lat), lon: Number(lon) };
    const wantedNumber = String(houseNumber || "").replace(/\s+/g, "").toLowerCase();
    const wantedRoad = String(road || "").toLowerCase().trim();
    /* The same building can arrive from two places; it is listed once, keeping the copy
       that carries the map tags. */
    const unique = [];
    rows.filter((el) => el && el.type === "way" && Array.isArray(el.geometry) && el.geometry.length >= 3).forEach((el) => {
      const ringPt = el.geometry.map((p) => ({ lat: Number(p.lat), lon: Number(p.lon) }));
      const centre = centroid(ringPt);
      const area = ringAreaSqFt(ringPt);
      const twin = unique.find((u) => {
        const c = u.centre;
        const dm = distanceM({ lat: centre.lat, lon: centre.lon }, { lat: c.lat, lon: c.lon });
        return dm < 3 && Math.abs(u.area - area) / Math.max(1, area) < 0.2;
      });
      if (twin) {
        const twinTags = Object.keys(twin.el.tags || {}).length;
        const thisTags = Object.keys(el.tags || {}).length;
        /* A roof-edge outline from the city survey beats a wall outline at the same spot,
           and the map address tags on the other copy are kept. */
        if ((el.roofEdge === true && twin.el.roofEdge !== true) || (el.roofEdge === twin.el.roofEdge && thisTags > twinTags && !twin.el.source)) {
          twin.el = { ...el, match: twin.el.match === true || el.match === true, tags: { ...(twin.el.tags || {}), ...(el.tags || {}) } };
          twin.centre = centre;
          twin.area = area;
        }
        return;
      }
      unique.push({ el, centre, area });
    });
    const scoreRows = (listIn) => listIn.filter((el) => el && el.type === "way" && Array.isArray(el.geometry) && el.geometry.length >= 3).map((el) => {
      const ring = el.geometry.map((p) => ({ lat: Number(p.lat), lon: Number(p.lon) }));
      const tags = el.tags || {};
      const areaSqFt = ringAreaSqFt(ring);
      const kind = buildingKind(tags);
      const centre = centroid(ring);
      const dist = distanceM(target, centre);
      const inside2 = pointInRing(target.lat, target.lon, ring);
      const edgeDist = inside2 ? 0 : edgeDistanceM(target.lat, target.lon, ring);
      const tagNumber = String(tags["addr:housenumber"] || "").replace(/\s+/g, "").toLowerCase();
      const tagRoad = String(tags["addr:street"] || "").toLowerCase().trim();
      let score = 0;
      if (wantedNumber && tagNumber && tagNumber === wantedNumber) score += 320;
      if (wantedRoad && tagRoad && (tagRoad.includes(wantedRoad) || wantedRoad.includes(tagRoad))) score += 40;
      if (kind === "house") score += 90;
      if (el.roofEdge === true) score += 35;
      if (kind === "garage") score -= 130;
      if (kind === "other") score -= 40;
      score += Math.min(120, Math.log(Math.max(1, areaSqFt)) * 17);
      score -= Math.min(110, edgeDist * 2.2);
      if (inside2) score += 70;
      if (areaSqFt < 140) score -= 60;
      if (areaSqFt > 9e3) score -= 80;
      if (tags["roof:obscured"] === "yes") score -= 12;
      return {
        id: el.id,
        ring,
        tags,
        kind,
        match: el.match === true,
        roofEdge: el.roofEdge === true,
        obscured: el.obscured === true || tags["roof:obscured"] === "yes",
        source: el.source || "OpenStreetMap building outlines",
        typeLabel: buildingLabel(tags),
        areaSqFt: Math.round(areaSqFt),
        distanceM: dist,
        edgeDistanceM: Math.round(edgeDist * 10) / 10,
        inside: inside2,
        addressLabel: addressOf(tags),
        score: Math.round(score)
      };
    }).filter((b) => b.areaSqFt >= 80 && (b.inside || b.edgeDistanceM <= maxEdgeDist));
    /* Houses lead the list, but the garages and outbuildings stay in it: the job can carry
       a detached garage, and the pick list should be able to offer one. */
    const byScore = (list) => list.sort((a, b) => b.score - a.score || b.areaSqFt - a.areaSqFt);
    const poolOf = (listIn) => {
      const scored = scoreRows(listIn);
      const pool2 = [...byScore(scored.filter((b) => b.kind === "house")), ...byScore(scored.filter((b) => b.kind !== "house"))];
      /* The building the address matched is the house being quoted, so it leads the
         list whatever else was mapped nearby. The rest stay as alternatives. */
      const matched = pool2.find((b) => b.match);
      if (!matched) return pool2;
      /* A street-map building polygon can carry the address match without being the roof
         edge. When the city survey has a roof-edge house with a stronger score, it leads. */
      const survey = pool2.find((b) => b !== matched && b.roofEdge === true && b.kind === "house" && b.score >= matched.score);
      const lead = survey || matched;
      return [lead, ...pool2.filter((b) => b !== lead)];
    };
    let pool = poolOf(unique.map((u) => u.el));
    /* In Calgary the city's roof-edge survey is always brought in, because it carries the
       building label and the true roof edge even when a street-map outline came back first. */
    if (calgaryInBounds(lat, lon)) {
      const survey = await extraPromise.catch(() => []);
      if (survey.length) {
        const merged = poolOf([...unique.map((u) => u.el), ...survey]);
        if (merged.length) pool = merged;
      }
    }
    /* When the map itself has nothing useful here, ask the other outline publishers
       before giving up and drawing an estimate. */
    if (!pool.length || (pool[0] && pool[0].edgeDistanceM > 25)) {
      const extra = await extraPromise.catch(() => []);
      if (extra.length) {
        const merged = poolOf([...unique.map((u) => u.el), ...extra]);
        if (merged.length) pool = merged;
      }
    }
    return pool;
  };
  /* The roof the outline describes: the eave line grown out past the wall, the sloped
     area at this pitch, and the ridge, hips, valleys, eaves and rakes measured off the
     same geometry the plan is drawn from. */
  var roofTypeFromTags = (tags = {}) => {
    const shape = String(tags["roof:shape"] || tags.roof || "").toLowerCase();
    if (/hip|pyramid/.test(shape)) return "hip";
    if (/flat|skillion|shed|mono/.test(shape)) return "shed";
    return "gable";
  };
  /* --- Calgary 3D roof model: the city's LiDAR roof faces carry a height at every corner.
     A Calgary address is matched to its parcel, and the parcel to its 3D building record.
     Each roof triangle gives a real pitch, so the roof is measured instead of assumed. */
  var CALGARY_3D_URL = "https://data.calgary.ca/resource/cchr-krqg.json";
  var calgary3dCache = /* @__PURE__ */ new Map();
  var calgaryInBounds = (lat, lon) => {
    const y = Number(lat), x = Number(lon);
    return Number.isFinite(y) && Number.isFinite(x) && y >= 50.84 && y <= 51.26 && x >= -114.4 && x <= -113.7;
  };
  var calgaryCpidFor = async ({ address = "", city = "", lat, lon, cpid = "" } = {}) => {
    if (cpid) return String(cpid);
    const inCity = /calgary/i.test(String(city || "")) || calgaryInBounds(lat, lon);
    const line = String(address || "").trim();
    if (!inCity || line.length < 5 || !/\d/.test(line)) return "";
    const hit = await calgaryParcelHit(line).catch(() => null);
    return hit && hit.cpid ? String(hit.cpid) : "";
  };
  var calgary3dTriangles = (wkt = "") => {
    const chunks = String(wkt || "").split(/MULTILINESTRING\s+Z\s*/i).slice(1);
    const tris = [];
    chunks.forEach((chunk) => {
      const nums = (chunk.match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
      const pts = [];
      for (let i = 0; i + 2 < nums.length; i += 3) {
        const p = { lon: nums[i], lat: nums[i + 1], z: nums[i + 2] };
        if (!Number.isFinite(p.lon) || !Number.isFinite(p.lat) || !Number.isFinite(p.z)) continue;
        if (p.lon < -180 || p.lon > 180 || p.lat < -90 || p.lat > 90) continue;
        if (!pts.some((q) => Math.abs(q.lon - p.lon) < 1e-9 && Math.abs(q.lat - p.lat) < 1e-9 && Math.abs(q.z - p.z) < 1e-9)) pts.push(p);
      }
      if (pts.length >= 3) tris.push(pts.slice(0, 3));
    });
    return tris;
  };
  var calgary3dAnalyze = (rec = {}) => {
    const polys = calgary3dTriangles(rec.polygon);
    if (polys.length < 2) return null;
    const tris = [];
    polys.forEach((poly) => {
      for (let i = 1; i < poly.length - 1; i += 1) tris.push([poly[0], poly[i], poly[i + 1]]);
    });
    const points = [];
    polys.forEach((poly) => poly.forEach((p) => points.push(p)));
    if (!points.length || !tris.length) return null;
    const zs = points.map((p) => p.z);
    const zmin = Math.min(...zs);
    const lat0 = points.reduce((s, p) => s + p.lat, 0) / points.length;
    const lon0 = points.reduce((s, p) => s + p.lon, 0) / points.length;
    const cos = Math.cos(lat0 * Math.PI / 180);
    const xy = (p) => ({ x: (p.lon - lon0) * 111320 * cos, y: (p.lat - lat0) * 110574, z: p.z });
    const faces = [];
    let roofArea = 0;
    tris.forEach((t) => {
      /* Wall and footing triangles reach the ground; roof faces sit above it. */
      if (!t.every((p) => p.z > zmin + 0.5)) return;
      const a = xy(t[0]), b = xy(t[1]), c = xy(t[2]);
      const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z;
      const vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const area = 0.5 * Math.hypot(nx, ny, nz);
      if (area < 0.4 || Math.abs(nz) < 1e-6) return;
      const pitch = 12 * Math.hypot(nx, ny) / Math.abs(nz);
      if (!Number.isFinite(pitch) || pitch > 14) return;
      roofArea += area;
      faces.push({ area, pitch });
    });
    if (faces.length < 2 || roofArea < 8) return null;
    const sorted = faces.slice().sort((a, b) => a.pitch - b.pitch);
    const total = sorted.reduce((s, f) => s + f.area, 0);
    let acc = 0;
    let median = sorted[0].pitch;
    for (const f of sorted) {
      acc += f.area;
      if (acc >= total / 2) { median = f.pitch; break; }
    }
    const pitch = Math.max(1, Math.min(12, Math.round(median * 10) / 10));
    const roofZ = zmin + 0.5;
    const roofHeights = points.map((p) => p.z).filter((z) => z > roofZ);
    const eaveZ = roofHeights.length ? Math.min(...roofHeights) : zmin;
    const ridgeZ = roofHeights.length ? Math.max(...roofHeights) : zmin;
    return {
      structId: String(rec.struct_id || ""),
      pitch,
      pitchRaw: round1(median),
      faces: faces.length,
      roofAreaSqM: Math.round(roofArea * 10) / 10,
      roofFootprintSqFt: Math.round((Number(rec.footprint_area) || 0) * M2_TO_FT2),
      roofHeightFt: round1((Number(rec.height_max) || 0) * 3.280839895),
      riseFt: round1((ridgeZ - eaveZ) * 3.280839895),
      stage: String(rec.stage || ""),
      centre: { lat: lat0, lon: lon0 },
      points: points.map((p) => ({ lat: p.lat, lon: p.lon }))
    };
  };
  var calgary3dForCpid = async (cpid) => {
    const id = String(cpid || "").trim();
    if (!/^\d+$/.test(id)) return [];
    const cached = calgary3dCache.get(id);
    if (cached && Date.now() - cached.at < 6e5) return cached.records;
    const params = new URLSearchParams({ $where: `opf_parcel_cpid=${id}`, $limit: "8" });
    const url = `${CALGARY_3D_URL}?${params.toString()}`;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 6500);
      try {
        const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: "application/json" } });
        if (res.ok) {
          const body = await res.json();
          const records = (Array.isArray(body) ? body : []).map(calgary3dAnalyze).filter(Boolean);
          calgary3dCache.set(id, { at: Date.now(), records });
          return records;
        }
      } catch {
        /* A short city service hiccup gets one more try. */
      } finally {
        clearTimeout(timer);
      }
      if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 250));
    }
    return [];
  };
  /* The house ring picks the house record when a parcel carries both a house and a garage. */
  var calgary3dMatch = (records = [], ring = []) => {
    if (!Array.isArray(records) || !records.length || !Array.isArray(ring) || ring.length < 3) return null;
    const centre = centroid(ring);
    const ringArea = ringAreaSqFt(ring);
    let best = null;
    records.forEach((rec) => {
      const pts = rec.points || [];
      const inside = pts.length ? pts.filter((p) => pointInRing(p.lat, p.lon, ring)).length / pts.length : 0;
      const d = distanceM(rec.centre, centre);
      const areaDiff = Math.abs((rec.roofFootprintSqFt || 0) - ringArea) / Math.max(1, ringArea);
      const score = inside * 100 - Math.min(60, d * 2) - Math.min(20, areaDiff * 30);
      if (!best || score > best.score) best = { rec, score, inside, d };
    });
    return best && (best.inside >= 0.35 || best.d <= 18) ? best.rec : null;
  };
  /* Measures the real pitch on every matching roof from the City 3D roof model. */
  var calgary3dMeasureOptions = async (place = {}, options = [], opts = {}) => {
    if (!Array.isArray(options) || !options.length) return options;
    try {
      let cpid = String(place.cpid || opts.cpid || "");
      const lines = [opts.address, opts.rawAddress].filter(Boolean);
      for (const line of lines) {
        if (cpid) break;
        cpid = await calgaryCpidFor({ address: line, city: opts.city || "", lat: place.lat, lon: place.lon });
      }
      if (!cpid) return options;
      if (typeof opts.onStart === "function") opts.onStart(cpid);
      const records = await calgary3dForCpid(cpid);
      if (!records.length) return options;
      return options.map((opt) => {
        const rec = calgary3dMatch(records, opt.ring);
        if (!rec) return opt;
        const next = remeasureRing(opt, opt.ring, rec.pitch);
        next.id = opt.id;
        next.kind = opt.kind;
        next.typeLabel = opt.typeLabel;
        next.distanceM = opt.distanceM;
        next.addressLabel = opt.addressLabel;
        next.source = opt.source || next.source;
        next.roofEdge = opt.roofEdge === true;
        next.pitch = rec.pitch;
        next.pitchBasis = `${rec.pitch}/12 measured from the City of Calgary 3D roof model`;
        next.pitchSource = "calgary-3d";
        next.roofModel = {
          structId: rec.structId,
          faces: rec.faces,
          roofHeightFt: rec.roofHeightFt,
          riseFt: rec.riseFt,
          roofFootprintSqFt: rec.roofFootprintSqFt,
          source: "City of Calgary 3D Buildings"
        };
        return next;
      });
    } catch {
      return options;
    }
  };
  var measuredRunsOf = (option = {}) => {
    const runs = {
      eavesLF: Number(option.eavesLF) || 0,
      rakesLF: Number(option.rakesLF) || 0,
      ridgeLF: Number(option.ridgeLF) || 0,
      hipLF: Number(option.hipLF) || 0,
      valleyLF: Number(option.valleyLF) || 0
    };
    return Object.values(runs).some((value) => value > 0) ? runs : null;
  };
  /* The map sometimes records the roof itself. When it does, that beats a guess. */
  var pitchFromTags = (tags = {}) => {
    const angleHit = String(tags["roof:angle"] || "").match(/\d+(\.\d+)?/);
    const angle = angleHit ? Number(angleHit[0]) : NaN;
    if (Number.isFinite(angle) && angle >= 3 && angle <= 60) {
      const pitch = Math.round(12 * Math.tan(angle * Math.PI / 180) * 2) / 2;
      if (pitch >= 1 && pitch <= 12) return { pitch, basis: `Roof angle ${angle}\u00B0 on the map \u2014 ${pitch}/12` };
    }
    const ratio = String(tags["roof:pitch"] || "").match(/(\d+(?:\.\d+)?)\s*\/\s*12/);
    if (ratio) {
      const pitch = Math.max(1, Math.min(12, Number(ratio[1])));
      return { pitch, basis: `${pitch}/12 recorded on the map` };
    }
    if (/^flat$/i.test(String(tags["roof:shape"] || ""))) return { pitch: 1, basis: "Flat roof on the map" };
    return null;
  };
  var measuredFromBuilding = (building, pitch = 6, wallHeightFt = 18) => {
    const b = boundsOf(building.ring);
    const centre = centroid(building.ring);
    const dims = ringDimsFt(building.ring);
    const roofType = roofTypeFromTags(building.tags || {});
    /* A roof-edge outline already has the overhang drawn on it, so no extra overhang is
       added; a wall outline still grows out to the eave. */
    const roofEdge = building.roofEdge === true;
    const overhangFt = roofEdge ? 0 : (Number.isFinite(Number(building.overhangFt)) ? Number(building.overhangFt) : RP_OVERHANG_FT);
    /* A pitch recorded on the map wins; otherwise the job's own pitch is used and the card
       says so, because no satellite picture measures slope on its own. */
    const tagPitch = pitchFromTags(building.tags || {});
    const usedPitch = tagPitch ? tagPitch.pitch : Number(pitch) || 6;
    const pitchBasis = tagPitch ? tagPitch.basis : Number(pitch) ? `You set ${Number(pitch)}/12 \u2014 change it below if the roof is steeper` : "Typical 6/12 \u2014 set the real pitch below";
    const factor = pitchFactor2(usedPitch);
    const geo = rpRoofGeometry(building.ring, { pitch: usedPitch, roofType, overhangFt });
    const planSqFt = geo.ok ? geo.planSqFt : building.areaSqFt;
    const roofSqFt = geo.ok ? geo.roofSqFt : Math.round(building.areaSqFt * factor);
    const perimeterFt = ringPerimeterFt(building.ring);
    const height = Math.max(7, Math.min(40, Math.round(Number(wallHeightFt) || 18)));
    return {
      perimeterFt,
      wallHeightFt: height,
      wallSqFt: Math.round(perimeterFt * height),
      id: building.id,
      kind: building.kind,
      typeLabel: building.typeLabel,
      estimated: building.estimated === true,
      lat: centre.lat,
      lon: centre.lon,
      footprintSqFt: Math.round(building.areaSqFt),
      planSqFt: Math.round(planSqFt),
      roofSqFt,
      squares: round1(roofSqFt / 100),
      lengthFt: dims.lengthFt,
      widthFt: dims.widthFt,
      pitch: usedPitch,
      pitchBasis,
      tags: building.tags || {},
      roofType,
      overhangFt,
      roofEdge,
      slope: Number(factor.toFixed(4)),
      ridgeLF: geo.ok ? geo.runs.ridgeLF : 0,
      hipLF: geo.ok ? geo.runs.hipLF : 0,
      valleyLF: geo.ok ? geo.runs.valleyLF : 0,
      eavesLF: geo.ok ? geo.runs.eavesLF : perimeterFt,
      rakesLF: geo.ok ? geo.runs.rakesLF : 0,
      distanceM: building.distanceM,
      addressLabel: building.addressLabel,
      imageUrl: imageFor(building.ring),
      osmUrl: `https://www.openstreetmap.org/way/${building.id}`,
      ring: building.ring.map((p) => ({ lat: p.lat, lon: p.lon })),
      bbox: b,
      source: building.source || "OpenStreetMap building outline"
    };
  };
  /* Changing the pitch on the card re-measures the same outline, so the area, the squares
     and every run follow the corrected slope. */
  /* Re-measure the same building on a different outline or pitch: the dragging handles and
     the pitch buttons both come through here. */
  var remeasureRing = (option = {}, ring = [], pitch = 6) => {
    if (!Array.isArray(ring) || ring.length < 3) return option;
    const tags = { ...(option.tags || {}) };
    delete tags["roof:angle"];
    delete tags["roof:pitch"];
    delete tags["roof:shape"];
    const next = measuredFromBuilding({
      id: option.id,
      ring,
      tags,
      kind: option.kind || "house",
      typeLabel: option.typeLabel || "",
      areaSqFt: ringAreaSqFt(ring),
      distanceM: option.distanceM,
      addressLabel: option.addressLabel,
      roofEdge: option.roofEdge === true,
      overhangFt: option.overhangFt,
      source: option.source,
      estimated: option.estimated === true
    }, Number(pitch) || 6, option.wallHeightFt || 18);
    next.id = option.id;
    next.pitch = Number(pitch) || 6;
    next.roofType = option.roofType || next.roofType;
    next.estimated = option.estimated === true;
    next.source = option.source || next.source;
    next.roofEdge = option.roofEdge === true;
    next.overhangFt = next.overhangFt;
    next.pitchSource = option.pitchSource || "";
    next.roofModel = option.roofModel || null;
    next.osmUrl = option.osmUrl || next.osmUrl;
    return next;
  };
  var pitchChangedOption = (option = {}, pitch = 6) => {
    const ring = Array.isArray(option.ring) ? option.ring : [];
    if (ring.length < 3) return option;
    const tags = { ...(option.tags || {}) };
    delete tags["roof:angle"];
    delete tags["roof:pitch"];
    delete tags["roof:shape"];
    const next = remeasureRing(option, ring, pitch);
    next.pitchBasis = `You set ${next.pitch}/12`;
    next.pitchSource = "user";
    next.roofModel = null;
    return next;
  };
  /* A dragged corner gives a new outline for the same building. */
  var optionFromRing = (option = {}, ring = []) => {
    if (!Array.isArray(ring) || ring.length < 3) return option;
    const next = remeasureRing(option, ring, option.pitch || 6);
    next.pitchBasis = option.estimated === true ? "Estimated outline \u2014 reshaped by hand" : option.pitchBasis || next.pitchBasis;
    return next;
  };
  var SATELLITE_TRADES = ["roofing", "siding", "solar"];
  var solarArrayArea = (measured = {}, solarShare = 0.5) => {
    const share2 = Math.max(0.05, Math.min(1, Number(solarShare) || 0.5));
    return Math.max(50, Math.round((Number(measured.roofSqFt) || 0) * share2));
  };
  var areaFromMeasurement = (measured = {}, trade = "roofing", wallHeightFt, solarShare = 0.5) => {
    if ((trade || "roofing") === "siding") {
      const height = Number(wallHeightFt) || Number(measured.wallHeightFt) || 18;
      const wall = Number(measured.perimeterFt) > 0 ? Number(measured.perimeterFt) * height : Number(measured.wallSqFt);
      return Math.max(50, Math.round(wall || 0));
    }
    if ((trade || "roofing") === "solar") return solarArrayArea(measured, solarShare);
    return Math.max(50, Math.round(Number(measured.roofSqFt) || 0));
  };
  var candidateCache = /* @__PURE__ */ new Map();
  var CANDIDATE_TTL_MS = 10 * 60 * 1e3;
  var candidatesAt = async (lat, lon, { pitch = 6, houseNumber = "", road = "", wallHeightFt = 18, ring = [], osmWayId = "" } = {}) => {
    const key = `cand|${Number(lat).toFixed(5)}|${Number(lon).toFixed(5)}|${Number(pitch) || 6}|${Number(wallHeightFt) || 18}|${houseNumber || ""}|${road || ""}`;
    const hit = candidateCache.get(key);
    if (hit && Date.now() - hit.at < CANDIDATE_TTL_MS) return hit.options;
    let list2 = await buildingsAt(lat, lon, { houseNumber, road, ring, osmWayId });
    /* If the search only turned up a garage, shed or the neighbour rather than a house, walk
       the radius out and take the better house when one shows up. */
    const top = list2[0];
    if (!top || (top.kind !== "house" && !top.match)) {
      const wider = await buildingsAt(lat, lon, { houseNumber, road, ring, osmWayId, radius: 150 });
      const better = wider[0];
      if (better && (!top || better.score > top.score + 30)) list2 = wider;
    }
    const options2 = list2.map((b) => measuredFromBuilding(b, pitch, wallHeightFt));
    if (options2.length) candidateCache.set(key, { at: Date.now(), options: options2 });
    return options2;
  };
  /* The detached garage: the garage-shaped building nearest the house, measured the same
     way the house is so its roof adds to the job instead of being guessed from the lot. */
  var GARAGE_RADIUS_M = 70;
  var garageAt = async (place = {}, { pitch = 6, wallHeightFt = 18, exclude = [] } = {}) => {
    const lat = Number(place.lat);
    const lon = Number(place.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    const rows = await buildingsAt(lat, lon, { radius: GARAGE_RADIUS_M + 40, maxEdgeDist: GARAGE_RADIUS_M + 25 });
    const skip = new Set((exclude || []).map(String));
    const found = rows
      .filter((b) => b.kind === "garage" && !skip.has(String(b.id)) && b.areaSqFt >= 50 && b.edgeDistanceM <= GARAGE_RADIUS_M)
      .sort((a, b) => (a.edgeDistanceM - b.edgeDistanceM) || (b.areaSqFt - a.areaSqFt));
    if (!found.length) return null;
    return measuredFromBuilding(found[0], pitch, wallHeightFt);
  };
  /* Only the figures the documents need travel with a second structure. */
  var structureOf = (m = {}) => ({
    id: String(m.id || "garage"),
    kind: m.kind || "garage",
    typeLabel: m.typeLabel || "Detached garage",
    ring: Array.isArray(m.ring) ? m.ring.map((p) => ({ lat: Number(p.lat), lon: Number(p.lon) })) : [],
    planSqFt: Math.round(Number(m.planSqFt) || 0),
    roofSqFt: Math.round(Number(m.roofSqFt) || 0),
    footprintSqFt: Math.round(Number(m.footprintSqFt) || 0),
    squares: round1((Number(m.roofSqFt) || 0) / 100),
    pitch: Number(m.pitch) || 6,
    roofType: m.roofType || "gable",
    overhangFt: Number.isFinite(Number(m.overhangFt)) ? Number(m.overhangFt) : 1.5,
    ridgeLF: Math.round(Number(m.ridgeLF) || 0),
    hipLF: Math.round(Number(m.hipLF) || 0),
    valleyLF: Math.round(Number(m.valleyLF) || 0),
    eavesLF: Math.round(Number(m.eavesLF) || 0),
    rakesLF: Math.round(Number(m.rakesLF) || 0),
    addressLabel: m.addressLabel || ""
  });
  var garageRoofSqFt = (garage) => Math.max(0, Math.round(Number(garage?.roofSqFt) || 0));
  var sumRuns = (a = {}, b = {}) => {
    const out = { ...(a || {}) };
    ["ridgeLF", "hipLF", "valleyLF", "eavesLF", "rakesLF"].forEach((k) => {
      out[k] = Math.round((Number(a?.[k]) || 0) + (Number(b?.[k]) || 0));
    });
    return out;
  };
  var houseNumberFrom = (address = "") => {
    const m = String(address || "").match(/^\s*(\d+[A-Za-z]?(?:-\d+)?)/);
    return m ? m[1] : "";
  };
  /* Not every Alberta town has its houses drawn on the public map — Medicine Hat is one of
     them. Rather than refusing the job, a plain rectangular footprint is placed on the
     address point, flagged as an estimate, so the takeoff, the plan and the paperwork can
     still be produced and the area corrected on site. */
  var overpassWays = async (query, timeoutMs = 4500) => {
    const ask = async (host) => {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      try {
        const res = await fetch(`${host}?data=${encodeURIComponent(query)}`, { signal: ctrl.signal, headers: { Accept: "application/json" } });
        if (!res.ok) return null;
        const body = await res.json();
        const elements = Array.isArray(body?.elements) ? body.elements : [];
        return elements.length ? elements : null;
      } catch {
        return null;
      } finally {
        clearTimeout(timer);
      }
    };
    const answers = await Promise.all(OVERPASS_HOSTS.map(ask));
    return answers.find((a) => Array.isArray(a) && a.length) || [];
  };
  /* Where the street in front of the address runs, so a guessed footprint can be turned to
     face it and set back from the kerb the way a real house sits on its lot. */
  var roadFrontAt = async (lat, lon) => {
    const query = `[out:json][timeout:12];way(around:55,${lat},${lon})["highway"~"^(residential|unclassified|tertiary|secondary|primary|living_street)$"];out geom;`;
    const ways = await overpassWays(query);
    const cos = Math.cos(Number(lat) * Math.PI / 180);
    const toXY = (p) => ({ x: (Number(p.lon) - Number(lon)) * 111320 * cos, y: (Number(p.lat) - Number(lat)) * 110574 });
    let best = null;
    ways.forEach((w) => {
      const g = Array.isArray(w.geometry) ? w.geometry : [];
      for (let i = 0; i < g.length - 1; i += 1) {
        const a = toXY(g[i]);
        const b = toXY(g[i + 1]);
        const vx = b.x - a.x;
        const vy = b.y - a.y;
        const len2 = vx * vx + vy * vy;
        if (len2 < 9) continue;
        const t = Math.max(0, Math.min(1, -(a.x * vx + a.y * vy) / len2));
        const nx = a.x + vx * t;
        const ny = a.y + vy * t;
        const dist = Math.hypot(nx, ny);
        if (dist > 55) continue;
        if (!best || dist < best.dist) {
          const len = Math.sqrt(len2);
          best = { dist, nx, ny, ux: vx / len, uy: vy / len };
        }
      }
    });
    if (!best) return null;
    const front = Math.hypot(best.nx, best.ny) > 1e-6 ? { x: -best.nx, y: -best.ny } : null;
    if (!front) return null;
    const fl = Math.hypot(front.x, front.y);
    return { along: { x: best.ux, y: best.uy }, front: { x: front.x / fl, y: front.y / fl } };
  };
  var estimatedFootprintAt = (lat, lon, footprintSqFt = 1450, frame = null) => {
    const widthFt = 34;
    const lengthFt = Math.max(24, Number(footprintSqFt) / widthFt);
    const halfW = widthFt * 0.3048 / 2;
    const halfD = lengthFt * 0.3048 / 2;
    const cos = Math.cos(Number(lat) * Math.PI / 180);
    /* Nudged back off the address point, which normally sits at the kerb side of the lot. */
    const back = frame ? Math.max(0, halfD - 2.4) : 0;
    const cx = frame ? frame.front.x * back : 0;
    const cy = frame ? frame.front.y * back : 0;
    const u = frame ? frame.along : { x: 0, y: -1 };
    const v = frame ? frame.front : { x: 1, y: 0 };
    const corner = (sx, sy) => ({
      lat: Number(lat) + (cy + u.y * sx * halfW + v.y * sy * halfD) / 110574,
      lon: Number(lon) + (cx + u.x * sx * halfW + v.x * sy * halfD) / (111320 * cos)
    });
    return {
      id: `estimate-${Number(lat).toFixed(5)},${Number(lon).toFixed(5)}`,
      ring: [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)],
      tags: { building: "house" },
      kind: "house",
      typeLabel: "Estimated outline",
      areaSqFt: Math.round(widthFt * lengthFt),
      distanceM: 0,
      addressLabel: "",
      estimated: true
    };
  };
  var estimatedMeasureAt = async (place = {}, pitch = 6, wallHeightFt = 18) => {
    let frame = null;
    try {
      frame = await roadFrontAt(place.lat, place.lon);
    } catch {
      frame = null;
    }
    const est = measuredFromBuilding(estimatedFootprintAt(place.lat, place.lon, 1450, frame), pitch, wallHeightFt);
    est.estimated = true;
    est.source = "Estimated outline \u2014 no mapped building at this address";
    return est;
  };
  /* Coordinates are an alternative to an address: "51.04470, -114.07190", with or without
     the comma, and a plain decimal pair is enough. */
  var parseCoords = (value) => {
    const txt = String(value == null ? "" : value).trim();
    if (!txt) return null;
    const nums = txt.match(/-?\d+(\.\d+)?/g) || [];
    if (nums.length < 2) return null;
    const lat = Number(nums[0]);
    const lon = Number(nums[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
    return { lat, lon };
  };
  /* --- Address coordinates, shown as the address is typed ------------------------------- */
  var coordsCache = /* @__PURE__ */ new Map();
  var cityBoxCache = /* @__PURE__ */ new Map();
  var cityBox = async (city = "") => {
    const key = String(city || "").toLowerCase().trim();
    if (!key) return null;
    if (cityBoxCache.has(key)) return cityBoxCache.get(key);
    try {
      const res = await fetch(`${NOMINATIM}?format=json&limit=1&q=${encodeURIComponent(`${city}, Alberta, Canada`)}`, { headers: { Accept: "application/json" } });
      const rows = res.ok ? await res.json() : [];
      const box = rows && rows[0] && rows[0].boundingbox;
      const out = Array.isArray(box) && box.length === 4 ? { south: Number(box[0]), north: Number(box[1]), west: Number(box[2]), east: Number(box[3]) } : null;
      cityBoxCache.set(key, out);
      return out;
    } catch {
      return null;
    }
  };
  /* A fourth, keyless engine: the map's own house-number points, searched inside the town
     boundary. It finds the exact door when the address services only know the street. */
  var overpassAddressHit = async (houseNumber = "", street = "", city = "") => {
    const no = String(houseNumber || "").trim();
    const name = String(street || "").replace(/[^A-Za-z0-9 \-]/g, "").replace(/\s+/g, " ").trim();
    if (!no || !name) return null;
    const box = await cityBox(city);
    if (!box) return null;
    const query = `[out:json][timeout:18];node["addr:housenumber"="${no}"]["addr:street"~"${name}",i](${box.south},${box.west},${box.north},${box.east});out 5;`;
    const rows = await overpassWays(query);
    const hit = (rows || []).find((el) => Number.isFinite(Number(el && el.lat)) && Number.isFinite(Number(el && el.lon)));
    return hit ? { lat: Number(hit.lat), lon: Number(hit.lon) } : null;
  };
  /* Coordinate lookup for the line under the address box: cheap, cached and forgiving. */
  var quickCoordsFor = async (address = "", city = "", postal = "") => {
    const line = String(address || "").trim();
    if (line.length < 5) return null;
    const key = `qc|${line}|${city || ""}|${postal || ""}`.toLowerCase();
    const cached = coordsCache.get(key);
    if (cached && Date.now() - cached.at < 6e5) return cached.value;
    const [local, nom] = await Promise.all([
      geocodeAddress(line, city || "", postal || "").catch(() => null),
      nominatimHits([line, city, postal, "Alberta", "Canada"].filter(Boolean).join(", ")).catch(() => [])
    ]);
    const parcel = (!local || local.precision !== "exact") ? await calgaryParcelHit(line).catch(() => null) : null;
    const list = [];
    if (local && Number.isFinite(Number(local.lat)) && Number.isFinite(Number(local.lon))) {
      list.push({ lat: Number(local.lat), lon: Number(local.lon), house: String(local.number || ""), road: String(local.street || ""), exact: local.precision === "exact", source: local.source === "arcgis" ? "Address points (ArcGIS)" : "Address points (Photon)" });
    }
    if (parcel && Number.isFinite(Number(parcel.lat)) && Number.isFinite(Number(parcel.lon))) {
      list.push({ lat: Number(parcel.lat), lon: Number(parcel.lon), house: String(parcel.houseNumber || ""), road: String(parcel.road || ""), exact: Boolean(parcel.houseNumber), source: parcel.source });
    }
    (nom || []).forEach((n) => {
      if (n && Number.isFinite(Number(n.lat)) && Number.isFinite(Number(n.lon))) {
        list.push({ lat: Number(n.lat), lon: Number(n.lon), house: String(n.houseNumber || ""), exact: Boolean(n.houseNumber), source: "OpenStreetMap address search" });
      }
    });
    const want = houseNumberFrom(line);
    let best = list.find((c) => c.house && c.house === want) || list.find((c) => c.exact) || list[0] || null;
    if (want && !(best && best.house === want)) {
      const street = line.replace(/^\s*\d+[A-Za-z]?(?:-\d+)?\s*/, "");
      const door = await overpassAddressHit(want, street, city || "").catch(() => null);
      if (door) best = { lat: door.lat, lon: door.lon, house: want, exact: true, source: "OpenStreetMap house-number points" };
    }
    coordsCache.set(key, { at: Date.now(), value: best });
    return best;
  };
  /* What the map actually has drawn at the point: the outline the measurement will use. */
  var buildingCache = /* @__PURE__ */ new Map();
  var probeBuildingAt = async (lat, lon, houseNumber = "", road = "") => {
    const key = `${Number(lat).toFixed(5)},${Number(lon).toFixed(5)}|${String(houseNumber || "")}|${String(road || "")}`;
    const hit = buildingCache.get(key);
    if (hit && Date.now() - hit.at < 6e5) return hit.value;
    const list = await buildingsAt(Number(lat), Number(lon), { radius: 70, houseNumber, road }).catch(() => []);
    const withRing = (list || []).filter((b) => Array.isArray(b.ring) && b.ring.length >= 3);
    const best = withRing.find((b) => b.kind === "house") || withRing.find((b) => b.kind !== "garage") || withRing[0] || null;
    const value = best
      ? { id: best.id, areaSqFt: Math.round(best.areaSqFt), typeLabel: best.typeLabel, addressLabel: best.addressLabel || "", distanceM: Math.round(Number(best.distanceM) || 0), source: best.source || "OpenStreetMap building outlines", osmUrl: /^\d+$/.test(String(best.id)) ? `https://www.openstreetmap.org/way/${best.id}` : "" }
      : null;
    buildingCache.set(key, { at: Date.now(), value });
    return value;
  };
  var coordsScopeOf = (el) => {
    if (!el || !el.getAttribute) return null;
    if (el.id === "wo-address") return "wo";
    if (el.id === "q-address") return "q";
    if (el.getAttribute("data-est-field") === "address") return "est";
    return null;
  };
  var coordsContextFor = (scope) => {
    if (scope === "wo") {
      return { city: document.getElementById("wo-city")?.value || "", postal: document.getElementById("wo-postal")?.value || "" };
    }
    if (scope === "est") {
      return { city: document.querySelector('[data-est-field="city"]')?.value || "", postal: document.querySelector('[data-est-field="postal"]')?.value || "" };
    }
    return { city: "", postal: "" };
  };
  var paintCoords = (scope, state = {}) => {
    const slot = document.querySelector(`[data-coords-for="${scope}"]`);
    if (!slot) return;
    if (state.loading) {
      slot.innerHTML = `<span class="tiny dim">Finding the coordinates\u2026</span>`;
      return;
    }
    const hit = state.hit;
    if (!hit) {
      slot.innerHTML = `<span class="tiny dim">${state.typed ? "No coordinates for that line yet \u2014 add the city or postal code" : "Coordinates appear here as the address is typed"}</span>`;
      return;
    }
    const text = `${hit.lat.toFixed(5)}, ${hit.lon.toFixed(5)}`;
    const b = state.building;
    const building = state.buildingLoading
      ? `<span class="tiny dim">Checking what the map has drawn at this point\u2026</span>`
      : b
        ? `<span class="bldg-val">${numFmt(b.areaSqFt)} sq ft ${esc(String(b.typeLabel || "building").toLowerCase())}</span><span class="tiny dim">${esc(b.addressLabel || "no number on the map")} \xB7 ${b.distanceM} m from the point \xB7 ${esc(b.source)}</span>${b.osmUrl ? `<a class="btn xs ghost" href="${esc(b.osmUrl)}" target="_blank" rel="noopener">View the layout</a>` : ""}`
        : `<span class="tiny dim">No building outline is drawn here on the map. Use the roof camera above to frame the roof and take a picture.</span>`;
    slot.setAttribute("data-filled", "1");
    slot.innerHTML = `<div class="addr-line"><span class="coords-val">${text}</span><button class="btn xs ghost" type="button" data-copy-coords="${esc(text)}">${icon("file")}Copy coordinates</button><span class="tiny dim">${esc(hit.source || "")}</span></div><div class="addr-line bldg-line">${building}</div>`;
  };
  var measureCoordsBusy = {};
  var autoMeasureTried = {};
  var autoMeasureSkip = {};
  var scopeHasMeasurement = (scope) => {
    try {
      if (scope === "wo") {
        const d = typeof currentDraft === "function" ? currentDraft() : null;
        return Boolean(d && (d.roofLookup?.chosenId || d.roofOutline || d.satellite));
      }
      if (scope === "est") {
        return Boolean(typeof B !== "undefined" && B && (B.roofLookup?.chosenId || B.satellite));
      }
    } catch (err) {
      return false;
    }
    return false;
  };
  var measureBuildingCoords = async (scope, coords) => {
    if (!coords || typeof measureRoofFromAddress !== "function") return false;
    if (measureCoordsBusy[scope]) return false;
    measureCoordsBusy[scope] = true;
    const fieldSel = scope === "wo" ? "#wo-coords" : '[data-est-field="coords"]';
    const field = document.querySelector(fieldSel);
    if (field && field.value !== coords) field.value = coords;
    if (scope === "est" && typeof B !== "undefined" && B) B.coords = coords;
    try {
      if (scope === "wo") {
        if (typeof captureDraft === "function") captureDraft();
        const d = typeof currentDraft === "function" ? currentDraft() : null;
        if (!d) return false;
        const res = await measureRoofFromAddress({
          address: d.address || "",
          city: d.city || "",
          postal: d.postal || "",
          pitch: Number(d.pitch) || 6,
          wallHeightFt: Number(d.wallHeightFt) || 18,
          coords
        });
        const chosen = res && res.ok ? (res.options || []).find((o) => String(o.id) === String(res.chosenId)) || (res.options || [])[0] : null;
        if (!chosen) {
          toast("Could not measure that building", "Try the full address, or type the roof area by hand.", "warn");
          return false;
        }
        applySatelliteToDraft(d, chosen, res);
        const said = satelliteSaid(chosen, d.trade || "roofing", d.solarShare);
        toast(said.title, said.sub, "ok");
        return true;
      }
      const res = await measureRoofFromAddress({
        address: (typeof B !== "undefined" && B && B.address) || "",
        city: (typeof B !== "undefined" && B && B.city) || "",
        postal: (typeof B !== "undefined" && B && B.postal) || "",
        pitch: Number((typeof B !== "undefined" && B && B.pitch) || 6) || 6,
        wallHeightFt: Number((typeof B !== "undefined" && B && B.wallHeightFt) || 18) || 18,
        coords
      });
      const chosen = res && res.ok ? (res.options || []).find((o) => String(o.id) === String(res.chosenId)) || (res.options || [])[0] : null;
      if (!chosen) {
        toast("Could not measure that building", "Try the full address, or enter the measurements by hand.", "warn");
        return false;
      }
      applySatelliteMeasure(chosen, res, typeof B !== "undefined" && B ? B.trade : "roofing");
      if (typeof remember2 === "function") remember2();
      if (typeof rerender === "function") rerender();
      const said = satelliteToast(chosen, typeof B !== "undefined" && B ? B.trade : "roofing");
      toast(said.title, said.sub, "ok");
      return true;
    } catch (err) {
      toast("Could not measure that building", "Check the connection and try again.", "warn");
      return false;
    } finally {
      measureCoordsBusy[scope] = false;
    }
  };
  /* tb870: no automatic measurements after the address is typed. The
     measurements and materials wait for the roof picture taken by hand and the
     Blueprint and 3D drawings are good button. */
  var maybeAutoMeasure = (scope, hit, building) => {
    return;
  };
  /* The page repaints the form after every save, which wipes the line; it is painted again
     from the cached lookup so the coordinates and the building stay on screen. */
  var repaintCoordsFromCache = () => {
    ["wo", "est", "q"].forEach((scope) => {
      const slot = document.querySelector(`[data-coords-for="${scope}"]`);
      if (!slot || slot.getAttribute("data-filled") === "1") return;
      const input = scope === "wo" ? document.getElementById("wo-address") : scope === "est" ? document.querySelector('[data-est-field="address"]') : document.getElementById("q-address");
      const line = String(input && input.value || "").trim();
      if (line.length < 5) return;
      const ctx = coordsContextFor(scope);
      const cached = coordsCache.get(`qc|${line}|${ctx.city || ""}|${ctx.postal || ""}`.toLowerCase());
      if (!cached) return;
      const hit = cached.value;
      const bkey = hit ? `${Number(hit.lat).toFixed(5)},${Number(hit.lon).toFixed(5)}|${String(hit.house || "")}|${String(hit.road || "")}` : "";
      const bCached = bkey ? buildingCache.get(bkey) : null;
      paintCoords(scope, { typed: true, hit, building: bCached ? bCached.value : null, buildingLoading: Boolean(hit && !bCached) });
      if (hit && bCached && bCached.value) maybeAutoMeasure(scope, hit, bCached.value);
      if (hit && !bCached) {
        probeBuildingAt(hit.lat, hit.lon, hit.house || "", hit.road || "").then((b) => {
          if (document.querySelector(`[data-coords-for="${scope}"]`)) paintCoords(scope, { typed: true, hit, building: b });
          if (b) maybeAutoMeasure(scope, hit, b);
        }).catch(() => {});
      }
    });
  };
  var coordsTimers = {};
  var coordsSeq = {};
  var wireAddressCoords = () => {
    document.addEventListener("input", (event) => {
      const scope = coordsScopeOf(event.target);
      if (!scope) return;
      const typed = String(event.target.value || "");
      clearTimeout(coordsTimers[scope]);
      coordsTimers[scope] = setTimeout(async () => {
        const line = typed.trim();
        if (line.length < 5) {
          paintCoords(scope, { typed: false });
          return;
        }
        const seq = (coordsSeq[scope] = (coordsSeq[scope] || 0) + 1);
        paintCoords(scope, { loading: true });
        const ctx = coordsContextFor(scope);
        const hit = await quickCoordsFor(line, ctx.city, ctx.postal).catch(() => null);
        if (seq !== coordsSeq[scope]) return;
        paintCoords(scope, { typed: true, hit, buildingLoading: Boolean(hit) });
        if (!hit) return;
        const building = await probeBuildingAt(hit.lat, hit.lon, hit.house || "", hit.road || "").catch(() => null);
        if (seq !== coordsSeq[scope]) return;
        paintCoords(scope, { typed: true, hit, building });
        if (building) maybeAutoMeasure(scope, hit, building);
      }, 650);
    });
    document.addEventListener("click", async (event) => {
      const pick2 = event.target.closest("[data-measure-coords]");
      if (!pick2) return;
      event.preventDefault();
      if (pick2.getAttribute("data-busy") === "1") return;
      const scope = pick2.getAttribute("data-measure-scope") || "wo";
      const coords = pick2.getAttribute("data-measure-coords") || "";
      if (!coords || typeof measureRoofFromAddress !== "function") return;
      pick2.setAttribute("data-busy", "1");
      const label = pick2.textContent;
      pick2.textContent = "Measuring\u2026";
      /* A manual measurement is allowed even when a roof was measured before. */
      autoMeasureSkip[scope] = false;
      autoMeasureTried[scope] = "";
      try {
        await measureBuildingCoords(scope, coords);
      } finally {
        const still = document.querySelector(`[data-measure-coords="${coords}"]`);
        if (still) {
          still.removeAttribute("data-busy");
          still.textContent = label || "Measure this building";
        }
      }
    });
    document.addEventListener("click", async (event) => {
      const btn = event.target.closest("[data-copy-coords]");
      if (!btn) return;
      const text = btn.getAttribute("data-copy-coords") || "";
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        const box = document.createElement("textarea");
        box.value = text;
        document.body.appendChild(box);
        box.select();
        try {
          document.execCommand("copy");
        } catch {
          /* clipboard blocked: the line stays selectable */
        }
        box.remove();
      }
      toast("Coordinates copied", `${text} \u2014 paste it into the coordinates box or anywhere you want the pin.`, "ok");
    });
    /* The provincial-average flag follows the town as it is typed, whichever form it is in. */
    document.addEventListener("input", (event) => {
      const el = event.target;
      if (!el || !el.matches || !el.matches('[data-est-field="city"], #wo-city')) return;
      const slot = el.closest(".field")?.querySelector("[data-city-flag]");
      if (!slot) return;
      slot.innerHTML = cityRateFlagText(el.value) ? cityRateFlagHtml(el.value) : tradeCityFlagHtml(el.value);
    });
    window.addEventListener("hashchange", () => setTimeout(repaintCoordsFromCache, 80));
    if (typeof MutationObserver === "function" && document.body) {
      let pending = null;
      new MutationObserver(() => {
        clearTimeout(pending);
        pending = setTimeout(repaintCoordsFromCache, 220);
      }).observe(document.body, { childList: true, subtree: true });
    }
  };
  wireAddressCoords();
  var measureRoofFromAddress = async ({ address, city, postal, pitch = 6, wallHeightFt = 18, lat, lon, coords } = {}) => {
    const typed = parseCoords(coords);
    const pinLat = Number.isFinite(Number(lat)) && String(lat).trim() !== "" ? Number(lat) : typed ? typed.lat : NaN;
    const pinLon = Number.isFinite(Number(lon)) && String(lon).trim() !== "" ? Number(lon) : typed ? typed.lon : NaN;
    const onPin = Number.isFinite(pinLat) && Number.isFinite(pinLon);
    const where = [address, city].filter(Boolean).join(", ");
    const progress2 = toastProgress("Measuring the roof from the satellite", onPin ? `Reading the buildings at ${pinLat.toFixed(5)}, ${pinLon.toFixed(5)}\u2026` : where ? `Looking up ${where}\u2026` : "Looking up the address\u2026");
    try {
      const place = onPin ? { lat: pinLat, lon: pinLon, label: `${pinLat.toFixed(5)}, ${pinLon.toFixed(5)}`, houseNumber: "", road: "", source: "typed coordinates" } : await geocodeAddress2({ address, city, postal });
      if (!place) return { ok: false, reason: "address" };
      progress2.update("Measuring the roof from the satellite", "Reading the building outline from the satellite image\u2026");
      /* Every address service that answered gets a turn: the first point that has houses on
         it wins, so a mislabelled quadrant cannot dead-end the measurement. */
      const places = [place, ...(place.alternates || [])];
      let usedPlace = place;
      let options2 = [];
      for (const cand of places) {
        options2 = await candidatesAt(cand.lat, cand.lon, {
          pitch,
          wallHeightFt,
          houseNumber: cand.houseNumber || houseNumberFrom(address),
          road: cand.road,
          ring: cand.ring,
          osmWayId: cand.osmWayId
        });
        if (options2.length) {
          usedPlace = cand;
          break;
        }
      }
      if (!options2.length) {
        /* Nothing close by: sweep a wider circle before giving up on a real outline. */
        const wide = await buildingsAt(usedPlace.lat, usedPlace.lon, { houseNumber: usedPlace.houseNumber || houseNumberFrom(address), road: usedPlace.road, radius: 260 });
        /* A building 200 m away is somebody else's house, so only outlines that reach the
           address point itself are taken from the wide sweep; otherwise the honest answer
           is the estimate below. */
        options2 = wide
          .filter((b) => Array.isArray(b.ring) && b.ring.length >= 3 && edgeDistanceM(usedPlace.lat, usedPlace.lon, b.ring) <= 45)
          .map((b) => measuredFromBuilding(b, pitch, wallHeightFt));
      }
      if (!options2.length) {
        const est = await estimatedMeasureAt(usedPlace, pitch, wallHeightFt);
        return { ok: true, place: usedPlace, chosenId: est.id, options: [est], measured: { ...est, address: [address, city].filter(Boolean).join(", ") || usedPlace.label || "" } };
      }
      /* Calgary publishes its 3D roof model by parcel. The LiDAR roof faces give the real
         slope, so the pitch on every matched roof is measured instead of left at 6/12. */
      try {
        let cpid = String(usedPlace.cpid || "");
        if (!cpid && address) cpid = await calgaryCpidFor({ address, city, lat: usedPlace.lat, lon: usedPlace.lon });
        if (cpid) {
          progress2.update("Reading the City 3D roof model", "Fitting the roof planes to measure the real pitch\u2026");
          const records = await calgary3dForCpid(cpid);
          if (records.length) {
            usedPlace = { ...usedPlace, cpid };
            options2 = options2.map((opt) => {
              const rec = calgary3dMatch(records, opt.ring);
              if (!rec) return opt;
              const next = remeasureRing(opt, opt.ring, rec.pitch);
              next.id = opt.id;
              next.kind = opt.kind;
              next.typeLabel = opt.typeLabel;
              next.distanceM = opt.distanceM;
              next.addressLabel = opt.addressLabel;
              next.source = opt.source || next.source;
              next.roofEdge = opt.roofEdge === true;
              next.overhangFt = next.overhangFt;
              next.pitch = rec.pitch;
              next.pitchBasis = `${rec.pitch}/12 measured from the City of Calgary 3D roof model`;
              next.pitchSource = "calgary-3d";
              next.roofModel = {
                structId: rec.structId,
                faces: rec.faces,
                roofHeightFt: rec.roofHeightFt,
                riseFt: rec.riseFt,
                roofFootprintSqFt: rec.roofFootprintSqFt,
                source: "City of Calgary 3D Buildings"
              };
              return next;
            });
          }
        }
      } catch {
        /* No 3D model for this parcel: keep the outline and the normal pitch setting. */
      }
      progress2.update("Measuring the roof from the satellite", "Working out the roof area, pitch and runs\u2026");
      const chosen = options2[0];
      return {
        ok: true,
        place: usedPlace,
        chosenId: chosen.id,
        options: options2,
        measured: { ...chosen, address: [address, city].filter(Boolean).join(", ") || place.label || "" }
      };
    } finally {
      progress2.done();
    }
  };
  var panelFromLookup = (option = {}) => {
    const length = Math.max(12, Number(option.lengthFt) || 0);
    /* The panel stands in for the measured roof, so its plan area is the outline with the
       eaves on it rather than the bounding box of the house. */
    const planArea = Math.max(60, Number(option.planSqFt) || (Number(option.roofSqFt) || 0) / pitchFactor2(option.pitch || 6));
    const width = Math.max(8, planArea / length);
    return { ...newRoofPanel("roofing"), shape: "rectangle", a: round1(length), b: round1(width), pitch: Number(option.pitch) || 6 };
  };

