  // files/js/td-track.js
  /* Tool Delivery driver tracking. A driver switches tracking on for an active
     run. The browser shares vehicle location points on this device; each point
     and the km driven are saved onto the request trip so they keep working with
     no service and sync when service returns. The office sees the latest point
     and km driven on Tool Delivery and on the Job map. A 20 second watchdog
     asks for a location fix while the run is active, so a still phone keeps
     saving heartbeat points and stop detection still fires. */
  var tdTrackWatchId = null;
  var tdTrackWatchReq = "";
  var tdTrackWatchdogId = null;
  var tdTrackWatchdogReq = "";
  var tdTrackErrAt = 0;
  var tdTrackOffline = () => Boolean((typeof noServiceOn === "function" && noServiceOn()) || (typeof navigator !== "undefined" && navigator.onLine === false));
  var tdTrackRunActive = (req) => Boolean(req && req.driverId && typeof tdReqStatus === "function" && !["Completed", "Cancelled"].includes(tdReqStatus(req)));
  var tdTrackActiveRuns = () => {
    const tl = typeof tdState === "function" ? tdState() : { requests: [] };
    return (tl.requests || []).filter((r) => tdTrackRunActive(r));
  };
  var tdTrackOfficeMap = (s2 = typeof get === "function" ? get() : {}) => {
    const tl = typeof tdState === "function" ? tdState() : { requests: [], applications: [] };
    const apps = tl.applications || [];
    const pins = [];
    const routes = [];
    tdTrackActiveRuns().forEach((req) => {
      const visible = typeof tdCanSeePreciseTrip === "function" ? tdCanSeePreciseTrip(req, s2) : tdOfficeRole(s2);
      if (!visible) return;
      const trip = req.trip;
      const last = tdTripLatest(trip);
      if (!trip || trip.status !== "active" || !last) return;
      const app = apps.find((a) => a && a.id === req.driverId) || {};
      const name = String(trip.driverName || app.name || req.driverName || "Driver");
      const vehicle = String(trip.vehicle || app.vehicle || "");
      const id = `td-driver-${req.id}`;
      const kmText = tdTrackKmText(trip.kmDriven);
      const pointText = tdTrackPointText(last);
      const timeText = fmtDateTime(last.at || trip.lastAt || "");
      const tracking = {
        requestId: req.id, driverName: name, vehicle, plate: trip.plate || app.plate || "",
        kmText, pointText, timeText, pointCount: Array.isArray(trip.points) ? trip.points.length : 0,
        status: trip.status, offline: Boolean(trip.lastOffline)
      };
      pins.push({
        id, pinKind: "driver", tone: "driver", glyph: "T",
        lat: Number(last.lat), lon: Number(last.lon),
        label: `${name} · ${req.id}`,
        city: "",
        attention: `${kmText} driven · latest point ${pointText}`,
        trackingNote: `${name}${vehicle ? ` · ${vehicle}` : ""} · last update ${timeText}${trip.lastOffline ? " · saved offline" : ""}`,
        openHref: "#/tool-delivery", openLabel: "Open Tool Delivery",
        tracking
      });
      routes.push({
        id, tone: "driver", reqId: req.id,
        points: trip.points.map((pt) => ({ lat: Number(pt.lat), lon: Number(pt.lon) }))
      });
    });
    return { pins, routes };
  };
  var tdTrackDriverHtml = (req, driver) => {
    if (!req || !req.driverId || !driver || req.driverId !== driver.id) return "";
    const trip = req.trip;
    const activeRun = tdTrackRunActive(req);
    const latest = tdTripLatest(trip);
    const points = trip && Array.isArray(trip.points) ? trip.points : [];
    const km = Number(trip?.kmDriven || 0);
    if (!activeRun) {
      if (!trip || (!points.length && !trip.startedAt)) return "";
      return `<div class="td-track-card td-track-saved" data-td-track-card="${esc(req.id)}" data-track-status="${esc(trip.status || "ended")}" data-track-km="${km.toFixed(3)}" data-track-points="${points.length}">
        <div class="td-track-head"><b>${icon("pin")}Trip tracking record</b>${badge("Run complete", "ok")}</div>
        <div class="tiny dim mt4">${esc(tdTrackKmText(km))} driven · ${points.length} location point${points.length === 1 ? "" : "s"} saved${latest ? ` · latest point ${esc(tdTrackPointText(latest))}` : ""}</div>
        ${trip.stops && trip.stops.length ? `<div class="tiny dim mt4">${esc(tdTrackStopText(trip))}</div>` : ""}
        <div class="btn-row mt8"><button class="btn sm ghost" type="button" data-action="td-trip-open" data-id="${esc(req.id)}" data-trip="${esc(trip.id || "")}">${icon("route")}Open trip history &amp; map</button></div>
      </div>`;
    }
    if (trip && trip.status === "active") {
      const offline = tdTrackOffline();
      const latestText = latest ? tdTrackPointText(latest) : "Waiting for the first location point...";
      const engine = typeof navigator !== "undefined" && navigator.geolocation && navigator.geolocation.watchPosition ? "on" : "not available in this browser";
      return `<div class="td-track-card td-tracking-on" data-td-track-card="${esc(req.id)}" data-track-status="active" data-track-km="${km.toFixed(3)}" data-track-points="${points.length}" data-track-offline="${offline ? "1" : "0"}" data-watchdog-ms="${TD_TRACK_WATCHDOG_MS}">
        <div class="td-track-head"><b>${icon("pin")}Driver tracking</b><div class="right flex gap6">${offline ? badge("Offline · saved on this device", "warn") : badge("Tracking on", "ok")}</div></div>
        <div class="td-track-metrics">
          <div><span>Km driven</span><b data-td-track-km>${esc(tdTrackKmText(km))}</b></div>
          <div><span>Location points</span><b data-td-track-points>${points.length}</b></div>
          <div><span>Last point</span><b data-td-track-last>${latest ? esc(tdTrackPointText(latest)) : "None yet"}</b></div>
        </div>
        <div class="td-track-latest"><b>Latest point:</b> ${esc(latestText)}${latest ? ` · accuracy ${Number(latest.accuracy || 0).toFixed(0)} m · ${esc(fmtDateTime(latest.at))}` : ""}</div>
        ${trip.stops && trip.stops.length ? `<div class="tiny dim mt4" data-td-track-stops>${esc(tdTrackStopText(trip))}</div>` : ""}
        <div class="tiny dim mt4">${esc(trip.driverName || driver.name)}${trip.vehicle ? ` · ${esc(trip.vehicle)}` : ""}${trip.plate ? ` · plate ${esc(trip.plate)}` : ""} · started ${esc(fmtDateTime(trip.startedAt))} · tracker ${esc(engine)}.</div>
        <div class="note mt8">${icon(offline ? "wifi-off" : "shield")} ${offline ? "No service. Vehicle location points save on this device and sync to the office when service returns." : "Vehicle location points save on this device and sync to the office for this active run. A location check runs every 20 seconds while the phone is still. Tap End tracking when the run ends."}</div>
        <div class="btn-row mt10">
          <button class="btn sm ghost" type="button" data-action="td-track-point" data-id="${esc(req.id)}">${icon("pin")}Refresh location now</button>
          <button class="btn sm ghost" type="button" data-action="td-track-stop" data-id="${esc(req.id)}">${icon("x")}End tracking</button>
        </div>
      </div>`;
    }
    const old = trip && (points.length || trip.startedAt) ? `<div class="tiny dim mt6">Last trip: ${esc(tdTrackKmText(km))} driven · ${points.length} point${points.length === 1 ? "" : "s"}${trip.endedAt ? ` · ended ${esc(fmtDateTime(trip.endedAt))}` : ""}.</div>` : "";
    const ended = Boolean(trip && trip.status === "ended");
    return `<div class="td-track-card" data-td-track-card="${esc(req.id)}" data-track-status="${ended ? "ended" : "idle"}" data-track-km="${km.toFixed(3)}" data-track-points="${points.length}">
      <div class="td-track-head"><b>${icon("pin")}Driver tracking</b>${badge(ended ? "Tracking ended" : "Tracking off", "muted")}</div>
      <div class="tiny dim mt4">Share vehicle location points while this run is active. The latest point and km driven show on the office map. It works with no service: points save on this device and sync later.</div>
      ${old}
      <div class="btn-row mt10"><button class="btn sm primary" type="button" data-action="td-track-start" data-id="${esc(req.id)}">${icon("pin")}Start trip tracking</button></div>
    </div>`;
  };
  var tdTrackOfficeCardHtml = () => {
    const tl = typeof tdState === "function" ? tdState() : { requests: [], applications: [] };
    const apps = tl.applications || [];
    const runs = tdTrackActiveRuns();
    const tracked = runs.filter((r) => r.trip && r.trip.status === "active" && tdTripLatest(r.trip)).length;
    const rows = runs.map((req) => {
      const app = apps.find((a) => a && a.id === req.driverId) || {};
      const trip = req.trip;
      const points = trip && Array.isArray(trip.points) ? trip.points : [];
      const latest = tdTripLatest(trip);
      const km = Number(trip?.kmDriven || 0);
      const status = trip && trip.status === "active" ? "active" : trip && trip.endedAt ? "ended" : "idle";
      const tone = status === "active" ? "ok" : status === "ended" ? "muted" : "warn";
      const statusText = status === "active" ? (tdTrackOffline() && trip.lastOffline ? "Tracking · saved offline" : "Tracking on") : status === "ended" ? "Tracking ended" : "Not tracking yet";
      return `<div class="td-office-track-row" data-td-office-track="${esc(req.id)}" data-track-status="${esc(status)}" data-track-km="${km.toFixed(3)}" data-track-points="${points.length}">
        <div class="td-office-track-main">
          <div class="td-office-track-title"><b>${esc(trip?.driverName || app.name || req.driverName || "Driver")}</b><span class="tiny dim">${esc(req.id)}</span>${badge(statusText, tone)}</div>
          <div class="tiny dim">${esc(trip?.vehicle || app.vehicle || "Vehicle not recorded")}${(trip?.plate || app.plate) ? ` · plate ${esc(trip?.plate || app.plate)}` : ""} · ${esc(req.pickupAddress || "")} → ${esc(req.dropoffAddress || "")}</div>
          <div class="td-office-track-latest" data-td-office-latest>${latest ? `<b>Latest point:</b> ${esc(tdTrackPointText(latest))} · ${esc(fmtDateTime(latest.at))}` : "No location point saved yet."}</div>
        </div>
        <div class="td-office-track-side"><b data-td-office-km>${esc(tdTrackKmText(km))}</b><span>km driven</span><span class="tiny dim" data-td-office-points>${points.length} point${points.length === 1 ? "" : "s"}${trip && trip.stops && trip.stops.length ? ` · ${esc(tdTrackStopText(trip))}` : ""}</span></div>
      </div>`;
    }).join("");
    return `<div class="card td-office-tracking" id="td-office-tracking" data-td-office-tracking="1" data-td-tracked-count="${tracked}" data-td-active-runs="${runs.length}">
      <div class="card-head"><div><h3>${icon("pin")}Driver tracking · active runs</h3><div class="tiny dim">Latest vehicle location point and km driven for each active driver run. Works with no service.</div></div><div class="right flex gap6">${badge(`${tracked} tracking`, tracked ? "ok" : "muted")}<a class="btn xs ghost" href="#/map">${icon("pin")}Open office map</a></div></div>
      ${runs.length ? `<div class="td-office-track-list">${rows}</div>` : `<div class="empty"><b>No active driver runs</b>Tracking starts when a driver accepts a job and switches on trip tracking.</div>`}
    </div>`;
  };
  var tdTrackMapCardHtml = (s2 = typeof get === "function" ? get() : {}) => {
    const tl = typeof tdState === "function" ? tdState() : { requests: [], applications: [] };
    const apps = tl.applications || [];
    const runs = tdTrackActiveRuns().filter((r) => typeof tdCanSeePreciseTrip === "function" ? tdCanSeePreciseTrip(r, s2) : tdOfficeRole(s2));
    const tracked = runs.filter((r) => r.trip && r.trip.status === "active" && tdTripLatest(r.trip)).length;
    const rows = runs.map((req) => {
      const app = apps.find((a) => a && a.id === req.driverId) || {};
      const trip = req.trip;
      const points = trip && Array.isArray(trip.points) ? trip.points : [];
      const latest = tdTripLatest(trip);
      const km = Number(trip?.kmDriven || 0);
      const status = trip && trip.status === "active" ? "active" : trip && trip.endedAt ? "ended" : "idle";
      const tone = status === "active" ? "ok" : status === "ended" ? "muted" : "warn";
      const statusText = status === "active" ? (tdTrackOffline() && trip.lastOffline ? "Tracking · saved offline" : "Tracking on") : status === "ended" ? "Tracking ended" : "Not tracking yet";
      return `<div class="td-office-track-row" data-td-map-track="${esc(req.id)}" data-track-status="${esc(status)}" data-track-km="${km.toFixed(3)}" data-track-points="${points.length}">
        <div class="td-office-track-main">
          <div class="td-office-track-title"><b>${esc(trip?.driverName || app.name || req.driverName || "Driver")}</b><span class="tiny dim">${esc(req.id)}</span>${badge(statusText, tone)}</div>
          <div class="tiny dim">${esc(trip?.vehicle || app.vehicle || "Vehicle not recorded")}${(trip?.plate || app.plate) ? ` · plate ${esc(trip?.plate || app.plate)}` : ""} · ${esc(req.pickupAddress || "")} → ${esc(req.dropoffAddress || "")}</div>
          <div class="td-office-track-latest" data-td-map-latest>${latest ? `<b>Latest point:</b> ${esc(tdTrackPointText(latest))} · ${esc(fmtDateTime(latest.at))}` : "No location point saved yet."}</div>
        </div>
        <div class="td-office-track-side"><b data-td-map-km>${esc(tdTrackKmText(km))}</b><span>km driven</span><span class="tiny dim">${points.length} point${points.length === 1 ? "" : "s"}${trip && trip.stops && trip.stops.length ? ` · ${esc(tdTrackStopText(trip))}` : ""}</span></div>
      </div>`;
    }).join("");
    return `<div class="card td-office-tracking mb18" id="td-driver-tracking-card" data-td-map-tracking="1" data-td-tracked-count="${tracked}" data-td-active-runs="${runs.length}">
      <div class="card-head"><div><h3>${icon("truck")}Tool Delivery driver tracking</h3><div class="tiny dim">Latest vehicle point and km driven for active driver runs. Driver pins and trails stay on this map when imagery is offline.</div></div><div class="right flex gap6">${badge(`${tracked} tracking`, tracked ? "ok" : "muted")}<a class="btn xs ghost" href="#/tool-delivery">${icon("truck")}Open Tool Delivery</a></div></div>
      ${runs.length ? `<div class="td-office-track-list">${rows}</div>` : `<div class="empty"><b>No active driver runs</b>Switch on trip tracking on a driver's active job in Tool Delivery to see the latest point and km driven here.</div>`}
    </div>`;
  };
  var tdTrackStopWatchdog = () => {
    if (tdTrackWatchdogId !== null) {
      try { clearInterval(tdTrackWatchdogId); } catch (err) {}
    }
    tdTrackWatchdogId = null;
    tdTrackWatchdogReq = "";
  };
  var tdTrackStopWatch = () => {
    if (tdTrackWatchId !== null) {
      try {
        if (typeof navigator !== "undefined" && navigator.geolocation && navigator.geolocation.clearWatch) navigator.geolocation.clearWatch(tdTrackWatchId);
      } catch (err) {
      }
    }
    tdTrackWatchId = null;
    tdTrackWatchReq = "";
    tdTrackStopWatchdog();
  };
  var tdTrackGeoError = (reqId, err, loud = false) => {
    const now = Date.now();
    if (!loud && now - tdTrackErrAt < 60000) return;
    tdTrackErrAt = now;
    if (typeof toast !== "function") return;
    const code = Number(err && err.code);
    if (code === 1) toast("Location permission needed", "Allow location for this site so the active run can save vehicle location points.", "warn");
    else toast("Location not available yet", "Trip stays on. Saved points are safe on this device and the next location point will try again.", "warn");
  };
  var tdTrackWatchdogTick = (reqId) => {
    if (!reqId) return;
    if (typeof navigator === "undefined" || !navigator.geolocation || typeof navigator.geolocation.getCurrentPosition !== "function") return;
    try {
      navigator.geolocation.getCurrentPosition(
        (pos) => tdTrackIngest(reqId, pos, "watchdog"),
        (err) => tdTrackGeoError(reqId, err),
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
      );
    } catch (err) {
      tdTrackGeoError(reqId, err);
    }
  };
  var tdTrackStartWatchdog = (reqId) => {
    if (!reqId) return false;
    if (tdTrackWatchdogId !== null && tdTrackWatchdogReq === reqId) return true;
    tdTrackStopWatchdog();
    if (typeof setInterval !== "function") return false;
    tdTrackWatchdogReq = reqId;
    tdTrackWatchdogId = setInterval(() => tdTrackWatchdogTick(reqId), TD_TRACK_WATCHDOG_MS);
    return true;
  };
  var tdTrackIngest = (reqId, pos, source = "gps") => {
    try {
      if (!reqId || !pos || !pos.coords) return null;
      const lat = Number(pos.coords.latitude);
      const lon = Number(pos.coords.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
      const tl = typeof tdState === "function" ? tdState() : null;
      const req = tl && (tl.requests || []).find((r) => r && r.id === reqId);
      if (!req || !req.trip || req.trip.status !== "active") return null;
      const pts = Array.isArray(req.trip.points) ? req.trip.points : [];
      const prev = pts[pts.length - 1] || null;
      const stamp = Number(pos.timestamp) || Date.now();
      const at = new Date(stamp).toISOString();
      const movedKm = prev ? tdTrackDistanceKm(Number(prev.lat), Number(prev.lon), lat, lon) : 0;
      const since = prev ? Math.abs(stamp - (Date.parse(prev.at || "") || 0)) : Infinity;
      if (prev && movedKm < TD_TRACK_MIN_MOVE_KM && since < TD_TRACK_HEARTBEAT_MS) return null;
      const point = {
        lat: Math.round(lat * 1e6) / 1e6,
        lon: Math.round(lon * 1e6) / 1e6,
        at,
        accuracy: Number.isFinite(Number(pos.coords.accuracy)) ? Math.round(Number(pos.coords.accuracy) * 10) / 10 : null,
        speed: Number.isFinite(Number(pos.coords.speed)) ? Math.round(Number(pos.coords.speed) * 100) / 100 : null,
        heading: Number.isFinite(Number(pos.coords.heading)) ? Math.round(Number(pos.coords.heading)) : null,
        source: source === "manual" ? "manual fix" : source === "watchdog" ? "watchdog fix" : "gps"
      };
      pts.push(point);
      if (pts.length > TD_TRACK_MAX_POINTS) pts.splice(0, pts.length - TD_TRACK_MAX_POINTS);
      const prevKm = Number(req.trip.kmDriven) || 0;
      req.trip.points = pts;
      req.trip.kmDriven = Math.round((prevKm + movedKm) * 1000) / 1000;
      req.trip.pointCount = (Number(req.trip.pointCount) || 0) + 1;
      req.trip.lastAt = at;
      req.trip.updatedAt = new Date().toISOString();
      req.trip.lastOffline = tdTrackOffline();
      /* Stops: a vehicle that keeps sending points in a small area creates a
         stop. After 2 minutes the office gets one alert for that stop. */
      const fold = tdTrackStopFold({
        stops: req.trip.stops,
        prevAt: prev && prev.at,
        point,
        movedKm,
        near: tdTrackNearLabel(req, lat, lon),
        stopId: `STOP-${req.id}-${Date.now().toString(36).toUpperCase()}`,
        nowMs: stamp
      });
      req.trip.stops = fold.stops;
      if (fold.alert) {
        const openStop = fold.alert.stop;
        req.trip.lastStopAlertAt = openStop.alertAt;
        if (typeof addAlert === "function") {
          addAlert({
            tone: "warn",
            title: `Tool delivery driver stopped · ${req.id}`,
            body: `${req.trip.driverName || "Driver"}${req.trip.vehicle ? ` (${req.trip.vehicle}${req.trip.plate ? ` · ${req.trip.plate}` : ""})` : ""} stopped for ${fold.alert.minutes} min at ${tdTrackPointText(point)} (${openStop.near}).${req.trip.lastOffline ? " Saved offline on the driver device." : ""}`,
            icon: "alert",
            link: "#/tool-delivery",
            roles: TD_OFFICE_ROLES,
            driverId: req.driverId || ""
          });
        }
      }
      if (typeof save === "function") save();
      if (typeof render === "function") render();
      return point;
    } catch (err) {
      return null;
    }
  };
  var tdTrackStartWatch = (reqId) => {
    if (!reqId) return false;
    if (tdTrackWatchId !== null && tdTrackWatchReq === reqId) {
      tdTrackStartWatchdog(reqId);
      return true;
    }
    tdTrackStopWatch();
    const navGeo = typeof navigator !== "undefined" && navigator.geolocation ? navigator.geolocation : null;
    const canWatch = Boolean(navGeo && typeof navGeo.watchPosition === "function");
    const canFix = Boolean(navGeo && typeof navGeo.getCurrentPosition === "function");
    if (!canWatch && !canFix) return false;
    try {
      if (canWatch) {
        tdTrackWatchReq = reqId;
        tdTrackWatchId = navGeo.watchPosition(
          (pos) => tdTrackIngest(reqId, pos, "gps"),
          (err) => tdTrackGeoError(reqId, err),
          { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
        );
      }
      if (canFix) tdTrackStartWatchdog(reqId);
      return canWatch || tdTrackWatchdogId !== null;
    } catch (err) {
      tdTrackWatchReq = "";
      tdTrackWatchId = null;
      tdTrackStopWatchdog();
      return false;
    }
  };
  var tdTrackBegin = (req, driver) => {
    const now = new Date().toISOString();
    if (req.trip) {
      if (!Array.isArray(req.tripHistory)) req.tripHistory = [];
      req.tripHistory.push(req.trip);
      req.tripHistory = req.tripHistory.slice(-5);
    }
    req.trip = {
      id: `TRIP-${req.id}-${Date.now().toString(36).toUpperCase()}`,
      requestId: req.id,
      driverId: driver.id,
      driverName: driver.name || req.driverName || "Driver",
      vehicle: driver.vehicle || "",
      plate: driver.plate || "",
      status: "active",
      startedAt: now,
      endedAt: "",
      lastAt: "",
      updatedAt: now,
      kmDriven: 0,
      pointCount: 0,
      points: [],
      stops: [],
      source: "browser geolocation",
      createdOffline: tdTrackOffline(),
      lastOffline: tdTrackOffline()
    };
    return req.trip;
  };
  var tdTrackEnd = (req) => {
    if (!req || !req.trip || req.trip.status !== "active") return false;
    const now = new Date().toISOString();
    req.trip.status = "ended";
    req.trip.endedAt = now;
    req.trip.updatedAt = now;
    req.trip.lastOffline = tdTrackOffline();
    const stops = Array.isArray(req.trip.stops) ? req.trip.stops : [];
    const lastStop = stops.length ? stops[stops.length - 1] : null;
    if (lastStop && !lastStop.endedAt) {
      lastStop.endedAt = now;
      lastStop.minutes = Math.max(0, Math.round((Date.parse(now) - Date.parse(lastStop.startedAt || now)) / 6000) / 10);
    }
    if (tdTrackWatchReq === req.id || tdTrackWatchdogReq === req.id) tdTrackStopWatch();
    return true;
  };
  var tdTrackRequestPoint = (reqId) => {
    if (reqId && tdTrackWatchReq !== reqId) tdTrackStartWatch(reqId);
    if (typeof navigator === "undefined" || !navigator.geolocation || typeof navigator.geolocation.getCurrentPosition !== "function") {
      if (typeof toast === "function") toast("Location not available", "This browser cannot share a location. Points already saved stay on this device.", "warn");
      return;
    }
    try {
      navigator.geolocation.getCurrentPosition(
        (pos) => tdTrackIngest(reqId, pos, "manual"),
        (err) => tdTrackGeoError(reqId, err, true),
        { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }
      );
    } catch (err) {
      tdTrackGeoError(reqId, err, true);
    }
  };
  var tdTrackAutoResume = (s2 = typeof get === "function" ? get() : {}) => {
    try {
      const driver = typeof tdActiveDriverForView === "function" ? tdActiveDriverForView(s2) : null;
      if (!driver) {
        if (tdTrackWatchId !== null || tdTrackWatchdogId !== null) tdTrackStopWatch();
        return false;
      }
      const tl = typeof tdState === "function" ? tdState() : { requests: [] };
      const live = (tl.requests || []).find((r) => r && r.driverId === driver.id && r.trip && r.trip.status === "active" && tdTrackRunActive(r));
      if (live) {
        if (tdTrackWatchReq !== live.id || tdTrackWatchdogId === null) tdTrackStartWatch(live.id);
        return true;
      }
      if (tdTrackWatchId !== null || tdTrackWatchdogId !== null) tdTrackStopWatch();
      return false;
    } catch (err) {
      return false;
    }
  };
