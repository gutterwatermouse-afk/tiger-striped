  // files/js/td-track-core.js
  /* Pure Tool Delivery tracking helpers: distance, stop timing, geofence
     comparison, trip map data and viewer access rules. No DOM and no storage,
     so focused unit tests can check these rules directly. */
  var TD_TRACK_MIN_MOVE_KM = 0.008;
  var TD_TRACK_HEARTBEAT_MS = 15000;
  var TD_TRACK_MAX_POINTS = 2000;
  var TD_TRACK_STOP_RADIUS_KM = 0.02;
  var TD_TRACK_STOP_MOVE_KM = 0.08;
  var TD_TRACK_STOP_ALERT_MS = 120000;
  var TD_TRACK_WATCHDOG_MS = 20000;
  var TD_GEOFENCE_RADIUS_M = 150;
  var TD_OFFICE_ROLES = ["admin", "sales"];
  var tdOfficeRole = (s2) => Boolean(s2 && TD_OFFICE_ROLES.includes(s2.role));
  /* Office overrides need a signed-in office account, not a signed-out browser
     that still carries an office role from an earlier session. */
  var tdOfficeSignedIn = (s2) => tdOfficeRole(s2) && Boolean(s2 && s2.auth && s2.auth.onboarded && !s2.auth.signedOut);
  /* Name of the signed-in office account for override logs and audit rows. */
  var tdOfficeAccountName = (s2) => String((s2 && ((s2.profile && s2.profile.name) || s2.ownerName || (s2.auth && s2.auth.email) || s2.ownerEmail)) || "").trim() || "Tiger Striped office";
  var tdTrackKmText = (km) => `${Number(km || 0).toFixed(2)} km`;
  var tdTrackPointText = (pt) => pt && Number.isFinite(Number(pt.lat)) && Number.isFinite(Number(pt.lon)) ? `${Number(pt.lat).toFixed(5)}, ${Number(pt.lon).toFixed(5)}` : "";
  var tdTripLatest = (trip) => {
    if (!trip || !Array.isArray(trip.points) || !trip.points.length) return null;
    return trip.points[trip.points.length - 1];
  };
  var tdTrackDistanceKm = (lat1, lon1, lat2, lon2) => {
    const R = 6371.0088;
    const toRad = (d) => d * Math.PI / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };
  var tdTrackTripMinutes = (trip) => {
    const a = Date.parse(String(trip && trip.startedAt || ""));
    const b = Date.parse(String(trip && (trip.endedAt || trip.lastAt) || ""));
    if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a) return 0;
    return Math.max(0, Math.round((b - a) / 60000));
  };
  var tdTrackStopText = (trip) => {
    const stops = trip && Array.isArray(trip.stops) ? trip.stops : [];
    if (!stops.length) return "";
    const alerted = stops.filter((x) => x && x.alerted).length;
    return `${stops.length} stop${stops.length === 1 ? "" : "s"}${alerted ? ` · ${alerted} office alert${alerted === 1 ? "" : "s"}` : ""}`;
  };
  var tdTrackNearLabel = (req, lat, lon) => {
    const route = req && req.route;
    const distM = (c) => c && Number.isFinite(Number(c.lat)) && Number.isFinite(Number(c.lon)) ? tdTrackDistanceKm(lat, lon, Number(c.lat), Number(c.lon)) * 1000 : null;
    const p = distM(route && route.pickup);
    if (p !== null && p <= TD_GEOFENCE_RADIUS_M) return "at pickup";
    const q = distM(route && route.dropoff);
    if (q !== null && q <= TD_GEOFENCE_RADIUS_M) return "at drop-off";
    return "away from pickup and drop-off";
  };
  var tdTrackTripMapRoute = (trip) => {
    const pts = (trip && Array.isArray(trip.points) ? trip.points : [])
      .filter((pt) => pt && Number.isFinite(Number(pt.lat)) && Number.isFinite(Number(pt.lon)))
      .map((pt) => ({ lat: Number(pt.lat), lon: Number(pt.lon), at: pt.at || "" }));
    if (!pts.length) return null;
    const geometry = pts.map((pt) => [Math.round(pt.lon * 1e5) / 1e5, Math.round(pt.lat * 1e5) / 1e5]);
    if (geometry.length === 1) geometry.push(geometry[0].slice());
    const step = Math.max(1, Math.ceil(pts.length / 120));
    const markers = pts
      .map((pt, i) => ({ pt, i }))
      .filter(({ i }) => i % step === 0 || i === pts.length - 1)
      .map(({ pt, i }) => ({ lat: pt.lat, lon: pt.lon, label: `Point ${i + 1} · ${tdTrackPointText(pt)}` }));
    return {
      geometry,
      pickup: { lat: pts[0].lat, lon: pts[0].lon },
      dropoff: { lat: pts[pts.length - 1].lat, lon: pts[pts.length - 1].lon },
      markers,
      distanceKm: Number(trip.kmDriven) || 0,
      durationSeconds: Math.max(0, tdTrackTripMinutes(trip) * 60),
      attribution: "Map tiles © Esri · Saved trip points"
    };
  };
  /* One new point updates the open stop or starts a new stop. The office alert
     fires once when the stop reaches two minutes. Returns the same stops array
     and an alert descriptor; callers decide how to save and notify. */
  var tdTrackStopFold = ({ stops, prevAt, point, movedKm, near, stopId, nowMs }) => {
    const list = Array.isArray(stops) ? stops : [];
    let openStop = list.length && !list[list.length - 1].endedAt ? list[list.length - 1] : null;
    let alert = null;
    const at = point && point.at ? point.at : new Date(Number(nowMs) || Date.now()).toISOString();
    if (!prevAt || !point) return { stops: list, openStop, alert };
    if (openStop) {
      const awayKm = tdTrackDistanceKm(Number(openStop.lat), Number(openStop.lon), Number(point.lat), Number(point.lon));
      if (awayKm > TD_TRACK_STOP_MOVE_KM) {
        openStop.endedAt = at;
        openStop.minutes = Math.max(0, Math.round((Date.parse(at) - Date.parse(openStop.startedAt || at)) / 6000) / 10);
        openStop = null;
      }
    }
    if (!openStop && Number(movedKm) <= TD_TRACK_STOP_RADIUS_KM) {
      openStop = {
        id: stopId || `STOP-${Date.now().toString(36).toUpperCase()}`,
        startedAt: prevAt || at, endedAt: "", lat: Number(point.lat), lon: Number(point.lon),
        minutes: 0, alerted: false, near: near || ""
      };
      list.push(openStop);
      if (list.length > 60) list.splice(0, list.length - 60);
    }
    if (openStop) {
      const elapsed = Math.max(0, Date.parse(at) - Date.parse(openStop.startedAt || at));
      openStop.minutes = Math.round(elapsed / 6000) / 10;
      if (near && near !== "away from pickup and drop-off") openStop.near = near;
      else if (!openStop.near) openStop.near = near || "";
      if (!openStop.alerted && elapsed >= TD_TRACK_STOP_ALERT_MS) {
        openStop.alerted = true;
        openStop.alertAt = at;
        alert = { stop: openStop, elapsedMs: elapsed, minutes: Math.max(1, Math.round(elapsed / 60000)) };
      }
    }
    return { stops: list, openStop, alert };
  };
  var tdCheckinEvaluate = (lat, lon, center, radiusM = TD_GEOFENCE_RADIUS_M) => {
    if (!center || !Number.isFinite(Number(center.lat)) || !Number.isFinite(Number(center.lon))) return { distanceM: null, inside: null };
    const distanceM = Math.round(tdTrackDistanceKm(Number(lat), Number(lon), Number(center.lat), Number(center.lon)) * 100000) / 100;
    return { distanceM, inside: distanceM <= Number(radiusM || TD_GEOFENCE_RADIUS_M) };
  };
  /* Check-in stage rule shared by the Driver desk buttons and the action
     handler. Pickup check-in is open until pickup is fully signed or drop-off
     starts. Drop-off check-in opens only after both pickup signatures and
     closes when the driver signs drop-off. */
  var tdCheckinStageAllowed = (req, kind) => {
    if (!req) return false;
    const pickupDone = Boolean(req.pickup && req.pickup.driverSignedAt && req.pickup.buyerSignedAt);
    const dropoffStarted = Boolean(req.dropoff && (req.dropoff.driverSignedAt || req.dropoff.buyerSignedAt));
    if (kind === "pickup") return !dropoffStarted && !pickupDone;
    if (kind === "dropoff") return pickupDone && !dropoffStarted;
    return false;
  };
  var tdAlertDriverVisible = (a, s2, driver) => {
    if (!a || !a.driverId || !s2) return null;
    if (tdOfficeRole(s2)) return !a.roles || a.roles.includes(s2.role);
    return Boolean(driver && driver.id === a.driverId);
  };
  var tdCanSeePreciseTrip = (req, s2) => {
    if (!req || !s2) return false;
    if (tdOfficeRole(s2)) return true;
    const driver = typeof tdActiveDriverForView === "function" ? tdActiveDriverForView(s2) : null;
    return Boolean(driver && req.driverId && req.driverId === driver.id);
  };
  var tdCanOpenRoute = (req, s2) => {
    if (!req || !req.route || !s2) return false;
    if (tdOfficeRole(s2)) return true;
    const driver = typeof tdActiveDriverForView === "function" ? tdActiveDriverForView(s2) : null;
    if (driver && req.driverId === driver.id) return true;
    return Boolean(typeof tdCanBuyerSign === "function" && tdCanBuyerSign(s2, req));
  };
