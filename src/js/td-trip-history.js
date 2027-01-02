  // files/js/td-trip-history.js
  /* Tool Delivery trip history cards and modal. Precise points, stops and maps
     render only for Tiger Striped office roles and the assigned driver. */
  var tdTrackTrips = (req) => {
    if (!req) return [];
    const out = [];
    const add = (t) => {
      if (!t || !t.id || out.some((x) => x.id === t.id)) return;
      if (!t.startedAt && !(Array.isArray(t.points) && t.points.length)) return;
      out.push(t);
    };
    add(req.trip);
    (Array.isArray(req.tripHistory) ? req.tripHistory : []).forEach(add);
    return out.sort((a, b) => String(b.startedAt || "").localeCompare(String(a.startedAt || "")));
  };
  var tdTripHistoryHtml = (req, s2) => {
    if (typeof tdCanSeePreciseTrip !== "function" || !s2 || !tdCanSeePreciseTrip(req, s2)) return "";
    const trips = tdTrackTrips(req);
    if (!trips.length) return "";
    const rows = trips.map((t) => {
      const pts = Array.isArray(t.points) ? t.points.length : 0;
      const status = t.status === "active" ? "Active trip" : t.endedAt ? "Trip ended" : "Saved trip";
      return `<div class="td-trip-row" data-trip-id="${esc(t.id || "")}" data-trip-km="${(Number(t.kmDriven) || 0).toFixed(3)}" data-trip-points="${pts}">
        <div class="td-trip-row-main">
          <b>${esc(t.driverName || req.driverName || "Driver")}</b> <span class="tiny dim">${esc(fmtDateTime(t.startedAt || ""))}${t.endedAt ? ` → ${esc(fmtDateTime(t.endedAt))}` : ""}</span>
          <div class="tiny dim">${esc(tdTrackKmText(t.kmDriven))} driven · ${pts} point${pts === 1 ? "" : "s"}${t.stops && t.stops.length ? ` · ${esc(tdTrackStopText(t))}` : ""} · ${esc(status)}</div>
        </div>
        <button class="btn xs ghost" type="button" data-action="td-trip-open" data-id="${esc(req.id)}" data-trip="${esc(t.id || "")}">${icon("route")}Open trip map</button>
      </div>`;
    }).join("");
    return `<div class="td-trip-history" data-td-trip-history="${esc(req.id)}" data-trip-count="${trips.length}">
      <div class="td-trip-history-head"><b>${icon("route")}Trip history</b>${badge(`${trips.length} saved trip${trips.length === 1 ? "" : "s"}`, "ok")}<button class="btn xs ghost" type="button" data-action="td-trip-open" data-id="${esc(req.id)}">${icon("pin")}Open trip maps</button></div>
      <div class="td-trip-rows">${rows}</div>
    </div>`;
  };
  var tdTripModalHtml = (req, tripId = "") => {
    const trips = tdTrackTrips(req);
    if (!trips.length) return `<div class="empty"><b>No saved trips</b>Tracking points appear here after a driver saves a trip on this request.</div>`;
    const blocks = trips.map((t) => {
      const pts = Array.isArray(t.points) ? t.points : [];
      const stops = Array.isArray(t.stops) ? t.stops : [];
      const mapRoute = tdTrackTripMapRoute(t);
      const map = mapRoute && typeof tdRouteMapHtml === "function" ? tdRouteMapHtml(mapRoute) : "";
      const status = t.status === "active" ? "Active trip" : t.endedAt ? "Trip ended" : "Saved trip";
      const stopRows = stops.length
        ? `<div class="td-trip-stops" data-trip-stops-list><b>Stops</b><ul>${stops.map((st) => `<li>${esc(fmtDateTime(st.startedAt || ""))}${st.endedAt ? ` → ${esc(fmtDateTime(st.endedAt))}` : " · current"}${st.minutes ? ` · ${Number(st.minutes).toFixed(1)} min` : ""}${st.near ? ` · ${esc(st.near)}` : ""}${st.alerted ? " · office alerted" : ""}</li>`).join("")}</ul></div>`
        : "";
      const pointRows = pts.map((pt) => `<li>${esc(tdTrackPointText(pt))} · ${esc(fmtDateTime(pt.at || ""))}${pt.accuracy !== null && pt.accuracy !== undefined && Number.isFinite(Number(pt.accuracy)) ? ` · ±${Number(pt.accuracy).toFixed(0)} m` : ""}</li>`).join("");
      return `<div class="td-trip-block${tripId && t.id === tripId ? " is-selected" : ""}" data-trip-block="${esc(t.id || "")}" data-trip-km="${(Number(t.kmDriven) || 0).toFixed(3)}" data-trip-points="${pts.length}">
        <div class="td-trip-block-head">
          <div><b>${esc(t.driverName || req.driverName || "Driver")}</b>${t.vehicle ? ` · ${esc(t.vehicle)}` : ""}${t.plate ? ` · plate ${esc(t.plate)}` : ""}
            <div class="tiny dim">${esc(t.id || "")} · ${esc(fmtDateTime(t.startedAt || ""))}${t.endedAt ? ` → ${esc(fmtDateTime(t.endedAt))}` : ""}</div>
          </div>
          <div class="right">${badge(status, t.status === "active" ? "ok" : "muted")}</div>
        </div>
        <div class="td-route-metrics">
          <div><span>Km driven</span><b data-trip-km>${esc(tdTrackKmText(t.kmDriven))}</b></div>
          <div><span>Location points</span><b data-trip-points>${pts.length}</b></div>
          <div><span>Stops saved</span><b data-trip-stops>${stops.length}</b></div>
        </div>
        ${map}
        ${stopRows}
        <details class="td-trip-points-wrap"${trips.length === 1 ? " open" : ""}><summary>Saved points (${pts.length})</summary><ol class="td-trip-points" data-trip-point-list>${pointRows || "<li>No saved location points.</li>"}</ol></details>
      </div>`;
    }).join("");
    return `<div class="td-trip-modal" data-td-trip-modal="${esc(req.id)}">
      <div class="tiny dim mb10">${trips.length} saved trip${trips.length === 1 ? "" : "s"} on ${esc(req.id)} · ${esc(req.pickupAddress || "")} → ${esc(req.dropoffAddress || "")}</div>
      ${blocks}
    </div>`;
  };
