// Esri World Route proxy for Tool Delivery route previews. The Esri API key
// stays on the server. The browser sends two points and gets back distance,
// drive time and the road route line. Without a key the app falls back to the
// public OSRM route service so quotes still work.
import { aiCaller } from './reno-ai.js';

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

const round5 = (n) => Math.round(Number(n) * 1e5) / 1e5;
const point = (p) => {
  const lat = Number(p && p.lat);
  const lon = Number(p && p.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return { lat, lon };
};

/* Parse an Esri World Route solve answer in either the REST direct shape
   (routes.features) or the older routeResults shape. */
export function parseEsriRoute(data) {
  if (!data || data.error) return null;
  let feature = data.routes && Array.isArray(data.routes.features) ? data.routes.features[0] : null;
  if (!feature && Array.isArray(data.routeResults) && data.routeResults[0]) {
    const rt = data.routeResults[0].route;
    if (rt) {
      feature = {
        attributes: rt.attributes || rt,
        geometry: rt.geometry || (rt.paths ? { paths: rt.paths } : null),
      };
    }
  }
  if (!feature) return null;
  const attrs = feature.attributes || {};
  let km = Number(attrs.Total_Kilometers);
  if (!Number.isFinite(km) || km <= 0) {
    const miles = Number(attrs.Total_Miles);
    if (Number.isFinite(miles) && miles > 0) km = miles * 1.609344;
  }
  if (!Number.isFinite(km) || km <= 0) return null;
  const mins = Number(attrs.Total_TravelTime);
  const durationSeconds = Number.isFinite(mins) && mins > 0 ? Math.max(1, Math.round(mins * 60)) : 0;
  const rawPaths = (feature.geometry && feature.geometry.paths) || feature.paths || [];
  const paths = Array.isArray(rawPaths) ? rawPaths : [];
  const coordinates = [];
  const pushPt = (pt) => {
    if (!Array.isArray(pt) || pt.length < 2) return;
    const lon = Number(pt[0]);
    const lat = Number(pt[1]);
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) return;
    const last = coordinates[coordinates.length - 1];
    if (last && last[0] === round5(lon) && last[1] === round5(lat)) return;
    coordinates.push([round5(lon), round5(lat)]);
  };
  if (paths.length && Array.isArray(paths[0]) && Array.isArray(paths[0][0])) {
    paths.forEach((path) => (Array.isArray(path) ? path.forEach(pushPt) : null));
  } else {
    paths.forEach(pushPt);
  }
  if (coordinates.length < 2) return null;
  return {
    distanceKm: Math.round(km * 10) / 10,
    durationSeconds: durationSeconds || Math.max(60, Math.round(km * 75)),
    coordinates,
  };
}

export async function handleTdRoute({ request, env, auth }) {
  if ((request.method || 'GET') !== 'POST') return json(405, { ok: false, error: 'Use POST.' });
  const who = await aiCaller(request, auth);
  if (!who) return json(401, { ok: false, error: 'Sign in to look up a delivery route.' });
  const key = String((env && (env.ESRI_API_KEY || env.ARCGIS_API_KEY || env.ESRI_ROUTING_KEY)) || '').trim();
  if (!key) {
    return json(503, {
      ok: false,
      code: 'esri_key_missing',
      error: 'Esri routing is not set up yet. Add the ESRI_API_KEY site secret.',
    });
  }
  let body = {};
  try {
    body = await request.json();
  } catch (err) {
    return json(400, { ok: false, error: 'Send JSON with from and to points.' });
  }
  const from = point(body.from);
  const to = point(body.to);
  if (!from || !to) return json(400, { ok: false, error: 'Both route points need a valid latitude and longitude.' });
  const stops = `${from.lon.toFixed(6)},${from.lat.toFixed(6)};${to.lon.toFixed(6)},${to.lat.toFixed(6)}`;
  const endpoint = 'https://route-api.arcgis.com/arcgis/rest/services/World/Route/NAServer/Route_World/solve';
  const form = new URLSearchParams({
    f: 'json',
    token: key,
    stops,
    returnRoutes: 'true',
    returnDirections: 'false',
  });
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 18000);
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
      body: form.toString(),
      signal: ctrl.signal,
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data || data.error) {
      const message = data && data.error && data.error.message ? String(data.error.message) : `Esri routing answered ${res.status}.`;
      return json(502, { ok: false, error: `Esri routing failed: ${message}` });
    }
    const route = parseEsriRoute(data);
    if (!route) return json(502, { ok: false, error: 'Esri routing did not return a road route.' });
    return json(200, {
      ok: true,
      provider: 'Esri World Route',
      distanceKm: route.distanceKm,
      durationSeconds: route.durationSeconds,
      coordinates: route.coordinates,
    });
  } catch (err) {
    const aborted = err && (err.name === 'AbortError' || /aborted/i.test(String(err.message || '')));
    return json(504, { ok: false, error: aborted ? 'Esri routing timed out.' : 'Esri routing could not be reached.' });
  } finally {
    clearTimeout(timer);
  }
}
