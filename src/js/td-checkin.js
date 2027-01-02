  // files/js/td-checkin.js
  /* Tool Delivery site check-in: compare the device location with the saved
     pickup or drop-off point. Only saved route points or an exact address
     match are used for the geofence, so a coarse street lookup cannot create
     a false outside alert. Pickup release and drop-off signing need a
     check-in; outside check-ins block the signature unless the office
     overrides it. */
  var tdCheckinLatest = (req, kind) => {
    const list = req && Array.isArray(req.checkIns) ? req.checkIns : [];
    for (let i = list.length - 1; i >= 0; i -= 1) {
      if (list[i] && list[i].kind === kind) return list[i];
    }
    return null;
  };
  var tdCheckinStatusText = (c) => {
    if (!c) return "";
    if (c.inside === true) return `Inside geofence · ${Math.round(Number(c.distanceM) || 0)} m from ${c.kind === "pickup" ? "pickup" : "drop-off"}`;
    if (c.inside === false) return `Outside geofence · ${Math.round(Number(c.distanceM) || 0)} m from ${c.kind === "pickup" ? "pickup" : "drop-off"}`;
    if (c.center && c.center.precision && c.center.precision !== "exact") return "Time saved · geofence address not precise enough";
    return "Time saved · geofence address not found";
  };
  var tdCheckinGate = (req, kind, s2) => {
    const label = kind === "pickup" ? "pickup" : "drop-off";
    const officeRole = tdOfficeRole(s2);
    /* Override needs a signed-in office account. A signed-out browser with an
       office role must sign in first. */
    const office = typeof tdOfficeSignedIn === "function" ? tdOfficeSignedIn(s2) : false;
    const signInNote = officeRole && !office ? " Sign in to the office account to override this check-in." : "";
    const c = tdCheckinLatest(req, kind);
    if (!c) {
      if (office) return { ok: true, checkIn: null, override: true };
      return {
        ok: false,
        reason: `${label === "pickup" ? "Pickup" : "Drop-off"} check-in needed`,
        message: (kind === "pickup"
          ? "Use Check in at pickup on the Driver desk before the partner or buyer signs the pickup release."
          : "Use Check in at drop-off on the Driver desk before signing drop-off.") + signInNote
      };
    }
    if (c.inside === false) {
      if (office) return { ok: true, checkIn: c, override: true };
      return {
        ok: false,
        reason: `Outside ${label} geofence`,
        message: `The latest ${label} check-in was outside the ${TD_GEOFENCE_RADIUS_M} m geofence. Move inside the site area and check in again. The office was alerted.` + signInNote
      };
    }
    if (c.inside === null && kind === "pickup") {
      if (office) return { ok: true, checkIn: c, override: true };
      return {
        ok: false,
        reason: "Geofence not confirmed",
        message: "The geofence address is not precise enough to confirm the pickup check-in. Ask Tiger Striped office to sign the pickup release." + signInNote
      };
    }
    return { ok: true, checkIn: c, override: false };
  };
  var tdCheckinOverrideNote = (gate) => {
    const c = gate && gate.checkIn;
    if (!c) return "no driver check-in on file";
    const who = c.by ? ` by ${c.by}` : "";
    const when = c.at ? ` at ${c.at}` : "";
    const offline = c.offline ? " · offline" : "";
    if (c.inside === true) return `inside geofence (${Math.round(Number(c.distanceM) || 0)} m)${who}${when}${offline}`;
    if (c.inside === false) return `outside geofence (${Math.round(Number(c.distanceM) || 0)} m)${who}${when}${offline}`;
    return `saved check-in, geofence not confirmed${who}${when}${offline}`;
  };
  /* Office check-in override log: keep the latest check-in detail with the signer and time. */
  var tdCheckinRecordOverride = (req, kind, signer, gate, actionLabel = "", signedName = "", officeName = "") => {
    if (!req) return null;
    const c = gate && gate.checkIn;
    const office = String(officeName || "").trim();
    const typed = String(signedName || signer || "").trim();
    const entry = {
      id: `OVR-${req.id}-${Date.now().toString(36).toUpperCase()}`,
      kind,
      at: new Date().toISOString(),
      by: office || typed || "Office",
      signedName: typed || office || "Office",
      officeName: office,
      action: actionLabel || kind,
      note: tdCheckinOverrideNote(gate),
      checkIn: c ? {
        at: c.at || "", by: c.by || "",
        inside: c.inside === true ? true : c.inside === false ? false : null,
        distanceM: Number.isFinite(Number(c.distanceM)) ? Math.round(Number(c.distanceM)) : null,
        radiusM: Number(c.radiusM) || TD_GEOFENCE_RADIUS_M,
        offline: Boolean(c.offline)
      } : null
    };
    req.checkinOverrides = (Array.isArray(req.checkinOverrides) ? req.checkinOverrides : []).concat([entry]).slice(-40);
    return entry;
  };
  var tdCheckinDriverHtml = (req, driver) => {
    if (!req || !driver || req.driverId !== driver.id || !tdTrackRunActive(req)) return "";
    const canPickup = typeof tdCheckinStageAllowed === "function" && tdCheckinStageAllowed(req, "pickup");
    const canDrop = typeof tdCheckinStageAllowed === "function" && tdCheckinStageAllowed(req, "dropoff");
    if (!canPickup && !canDrop) return "";
    const line = (kind, label) => {
      const c = tdCheckinLatest(req, kind);
      return `<div class="td-checkin-line${c ? (c.inside === false ? " out" : c.inside === true ? " in" : "") : ""}" data-td-checkin-line="${kind}">
        <span><b>${label}</b>${c ? ` · ${esc(tdCheckinStatusText(c))} · ${esc(fmtDateTime(c.at || ""))}` : " · not checked in yet"}</span>
        ${c ? badge(c.inside === true ? "Inside" : c.inside === false ? "Outside" : "Saved", c.inside === true ? "ok" : c.inside === false ? "warn" : "muted") : ""}
      </div>`;
    };
    return `<div class="td-checkin-card" data-td-checkin-card="${esc(req.id)}" data-geofence-m="${TD_GEOFENCE_RADIUS_M}">
      <div class="td-track-head"><b>${icon("pin")}Site check-in geofence</b>${badge(`${TD_GEOFENCE_RADIUS_M} m radius`, "muted")}</div>
      <div class="tiny dim mt4">Pickup release needs an inside pickup check-in. Drop-off signing needs a drop-off check-in. Outside check-ins alert the office and block the signature unless the office overrides it. Only saved route points or an exact address match are compared.</div>
      ${line("pickup", "Pickup check-in")}
      ${line("dropoff", "Drop-off check-in")}
      <div class="btn-row mt8">
        ${canPickup ? `<button class="btn sm ghost" type="button" data-action="td-checkin" data-id="${esc(req.id)}" data-kind="pickup">${icon("pin")}Check in at pickup</button>` : ""}
        ${canDrop ? `<button class="btn sm ghost" type="button" data-action="td-checkin" data-id="${esc(req.id)}" data-kind="dropoff">${icon("pin")}Check in at drop-off</button>` : ""}
      </div>
    </div>`;
  };
  var tdCheckinRequestHtml = (req) => {
    const checks = req && Array.isArray(req.checkIns) ? req.checkIns : [];
    const overrides = req && Array.isArray(req.checkinOverrides) ? req.checkinOverrides.slice(-6) : [];
    if (!checks.length && !overrides.length) return "";
    const rows = ["pickup", "dropoff"].map((kind) => {
      const c = tdCheckinLatest(req, kind);
      if (!c) return "";
      return `<div class="td-checkin-line${c.inside === false ? " out" : c.inside === true ? " in" : ""}" data-td-checkin-log="${kind}" data-checkin-inside="${c.inside === true ? "1" : c.inside === false ? "0" : ""}">
        <span><b>${kind === "pickup" ? "Pickup check-in" : "Drop-off check-in"}</b> · ${esc(tdCheckinStatusText(c))} · ${esc(fmtDateTime(c.at || ""))}${c.by ? ` · ${esc(c.by)}` : ""}</span>
        ${badge(c.inside === true ? "Inside geofence" : c.inside === false ? "Outside geofence" : "Saved", c.inside === true ? "ok" : c.inside === false ? "warn" : "muted")}
      </div>`;
    }).join("");
    const overrideRows = overrides.map((o) => `<div class="td-checkin-line out" data-td-checkin-override="${esc(o.kind || "")}">
      <span><b>${o.kind === "pickup" ? "Pickup" : "Drop-off"} override</b> · ${esc(o.action || "Signed")} with ${esc(o.note || "check-in saved")} · ${esc(fmtDateTime(o.at || ""))}${o.by ? ` · ${esc(o.by)}` : ""}</span>
      ${badge("Office override", "warn")}
    </div>`).join("");
    return `<div class="td-checkin-log" data-td-checkin-log-card="${esc(req.id)}"><div class="tiny dim"><b>Geofence check-ins</b> · ${TD_GEOFENCE_RADIUS_M} m radius</div>${rows}${overrideRows ? `<div class="tiny dim mt4"><b>Office check-in overrides</b></div>${overrideRows}` : ""}</div>`;
  };
  /* Requesters see that a site check-in happened, without driver coordinates,
     distances or geofence state. */
  var tdCheckinSummaryHtml = (req) => {
    const checks = req && Array.isArray(req.checkIns) ? req.checkIns : [];
    if (!checks.length) return "";
    const rows = ["pickup", "dropoff"].map((kind) => {
      const c = tdCheckinLatest(req, kind);
      if (!c) return "";
      return `<div class="td-checkin-line" data-td-checkin-summary="${kind}"><span><b>${kind === "pickup" ? "Pickup check-in" : "Drop-off check-in"}</b> · ${esc(fmtDateTime(c.at || ""))}</span></div>`;
    }).join("");
    return `<div class="td-checkin-log" data-td-checkin-summary-card="${esc(req.id)}"><div class="tiny dim"><b>Site check-ins</b> · recorded</div>${rows}</div>`;
  };
  var tdCheckinCenter = async (req, kind) => {
    const route = req && req.route;
    const saved = route && route[kind];
    if (saved && Number.isFinite(Number(saved.lat)) && Number.isFinite(Number(saved.lon))) {
      const savedPrecision = String(saved.precision || "unknown").trim().toLowerCase();
      return {
        lat: Number(saved.lat), lon: Number(saved.lon), label: saved.label || "",
        precision: savedPrecision || "unknown",
        precise: savedPrecision === "exact"
      };
    }
    const address = kind === "pickup" ? req && req.pickupAddress : req && req.dropoffAddress;
    if (!address || typeof tdRouteGeocode !== "function") return null;
    const cityName = typeof tdCity === "function" ? tdCity(req.city).name : "";
    const hit = await tdRouteGeocode(address, cityName);
    if (!hit || !Number.isFinite(Number(hit.lat)) || !Number.isFinite(Number(hit.lon))) return null;
    const precision = String(hit.precision || "").toLowerCase();
    return { lat: Number(hit.lat), lon: Number(hit.lon), label: hit.label || address, precision: precision || "unknown", precise: precision === "exact" };
  };
  var tdCheckinLocate = () => new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation || typeof navigator.geolocation.getCurrentPosition !== "function") {
      reject({ code: 2, message: "Location is not available in this browser." });
      return;
    }
    try {
      navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
    } catch (err) {
      reject(err);
    }
  });
  var tdCheckinRun = async (reqId, kind, driver) => {
    if (typeof toast !== "function") return;
    if (kind !== "pickup" && kind !== "dropoff") return toast("Check-in type missing", "Use Check in at pickup or Check in at drop-off.", "warn");
    const tl = typeof tdState === "function" ? tdState() : { requests: [] };
    const req = (tl.requests || []).find((r) => r && r.id === reqId);
    if (!req) return;
    if (!driver || req.driverId !== driver.id) return toast("Not your run", "Only the assigned driver can check in on this run.", "warn");
    if (!tdTrackRunActive(req)) return toast("Run is not active", "Geofence check-in is for active driver runs only.", "warn");
    if (typeof tdCheckinStageAllowed !== "function") return toast("Check-in rules unavailable", "Reload the page and try again before checking in.", "warn");
    if (!tdCheckinStageAllowed(req, kind)) {
      return toast(
        "Check-in not open",
        kind === "pickup"
          ? "Pickup check-in is closed. Drop-off has started or pickup is already signed."
          : "Drop-off check-in is not open yet. Both pickup signatures are needed first.",
        "warn"
      );
    }
    let pos = null;
    try {
      pos = await tdCheckinLocate();
    } catch (err) {
      const code = Number(err && err.code);
      toast(code === 1 ? "Location permission needed" : "Location not available yet", code === 1 ? "Allow location for this site so the check-in can compare with the delivery geofence." : "Try Check in again when the device has a location fix.", "warn");
      return;
    }
    const lat = Number(pos && pos.coords && pos.coords.latitude);
    const lon = Number(pos && pos.coords && pos.coords.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return toast("Location not available yet", "The device did not return a valid location.", "warn");
    const center = await tdCheckinCenter(req, kind);
    let distanceM = null;
    let inside = null;
    if (center && center.precise) {
      const evaluated = tdCheckinEvaluate(lat, lon, center, TD_GEOFENCE_RADIUS_M);
      distanceM = evaluated.distanceM;
      inside = evaluated.inside;
    }
    const now = new Date().toISOString();
    const entry = {
      id: `CHK-${req.id}-${Date.now().toString(36).toUpperCase()}`,
      kind, at: now, by: driver.name || req.driverName || "Driver",
      lat: Math.round(lat * 1e6) / 1e6, lon: Math.round(lon * 1e6) / 1e6,
      accuracy: Number.isFinite(Number(pos.coords.accuracy)) ? Math.round(Number(pos.coords.accuracy) * 10) / 10 : null,
      distanceM, inside, radiusM: TD_GEOFENCE_RADIUS_M,
      center: center ? { lat: Math.round(center.lat * 1e5) / 1e5, lon: Math.round(center.lon * 1e5) / 1e5, label: center.label || "", precision: center.precision || "" } : null,
      offline: tdTrackOffline()
    };
    req.checkIns = (Array.isArray(req.checkIns) ? req.checkIns : []).concat([entry]).slice(-40);
    const nearText = kind === "pickup" ? "pickup" : "drop-off";
    if (typeof addAudit === "function") {
      addAudit({ action: `Tool delivery driver checked in at ${nearText}`, subject: req.id, outcome: `${entry.by} · ${inside === true ? `inside geofence (${Math.round(distanceM)} m)` : inside === false ? `outside geofence (${Math.round(distanceM)} m, radius ${TD_GEOFENCE_RADIUS_M} m)` : center ? `time saved, geofence address not precise enough (${center.precision || "unknown"})` : "time saved, geofence address not found"}${entry.offline ? " · offline" : ""}` }); }
    if (inside === false && typeof addAlert === "function") {
      addAlert({
        tone: "warn",
        title: `Tool delivery driver outside ${nearText} geofence · ${req.id}`,
        body: `${entry.by} checked in ${Math.round(distanceM)} m from the ${nearText} address (${kind === "pickup" ? req.pickupAddress : req.dropoffAddress}). The geofence radius is ${TD_GEOFENCE_RADIUS_M} m.${entry.offline ? " Saved offline on the driver device." : ""}`,
        icon: "alert",
        link: "#/tool-delivery",
        roles: TD_OFFICE_ROLES,
        driverId: req.driverId || ""
      });
    }
    if (typeof save === "function") save();
    if (inside === true) toast(`Checked in at ${nearText}`, `${req.id} · inside the ${TD_GEOFENCE_RADIUS_M} m geofence (${Math.round(distanceM)} m from the address)`, "ok");
    else if (inside === false) toast(`Outside ${nearText} geofence`, `${req.id} · ${Math.round(distanceM)} m from the address · outside the ${TD_GEOFENCE_RADIUS_M} m geofence · office alerted`, "warn");
    else toast("Check-in time saved", `${req.id} · ${center ? "geofence address is not precise enough to compare" : "geofence address not found"}, so the location could not be compared`, "info");
  };
