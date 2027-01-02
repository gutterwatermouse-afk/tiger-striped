  // files/js/atlas-ai.js
  /* Atlas: online deep search, address and satellite lookup, memory notes and
     drawing edits for 3D Roof Studio and work-order blueprints. The browser sends
     the request; search, page reads and model keys stay on the server. */

  var ATLAS_ASSISTANTS = [
    { id: "web", name: "Web scout", hint: "Live search and top pages" },
    { id: "maps", name: "Maps & satellite", hint: "Address, latitude, longitude, imagery" },
    { id: "drafter", name: "3D drafter", hint: "Edits 3D Roof Studio and blueprint" },
    { id: "workorder", name: "Work-order drafter", hint: "Edits job blueprint and 3D drawing" },
    { id: "memory", name: "Memory keeper", hint: "Remembers notes and earlier turns" }
  ];
  var ATLAS_3D_CHIPS = [
    "Set pitch to 9/12",
    "Make it a hip roof",
    "Make the plan L-shaped",
    "Use charcoal metal",
    "Lean the ridge 2 ft east"
  ];
  var ATLAS_WO_CHIPS = [
    "Change pitch to 8/12",
    "Make it a hip roof",
    "Rotate 15 degrees",
    "Enlarge 5%",
    "Move roof 2 ft north"
  ];
  var atlasPrefsKeyNow = "";
  var atlasPrefsState = { assistants: ATLAS_ASSISTANTS.map((a) => a.id), notes: [] };

  function atlasStorageKey() {
    const role = typeof askRoleNow === "function" ? askRoleNow() : "worker";
    const account = typeof askAccountKey === "function" ? askAccountKey() : "guest";
    return `tsf-atlas-prefs-v1:${account}:${role}`;
  }
  function atlasCleanPrefs(loaded) {
    const ids = ATLAS_ASSISTANTS.map((a) => a.id);
    const picked = loaded && Array.isArray(loaded.assistants) ? loaded.assistants.filter((id) => ids.includes(id)) : ids;
    const notes = loaded && Array.isArray(loaded.notes)
      ? loaded.notes
        .map((note) => (typeof note === "string" ? { text: note, at: "" } : note))
        .filter((note) => note && typeof note.text === "string" && note.text.trim())
        .map((note) => ({ text: note.text.trim().slice(0, 240), at: String(note.at || "") }))
        .slice(-20)
      : [];
    return { assistants: picked.length ? picked : ids, notes };
  }
  function atlasLoadPrefs() {
    const key = atlasStorageKey();
    if (key === atlasPrefsKeyNow) return atlasPrefsState;
    atlasPrefsKeyNow = key;
    let loaded = null;
    try {
      const raw = localStorage.getItem(key);
      loaded = raw ? JSON.parse(raw) : null;
    } catch (err) {
      loaded = null;
    }
    atlasPrefsState = atlasCleanPrefs(loaded);
    return atlasPrefsState;
  }
  function atlasSavePrefs() {
    try { localStorage.setItem(atlasStorageKey(), JSON.stringify(atlasPrefsState)); } catch (err) { /* in-memory still works */ }
    if (typeof accountDataPut === "function") accountDataPut("atlas.prefs", atlasPrefsState);
  }
  function atlasApplyServerPrefs(value) {
    const key = atlasStorageKey();
    atlasPrefsState = atlasCleanPrefs(value);
    atlasPrefsKeyNow = key;
    try { localStorage.setItem(key, JSON.stringify(atlasPrefsState)); } catch (err) { /* in-memory still works */ }
  }
  if (typeof accountDataRegister === "function") {
    accountDataRegister("atlas.prefs", {
      apply: atlasApplyServerPrefs,
      read: () => {
        try {
          const raw = localStorage.getItem(atlasStorageKey());
          if (!raw) return null;
          const parsed = JSON.parse(raw);
          return parsed && typeof parsed === "object" ? parsed : null;
        } catch (err) {
          return null;
        }
      },
    });
  }
  function atlasNotes() {
    return atlasLoadPrefs().notes.map((note) => note.text);
  }
  function atlasRememberNote(text) {
    const clean = String(text || "").replace(/\s+/g, " ").trim().slice(0, 240);
    if (!clean) return false;
    const prefs = atlasLoadPrefs();
    if (!prefs.notes.some((note) => note.text.toLowerCase() === clean.toLowerCase())) {
      prefs.notes.push({ text: clean, at: new Date().toISOString() });
      if (prefs.notes.length > 20) prefs.notes = prefs.notes.slice(-20);
      atlasSavePrefs();
    }
    return true;
  }
  function atlasClearNotes() {
    atlasLoadPrefs().notes = [];
    atlasSavePrefs();
  }
  function atlasRememberIntent(question) {
    const m = String(question || "").trim().match(/^(?:please\s+)?remember(?:\s+that)?[\s:,]+(.+)$/i);
    return m && m[1].trim().length > 1 ? m[1].trim() : "";
  }
  function atlasRecallIntent(question) {
    return /^(?:what do you remember|what have you remembered|what did you remember|show (?:me )?(?:your |what you )?remember|recall)\b/i.test(String(question || "").trim());
  }
  function atlasRecallHtml() {
    const notes = atlasLoadPrefs().notes;
    const lines = [];
    if (notes.length) {
      lines.push("Here is what I remember on this account:");
      notes.slice().reverse().forEach((note) => lines.push(`- ${note.text}`));
    } else {
      lines.push("I do not have any saved memory notes yet. Say \"Remember that ...\" and I will keep it for this account.");
    }
    const turns = typeof askHistory !== "undefined" && Array.isArray(askHistory) ? askHistory.length : 0;
    if (turns) lines.push(`I also hold this chat's last ${turns} earlier question${turns === 1 ? "" : "s"}.`);
    return lines.join("\n");
  }
  function atlasTeamBarHtml() {
    const prefs = atlasLoadPrefs();
    const on = new Set(prefs.assistants);
    return `<div class="atlas-team" role="group" aria-label="Atlas specialist team">
      <div class="atlas-team-head"><b>Specialist team</b><span>Switch abilities on or off</span></div>
      <div class="atlas-team-list">${ATLAS_ASSISTANTS.map((a) => {
        const active = on.has(a.id);
        return `<button class="atlas-team-chip${active ? " on" : ""}" type="button" data-atlas-assistant="${a.id}" aria-pressed="${active ? "true" : "false"}" title="${esc(a.hint)}"><span class="atlas-dot"></span>${esc(a.name)}</button>`;
      }).join("")}</div>
    </div>`;
  }
  function atlasToggleAssistant(id, el) {
    if (!ATLAS_ASSISTANTS.some((a) => a.id === id)) return;
    const prefs = atlasLoadPrefs();
    const has = prefs.assistants.includes(id);
    if (has && prefs.assistants.length === 1) {
      if (typeof toast === "function") toast("Atlas team", "Keep at least one specialist switched on.", "info");
      return;
    }
    prefs.assistants = has ? prefs.assistants.filter((x) => x !== id) : [...prefs.assistants, id];
    atlasSavePrefs();
    document.querySelectorAll(`[data-atlas-assistant="${id}"]`).forEach((btn) => {
      const active = !has;
      btn.classList.toggle("on", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
    if (el && typeof toast === "function") {
      const name = ATLAS_ASSISTANTS.find((a) => a.id === id).name;
      toast("Atlas team", `${name} is ${has ? "off" : "on"} for the next answer.`, "info");
    }
  }

  function atlasWorkOrderForRoute() {
    let route = "";
    let param = "";
    try {
      if (typeof parseHash === "function") {
        const h = parseHash();
        route = h.route || "";
        param = h.param || "";
      } else {
        const parts = String(location.hash || "").replace(/^#\/?/, "").split("?")[0].split("/");
        route = parts[0] || "";
        param = parts[1] || "";
      }
    } catch (err) {
      return null;
    }
    if (!["job", "roof-photo", "measure-roof", "job-chat"].includes(route) || !param) return null;
    try { return typeof workOrderById === "function" ? workOrderById(param) : null; } catch (err) { return null; }
  }
  function atlasDetectMode(question) {
    const q = String(question || "").trim();
    const route = typeof parseHash === "function" ? parseHash().route : "";
    const researchCue = /\b(search|look up|online|sources?|code|why|explain|research|best practice|tel me about|tell me about|what is|how do|how to|who|when|show me)\b/i.test(q);
    const adjust = /^(?:please\s+)?(?:set|change|make|turn|convert|switch|add|remove|rotate|scale|enlarge|shrink|move|shift|raise|lower|lift|lean|adjust|redraw|update|redo|fix|widen|shorten)\b/i.test(q)
      || /\b(this roof design|the roof design|this 3d|the 3d model|3d drawing|roof blueprint|work order drawing|this blueprint|the blueprint)\b/i.test(q);
    if (adjust && !researchCue) {
      if (route === "roof3d") return { mode: "draw3d" };
      const w = atlasWorkOrderForRoute();
      if (w) return { mode: "workorder", wo: w };
    }
    return { mode: "research" };
  }
  function atlasDesignContext() {
    try { return typeof r3Current === "function" ? r3Clone(r3Current()) : null; } catch (err) { return null; }
  }
  function atlasWorkOrderContext(w) {
    if (!w) return null;
    const outline = w.roofOutline && typeof w.roofOutline === "object" ? w.roofOutline : {};
    return {
      id: w.id || "",
      address: w.address || "",
      pitch: Number(w.pitch || outline.pitch) || 6,
      roofType: w.roofType || outline.roofType || "gable",
      overhangFt: Number.isFinite(Number(outline.overhangFt)) ? Number(outline.overhangFt) : 1.5,
      ring: Array.isArray(outline.ring) ? outline.ring.slice(0, 80).map((p) => ({ lat: Number(p.lat), lon: Number(p.lon) })) : []
    };
  }
  function atlasBuildPayload(question, mode, wo) {
    const prefs = atlasLoadPrefs();
    const body = {
      question: String(question || ""),
      mode: mode || "research",
      role: typeof askRoleNow === "function" ? askRoleNow() : "worker",
      route: typeof askRouteNow === "function" ? askRouteNow() : (typeof parseHash === "function" ? parseHash().route : ""),
      deep: true,
      assistants: prefs.assistants.slice(),
      memory: prefs.notes.map((note) => note.text),
      history: typeof askHistory !== "undefined" && Array.isArray(askHistory) ? askHistory.slice(-6) : []
    };
    if (body.mode === "draw3d") body.context = { design: atlasDesignContext() };
    if (body.mode === "workorder") body.context = { workOrder: atlasWorkOrderContext(wo) };
    return body;
  }
  async function atlasApi(payload, timeoutMs = 42000) {
    if (typeof fetch !== "function") throw new Error("This browser cannot reach Atlas.");
    const stop = typeof AbortController === "function" ? new AbortController() : null;
    const timer = stop ? setTimeout(() => stop.abort(), timeoutMs) : null;
    try {
      const res = await fetch("./api/atlas", {
        method: "POST",
        headers: { "content-type": "application/json" },
        signal: stop ? stop.signal : undefined,
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || !data.ok) {
        const message = data && (data.error === "rate-limited" || res.status === 429)
          ? "Atlas is busy right now. Wait a moment and ask again."
          : res.status === 401
            ? "Atlas needs a signed-in session. Sign in again and ask once more."
            : (data && data.error) || "Atlas could not finish that request.";
        throw new Error(message);
      }
      return data;
    } catch (err) {
      if (err && err.name === "AbortError") throw new Error("Atlas took too long. Try a shorter question or ask again.");
      throw err;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function atlasLines(text) {
    return String(text || "").split(/\n+/).map((line) => line.trim()).filter(Boolean);
  }
  function atlasGeoHtml(geo) {
    if (!geo || !Number.isFinite(Number(geo.lat)) || !Number.isFinite(Number(geo.lon))) return "";
    const lat = Number(geo.lat);
    const lon = Number(geo.lon);
    return `<div class="atlas-geo">
      <div class="atlas-geo-pic">${geo.tileUrl ? `<img src="${esc(geo.tileUrl)}" alt="Satellite view at ${lat}, ${lon}" loading="lazy" decoding="async">` : ""}</div>
      <div class="atlas-geo-copy">
        <div class="atlas-geo-kicker">Location &amp; satellite</div>
        <b>${esc(geo.address || "Coordinate pin")}</b>
        <span class="mono">${lat.toFixed(6)}, ${lon.toFixed(6)}</span>
        <div class="atlas-geo-links">
          <a href="${esc(geo.osmUrl || `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=19/${lat}/${lon}`)}" target="_blank" rel="noopener">OpenStreetMap</a>
          <a href="${esc(geo.imageryUrl || "#")}" target="_blank" rel="noopener">Esri imagery</a>
          ${geo.source ? `<span class="tiny dim">${esc(geo.source)}</span>` : ""}
        </div>
      </div>
    </div>`;
  }
  function atlasSourceDate(date) {
    const raw = String(date || "").trim();
    if (!raw) return "Date not stated";
    const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (m) {
      const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      return `${months[Number(m[2]) - 1] || m[2]} ${Number(m[3])}, ${m[1]}`;
    }
    return raw;
  }
  function atlasSourcesHtml(sources) {
    if (!Array.isArray(sources) || !sources.length) return "";
    const rows = sources.map((s) => {
      const type = s.sourceType || "web";
      const typeLabel = s.sourceLabel || (type === "encyclopedia" ? "Encyclopedia" : type === "manual" ? "Manufacturer manual" : "Web source");
      const confidence = s.confidence || "Low";
      const score = Number(s.confidenceScore) || 0;
      const meta = [];
      if (s.host) meta.push(esc(s.host) + (s.engine ? ` · ${esc(s.engine)}` : ""));
      meta.push(`<span class="atlas-source-tag ${esc(type)}">${esc(typeLabel)}</span>`);
      meta.push(`Date: ${esc(atlasSourceDate(s.date))}`);
      meta.push(`<span class="atlas-source-confidence ${esc(String(confidence).toLowerCase())}" title="${esc(confidence + " confidence" + (score ? ` (${score}%)` : ""))}">Confidence: ${esc(confidence)}</span>`);
      return `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title || s.host || "Source")}</a> <span class="atlas-source-meta">${meta.join(" · ")}</span></li>`;
    }).join("");
    return `<div class="atlas-sources">
      <b>Sources</b>
      <ol>${rows}</ol>
    </div>`;
  }
  function atlasAnswerHtml(data, opts = {}) {
    if (!data) return "";
    const lines = atlasLines(data.answer);
    const dids = Array.isArray(data.assistants) && data.assistants.length
      ? `<div class="atlas-dids">${data.assistants.map((a) => `<span class="atlas-did"><b>${esc(a.name)}</b>${a.did ? ` ${esc(a.did)}` : ""}</span>`).join("")}</div>`
      : "";
    const modelLine = opts.showModel && data.model
      ? `<div class="ask-model tiny dim">${esc(data.label || data.model)}${data.keyless ? " · keyless" : ""}${data.provider && data.provider !== "local" ? ` · ${esc(data.provider)}` : ""}</div>`
      : "";
    const docs = Array.isArray(data.docs) && data.docs.length && !(data.sources && data.sources.length)
      ? `<div class="atlas-docs"><b>How to use it</b><ul>${data.docs.map((d) => `<li>${esc(d)}</li>`).join("")}</ul></div>`
      : "";
    return `<article class="ask-answer ask-ai atlas-answer">
      <div class="ask-path">Atlas · ${data.mode === "draw3d" ? "3D drawing" : data.mode === "workorder" ? "work-order drawing" : data.mode === "satellite" ? "map & satellite" : "deep research"}</div>
      ${modelLine}
      ${lines.map((line) => `<p class="ask-what">${esc(line)}</p>`).join("")}
      ${atlasGeoHtml(data.geo)}
      ${dids}
      ${atlasSourcesHtml(data.sources)}
      ${docs}
    </article>`;
  }
  function atlasInlineStatusHtml(data) {
    return atlasAnswerHtml(data, { showModel: false });
  }
  function atlasErrorHtml(message) {
    return `<p class="ask-note ask-ai-error" role="alert">${esc(message)}</p>`;
  }

  /* ---------- 3D Roof Studio card ---------- */
  function atlas3dCardHtml() {
    const can = typeof r3dCanEdit === "function" ? r3dCanEdit() : true;
    if (!can) return "";
    return `<div class="atlas-box r3d-atlas" data-atlas-kind="3d">
      <div class="atlas-box-head">
        <span class="atlas-mark" aria-hidden="true">A</span>
        <div class="atlas-box-title"><b>Atlas AI roof drafter</b><span>Searches live sources, remembers, and edits this model and blueprint.</span></div>
      </div>
      <div class="atlas-box-row">
        <input id="atlas-r3d-input" class="input" type="text" maxlength="500" autocomplete="off" spellcheck="false" placeholder="Tell Atlas: set pitch to 9/12 and make it a gable" aria-label="Ask Atlas to change the 3D roof">
        <button class="btn primary sm" type="button" data-atlas-3d-send>Adjust</button>
      </div>
      <div class="atlas-box-chips">${ATLAS_3D_CHIPS.map((q) => `<button class="atlas-mini-chip" type="button" data-atlas-3d-q="${esc(q)}">${esc(q)}</button>`).join("")}</div>
      <div class="atlas-status" data-atlas-status="3d" role="status" aria-live="polite"></div>
      <div class="atlas-box-foot">Ask for pitch, roof form, wall height, overhang, ridge lean, materials or footprint shape. Changes save to this workspace and redraw the 3D view, takeoff and blueprint.</div>
    </div>`;
  }
  function atlasWoCardHtml(w) {
    if (!w) return "";
    const can = typeof get === "function" && ["admin", "sales", "contractor", "worker"].includes((get() || {}).role);
    if (!can) return "";
    const pitch = Number(w.pitch || w.roofOutline?.pitch) || 6;
    return `<div class="atlas-box atlas-wo" data-atlas-kind="wo" data-atlas-wo="${esc(w.id)}">
      <div class="atlas-box-head">
        <span class="atlas-mark" aria-hidden="true">A</span>
        <div class="atlas-box-title"><b>Atlas AI drawing editor</b><span>${esc(w.id)} · ${esc(pitch)}/12 pitch · ask Atlas to redraw the blueprint and 3D roof.</span></div>
      </div>
      <div class="atlas-box-row">
        <input class="input" type="text" maxlength="500" autocomplete="off" spellcheck="false" data-atlas-wo-input="${esc(w.id)}" placeholder="Tell Atlas: make it a hip roof, rotate 15 degrees, enlarge 5%" aria-label="Ask Atlas to change the work-order roof drawing">
        <button class="btn primary sm" type="button" data-atlas-wo-send="${esc(w.id)}">Adjust</button>
      </div>
      <div class="atlas-box-chips">${ATLAS_WO_CHIPS.map((q) => `<button class="atlas-mini-chip" type="button" data-atlas-wo-q="${esc(q)}">${esc(q)}</button>`).join("")}</div>
      <div class="atlas-status" data-atlas-status="wo" role="status" aria-live="polite"></div>
      <div class="atlas-box-foot">Changes update the measured outline, roof quantities and both drawings. Every edit is written to the job audit trail.</div>
    </div>`;
  }
  function atlasSetStatus(kind, html) {
    const paint = () => {
      const host = document.querySelector(`[data-atlas-status="${kind}"]`);
      if (host) { host.innerHTML = html; return true; }
      return false;
    };
    if (!paint()) requestAnimationFrame(() => paint());
  }
  function atlasSetBusy(kind, busy) {
    const box = document.querySelector(`.atlas-box[data-atlas-kind="${kind}"]`);
    if (!box) return;
    box.classList.toggle("is-busy", busy);
    box.querySelectorAll("input, button").forEach((el) => { el.disabled = busy; });
  }

  function atlasApply3d(patch) {
    if (!patch || typeof patch !== "object" || typeof r3Current !== "function") return false;
    const allowed = ["name", "cell", "cells", "form", "twoPitch", "pitch", "lowerPitch", "breakRun", "overhang", "wallHeight", "wallStyle", "wallColor", "ridgeAxis", "shedHigh", "ridgeLift", "ridgeShiftX", "ridgeShiftZ", "material", "mood"];
    const keys = Object.keys(patch).filter((key) => allowed.includes(key));
    if (!keys.length) return false;
    const d = r3Clone(r3Current());
    keys.forEach((key) => {
      if (key === "cells") {
        if (Array.isArray(patch.cells) && patch.cells.length) {
          const clean = [...new Set(patch.cells.map((v) => String(v)).filter((v) => /^\d+,\d+$/.test(v)))].slice(0, 140);
          if (clean.length) d.cells = clean;
        }
        return;
      }
      d[key] = patch[key];
    });
    const next = r3NormDesign(d);
    if (patch.cells) next.preset = "custom";
    next.updatedAt = new Date().toISOString();
    const st = r3Store();
    st.current = next;
    r3dUI.sheet = false;
    r3dSaveNow();
    r3dResetCamera();
    if (typeof render === "function" && parseHash().route === "roof3d") render();
    if (typeof toast === "function") toast("Atlas changed the roof", `${next.name} · ${r3FormLabel(next)} · saved to this workspace.`, "ok");
    return true;
  }

  function atlasApplyWorkorder(w, patch) {
    if (!w || !patch || typeof patch !== "object") return false;
    const oldOutline = w.roofOutline && typeof w.roofOutline === "object" ? { ...w.roofOutline } : {};
    const oldPitch = Number(w.pitch || oldOutline.pitch) || 6;
    const oldType = w.roofType || oldOutline.roofType || "gable";
    const pitch = Number.isFinite(Number(patch.pitch)) ? Math.max(2, Math.min(24, Number(patch.pitch))) : oldPitch;
    const roofType = ["gable", "hip", "pyramid", "shed", "flat"].includes(patch.roofType) ? patch.roofType : oldType;
    const overhangFt = Number.isFinite(Number(patch.overhangFt)) ? Math.max(0, Math.min(4, Number(patch.overhangFt))) : (Number.isFinite(Number(oldOutline.overhangFt)) ? Number(oldOutline.overhangFt) : 1.5);
    const oldRing = Array.isArray(oldOutline.ring) ? oldOutline.ring : [];
    let ring = oldRing.map((p) => ({ lat: Number(p.lat), lon: Number(p.lon) })).filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon));
    const rotate = Number(patch.rotateDeg);
    const scale = Number(patch.scalePct);
    const moveNorth = Number(patch.moveNorthFt) || 0;
    const moveEast = Number(patch.moveEastFt) || 0;
    const hasTransform = Number.isFinite(rotate) || Number.isFinite(scale) || moveNorth || moveEast;
    if (ring.length >= 3 && hasTransform) {
      const lat0 = ring.reduce((sum, p) => sum + p.lat, 0) / ring.length;
      const lon0 = ring.reduce((sum, p) => sum + p.lon, 0) / ring.length;
      const ftLat = 364000;
      const ftLon = Math.max(1, 364000 * Math.cos(lat0 * Math.PI / 180));
      const cos = Math.cos((Number.isFinite(rotate) ? rotate : 0) * Math.PI / 180);
      const sin = Math.sin((Number.isFinite(rotate) ? rotate : 0) * Math.PI / 180);
      const factor = Number.isFinite(scale) ? Math.max(0.5, Math.min(2, scale)) : 1;
      ring = ring.map((p) => {
        let x = (p.lon - lon0) * ftLon;
        let y = (p.lat - lat0) * ftLat;
        x *= factor;
        y *= factor;
        if (Number.isFinite(rotate)) {
          const nx = x * cos + y * sin;
          const ny = -x * sin + y * cos;
          x = nx;
          y = ny;
        }
        x += moveEast;
        y += moveNorth;
        return { lat: lat0 + y / ftLat, lon: lon0 + x / ftLon };
      });
    }
    let geo = null;
    if (ring.length >= 3 && typeof rpRoofGeometry === "function") {
      try { geo = rpRoofGeometry(ring, { pitch, roofType, overhangFt }); } catch (err) { geo = null; }
    }
    const now = new Date().toISOString();
    const outline = {
      ...oldOutline,
      ring: ring.length >= 3 ? ring : oldOutline.ring,
      pitch,
      roofType,
      overhangFt,
      measuredAt: now,
      source: "atlas",
      typeLabel: oldOutline.typeLabel || roofType
    };
    let nextArea = Number(w.areaSqft) || Number(oldOutline.roofSqFt) || 0;
    if (geo && geo.ok) {
      const area = Math.round(Number(geo.roofSqFt) || 0);
      outline.planSqFt = Math.round(Number(geo.planSqFt) || 0);
      outline.roofSqFt = area;
      outline.squares = Math.round(area / 100 * 100) / 100;
      outline.footprintSqFt = typeof rpAreaFt === "function" ? Math.round(Number(rpAreaFt(geo.footprint)) || Number(geo.planSqFt) || 0) : Math.round(Number(geo.planSqFt) || 0);
      outline.ridgeLF = Number(geo.runs && geo.runs.ridgeLF) || 0;
      outline.hipLF = Number(geo.runs && geo.runs.hipLF) || 0;
      outline.valleyLF = Number(geo.runs && geo.runs.valleyLF) || 0;
      outline.eavesLF = Number(geo.runs && geo.runs.eavesLF) || 0;
      outline.rakesLF = Number(geo.runs && geo.runs.rakesLF) || 0;
      if (ring.length >= 3) {
        const cLat = ring.reduce((sum, p) => sum + p.lat, 0) / ring.length;
        const cLon = ring.reduce((sum, p) => sum + p.lon, 0) / ring.length;
        if (outline.lat != null) outline.lat = cLat;
        if (outline.lon != null) outline.lon = cLon;
      }
      nextArea = area;
      w.runs = { ...(w.runs || {}), ridgeLF: outline.ridgeLF, hipLF: outline.hipLF, valleyLF: outline.valleyLF, eavesLF: outline.eavesLF, rakesLF: outline.rakesLF };
    } else if (pitch !== oldPitch && nextArea > 0) {
      const oldFactor = Math.hypot(1, oldPitch / 12);
      const newFactor = Math.hypot(1, pitch / 12);
      nextArea = Math.round(nextArea * (newFactor / oldFactor));
      outline.roofSqFt = nextArea;
      outline.squares = Math.round(nextArea / 100 * 100) / 100;
    }
    w.roofOutline = outline;
    w.pitch = pitch;
    w.roofType = roofType;
    if (nextArea > 0) w.areaSqft = nextArea;
    if (typeof roofDetails === "function" && nextArea > 0) {
      try { w.details = roofDetails(nextArea, Math.round(Number(outline.footprintSqFt) || 0)); } catch (err) {}
    }
    delete w.roof;
    if (typeof applyTakeoff === "function") {
      try { applyTakeoff(w); } catch (err) {}
    }
    const bits = [];
    if (patch.pitch != null) bits.push(`pitch ${pitch}/12`);
    if (patch.roofType) bits.push(`${roofType} roof`);
    if (patch.overhangFt != null) bits.push(`overhang ${overhangFt} ft`);
    if (Number.isFinite(rotate)) bits.push(`rotated ${rotate}°`);
    if (Number.isFinite(scale)) bits.push(`scaled ${Math.round(scale * 100)}%`);
    if (moveNorth) bits.push(`moved ${Math.abs(moveNorth)} ft ${moveNorth > 0 ? "north" : "south"}`);
    if (moveEast) bits.push(`moved ${Math.abs(moveEast)} ft ${moveEast > 0 ? "east" : "west"}`);
    if (typeof addAudit === "function") {
      addAudit({ action: "Atlas adjusted work-order drawing", subject: w.id, outcome: `${bits.join(" · ") || "drawing updated"} · ${pitch}/12 · ${roofType} · ${Math.round(nextArea)} sq ft` });
    }
    if (typeof save === "function") save();
    if (typeof render === "function") render();
    if (typeof toast === "function") {
      toast("Atlas changed the drawing", `${w.id} · ${bits.join(" · ") || "drawing updated"} · ${pitch}/12 · ${Math.round(nextArea)} sq ft.`, "ok");
    }
    return true;
  }

  async function atlasRun3d(question) {
    const q = String(question || "").trim();
    if (q.length < 2) {
      if (typeof toast === "function") toast("Atlas", "Type what you want changed on the roof, or tap a suggestion.", "info");
      return;
    }
    const input = document.getElementById("atlas-r3d-input");
    if (input) input.value = q;
    atlasSetBusy("3d", true);
    atlasSetStatus("3d", `<div class="atlas-wait"><i class="reno-dots"><em></em><em></em><em></em></i> Atlas is redrawing the 3D roof…</div>`);
    try {
      const data = await atlasApi(atlasBuildPayload(q, "draw3d"));
      if (data.patch) atlasApply3d(data.patch);
      atlasSetStatus("3d", atlasInlineStatusHtml(data));
    } catch (err) {
      atlasSetStatus("3d", atlasErrorHtml(err.message || "Atlas could not change the roof."));
      if (typeof toast === "function") toast("Atlas could not change the roof", err.message || "Try again.", "warn");
    } finally {
      atlasSetBusy("3d", false);
    }
  }
  async function atlasRunWorkorder(w, question) {
    const q = String(question || "").trim();
    if (!w) {
      if (typeof toast === "function") toast("Atlas", "Open the work order again and ask once more.", "warn");
      return;
    }
    if (q.length < 2) {
      if (typeof toast === "function") toast("Atlas", "Type what you want changed on the drawing, or tap a suggestion.", "info");
      return;
    }
    const box = document.querySelector(`.atlas-box[data-atlas-wo="${w.id}"]`);
    const input = box ? box.querySelector("input") : null;
    if (input) input.value = q;
    atlasSetBusy("wo", true);
    atlasSetStatus("wo", `<div class="atlas-wait"><i class="reno-dots"><em></em><em></em><em></em></i> Atlas is redrawing the work-order blueprint…</div>`);
    try {
      const data = await atlasApi(atlasBuildPayload(q, "workorder", w));
      if (data.patch) atlasApplyWorkorder(w, data.patch);
      atlasSetStatus("wo", atlasInlineStatusHtml(data));
    } catch (err) {
      atlasSetStatus("wo", atlasErrorHtml(err.message || "Atlas could not change the drawing."));
      if (typeof toast === "function") toast("Atlas could not change the drawing", err.message || "Try again.", "warn");
    } finally {
      atlasSetBusy("wo", false);
    }
  }

  /* ---------- delegated controls for the AI drawing cards ---------- */
  document.addEventListener("click", (e) => {
    const t = e.target;
    if (!t || !t.closest) return;
    const team = t.closest("[data-atlas-assistant]");
    if (team) {
      e.preventDefault();
      e.stopPropagation();
      atlasToggleAssistant(team.getAttribute("data-atlas-assistant"), team);
      return;
    }
    const chip3d = t.closest("[data-atlas-3d-q]");
    if (chip3d) {
      e.preventDefault();
      e.stopPropagation();
      atlasRun3d(chip3d.getAttribute("data-atlas-3d-q"));
      return;
    }
    const send3d = t.closest("[data-atlas-3d-send]");
    if (send3d) {
      e.preventDefault();
      e.stopPropagation();
      const input = document.getElementById("atlas-r3d-input");
      atlasRun3d(input ? input.value : "");
      return;
    }
    const chipWo = t.closest("[data-atlas-wo-q]");
    if (chipWo) {
      e.preventDefault();
      e.stopPropagation();
      const box = chipWo.closest(".atlas-wo");
      const wo = box ? box.getAttribute("data-atlas-wo") : "";
      const w = typeof workOrderById === "function" ? workOrderById(wo) : null;
      atlasRunWorkorder(w, chipWo.getAttribute("data-atlas-wo-q"));
      return;
    }
    const sendWo = t.closest("[data-atlas-wo-send]");
    if (sendWo) {
      e.preventDefault();
      e.stopPropagation();
      const box = sendWo.closest(".atlas-wo");
      const id = sendWo.getAttribute("data-atlas-wo-send") || (box && box.getAttribute("data-atlas-wo")) || "";
      const w = typeof workOrderById === "function" ? workOrderById(id) : null;
      const input = box ? box.querySelector("input") : null;
      atlasRunWorkorder(w, input ? input.value : "");
      return;
    }
  }, true);

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    const t = e.target;
    if (!t || !t.getAttribute) return;
    if (t.id === "atlas-r3d-input") {
      e.preventDefault();
      e.stopPropagation();
      atlasRun3d(t.value);
      return;
    }
    const woId = t.getAttribute("data-atlas-wo-input");
    if (woId) {
      e.preventDefault();
      e.stopPropagation();
      const w = typeof workOrderById === "function" ? workOrderById(woId) : null;
      atlasRunWorkorder(w, t.value);
    }
  }, true);

  /* A satellite tile that fails to load hides its picture box instead of showing a broken icon. */
  document.addEventListener("error", (e) => {
    const t = e.target;
    if (t && t.matches && t.matches(".atlas-geo img")) {
      const pic = t.closest(".atlas-geo-pic");
      if (pic) pic.classList.add("atlas-geo-failed");
    }
  }, true);
