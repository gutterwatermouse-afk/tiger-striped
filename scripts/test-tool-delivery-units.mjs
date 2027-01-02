// Focused unit tests for Tool Delivery tracking helpers, check-in rules,
// viewer access rules and Esri route parsing. No browser or server is needed.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const ctx = {
  console, Date, Math, Number, String, Array, Boolean, Object, JSON, Map, Set,
  tdActiveDriverForView: (s2) => s2 && s2._driver ? s2._driver : null,
  tdCanBuyerSign: (s2, req) => Boolean(s2 && s2._requester && req && req.requesterEmail === s2.email)
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync('src/js/td-track-core.js', 'utf8'), ctx);
vm.runInContext(fs.readFileSync('src/js/td-checkin.js', 'utf8'), ctx);

const signedIn = { auth: { onboarded: true, signedOut: false } };
const office = { role: 'admin', ...signedIn };
const sales = { role: 'sales', ...signedIn };
const signedOutOffice = { role: 'admin', auth: { onboarded: true, signedOut: true } };
const guestOffice = { role: 'sales' };
const assigned = { role: 'contractor', email: 'driver.rig@example.com', _driver: { id: 'D-1' } };
const otherDriver = { role: 'contractor', email: 'other.rig@example.com', _driver: { id: 'D-2' } };
const requester = { role: 'contractor', email: 'partner@example.com', _requester: true };
const customer = { role: 'customer', email: 'customer@example.com' };
const req = {
  id: 'TD-1', driverId: 'D-1', requesterEmail: 'partner@example.com',
  route: { pickup: { lat: 51.04575, lon: -114.06609, label: 'Pickup' }, dropoff: { lat: 51.0865, lon: -114.022, label: 'Drop-off' } }
};

// Tracking constants and distance.
const watchdogMs = ctx.TD_TRACK_WATCHDOG_MS;
assert.ok(watchdogMs >= 15000 && watchdogMs <= 30000, `watchdog interval is 15-30 seconds: ${watchdogMs}`);
assert.equal(ctx.tdTrackDistanceKm(51.04575, -114.06609, 51.04575, -114.06609), 0);
const oneKm = ctx.tdTrackDistanceKm(51.04575, -114.06609, 51.04575, -114.06609 + 0.0141);
assert.ok(oneKm > 0.95 && oneKm < 1.05, `distance is about 1 km: ${oneKm}`);

// Stop timing: one stop, one alert at 2 minutes, closes when moving away.
const t0 = Date.parse('2026-12-31T10:00:00.000Z');
const iso = (ms) => new Date(t0 + ms).toISOString();
const p0 = { lat: 51.04575, lon: -114.06609, at: iso(0) };
const p1 = { lat: 51.04575, lon: -114.06609, at: iso(60000) };
const p2 = { lat: 51.04575, lon: -114.06609, at: iso(125000) };
const p3 = { lat: 51.04575, lon: -114.06609, at: iso(190000) };
const fold1 = ctx.tdTrackStopFold({ stops: [], prevAt: p0.at, point: p1, movedKm: 0, near: 'at pickup', stopId: 'STOP-1', nowMs: t0 + 60000 });
assert.equal(fold1.stops.length, 1, 'a still vehicle starts a stop');
assert.equal(fold1.stops[0].startedAt, p0.at, 'stop starts at the previous point time');
assert.equal(fold1.alert, null, 'no alert before two minutes');
assert.equal(fold1.stops[0].minutes, 1);
const fold2 = ctx.tdTrackStopFold({ stops: fold1.stops, prevAt: p1.at, point: p2, movedKm: 0, near: 'at pickup', stopId: 'STOP-2', nowMs: t0 + 125000 });
assert.ok(fold2.alert, 'stop alert fires after two minutes');
assert.equal(fold2.alert.minutes, 2);
assert.equal(fold2.stops.length, 1, 'no duplicate stop row');
assert.equal(fold2.stops[0].alerted, true);
assert.equal(fold2.stops[0].near, 'at pickup');
const fold3 = ctx.tdTrackStopFold({ stops: fold2.stops, prevAt: p2.at, point: p3, movedKm: 0, near: 'at pickup', stopId: 'STOP-3', nowMs: t0 + 190000 });
assert.equal(fold3.alert, null, 'one stop alert only');
assert.equal(fold3.stops.length, 1);
assert.ok(fold3.stops[0].minutes > 3, 'stop minutes keep counting');
const pAway = { lat: 51.0480, lon: -114.06609, at: iso(250000) };
const awayKm = ctx.tdTrackDistanceKm(p3.lat, p3.lon, pAway.lat, pAway.lon);
assert.ok(awayKm > 0.08, 'test point is more than 80 m away');
const fold4 = ctx.tdTrackStopFold({ stops: fold3.stops, prevAt: p3.at, point: pAway, movedKm: awayKm, near: 'away from pickup and drop-off', stopId: 'STOP-4', nowMs: t0 + 250000 });
assert.equal(fold4.alert, null);
assert.equal(fold4.openStop, null, 'moving away closes the stop');
assert.ok(fold4.stops[0].endedAt, 'closed stop has endedAt');
assert.ok(fold4.stops[0].minutes >= 4, `closed stop minutes: ${fold4.stops[0].minutes}`);
const movingOnly = ctx.tdTrackStopFold({ stops: [], prevAt: p0.at, point: { ...p0, at: iso(60000), lat: 51.060 }, movedKm: 1.2, near: 'away from pickup and drop-off', stopId: 'STOP-5', nowMs: t0 + 60000 });
assert.equal(movingOnly.stops.length, 0, 'moving points do not start a stop');

// Geofence comparison.
const center = { lat: 51.04575, lon: -114.06609 };
const near = ctx.tdCheckinEvaluate(51.04575 + 0.0004, -114.06609, center, 150);
assert.equal(near.inside, true);
assert.ok(near.distanceM > 40 && near.distanceM < 50, `near distance: ${near.distanceM}`);
const far = ctx.tdCheckinEvaluate(51.050, -114.06609, center, 150);
assert.equal(far.inside, false);
assert.ok(far.distanceM > 150);
const noCenter = ctx.tdCheckinEvaluate(51.04575, -114.06609, null, 150);
assert.equal(noCenter.distanceM, null);
assert.equal(noCenter.inside, null);

// Check-in gates.
const noChecks = { ...req, checkIns: [] };
assert.equal(ctx.tdCheckinGate(noChecks, 'pickup', assigned).ok, false);
assert.equal(ctx.tdCheckinGate(noChecks, 'dropoff', assigned).ok, false);
assert.equal(ctx.tdCheckinGate(noChecks, 'pickup', office).ok, true, 'office can override a missing check-in');
assert.equal(ctx.tdCheckinGate(noChecks, 'pickup', office).override, true);
const insideCheck = { kind: 'pickup', inside: true, distanceM: 10 };
const outsideCheck = { kind: 'pickup', inside: false, distanceM: 900 };
const unverifiedCheck = { kind: 'pickup', inside: null, distanceM: null };
const withInside = { ...req, checkIns: [insideCheck] };
assert.equal(ctx.tdCheckinGate(withInside, 'pickup', assigned).ok, true);
const withOutside = { ...req, checkIns: [outsideCheck] };
assert.equal(ctx.tdCheckinGate(withOutside, 'pickup', assigned).ok, false, 'outside check-in blocks the driver/requester');
assert.equal(ctx.tdCheckinGate(withOutside, 'pickup', office).ok, true, 'office can override an outside check-in');
assert.equal(ctx.tdCheckinGate(withOutside, 'pickup', office).override, true);
const withUnverified = { ...req, checkIns: [unverifiedCheck] };
assert.equal(ctx.tdCheckinGate(withUnverified, 'pickup', assigned).ok, false, 'pickup needs a precise geofence');
assert.equal(ctx.tdCheckinGate(withUnverified, 'pickup', office).ok, true);
assert.equal(ctx.tdCheckinGate(withUnverified, 'pickup', office).override, true, 'office pickup override with unconfirmed geofence is logged');
assert.equal(ctx.tdCheckinGate({ ...req, checkIns: [{ kind: 'dropoff', inside: null }] }, 'dropoff', assigned).ok, true, 'drop-off check-in with no precise geofence is saved, not blocked');
// Office override needs a signed-in office account (override login).
assert.equal(ctx.tdOfficeSignedIn(office), true, 'signed-in admin can override');
assert.equal(ctx.tdOfficeSignedIn(sales), true, 'signed-in sales can override');
assert.equal(ctx.tdOfficeSignedIn(signedOutOffice), false, 'signed-out office role cannot override');
assert.equal(ctx.tdOfficeSignedIn(guestOffice), false, 'office role without a signed-in account cannot override');
for (const kind of ['pickup', 'dropoff']) {
  for (const [label, sample] of [['no check-in', noChecks], ['outside check-in', withOutside], ['unconfirmed pickup', withUnverified]]) {
    if (kind === 'dropoff' && label === 'unconfirmed pickup') continue;
    const denied = ctx.tdCheckinGate(sample, kind, signedOutOffice);
    assert.equal(denied.ok, false, `signed-out office cannot override ${label} ${kind}`);
    assert.ok(denied.message.includes('Sign in to the office account'), `signed-out override message says to sign in (${label} ${kind})`);
    assert.equal(ctx.tdCheckinGate(sample, kind, guestOffice).ok, false, `office role without sign-in cannot override ${label} ${kind}`);
  }
}
assert.equal(ctx.tdCheckinGate(withOutside, 'dropoff', office).ok, true, 'signed-in office can still override an outside drop-off check-in');
assert.equal(ctx.tdCheckinGate(withOutside, 'dropoff', office).override, true);
const statusOut = ctx.tdCheckinStatusText({ ...outsideCheck, kind: 'pickup' });
assert.ok(statusOut.includes('Outside geofence') && statusOut.includes('900 m'));
// Office check-in override log records the latest check-in detail and shows on the request log.
ctx.esc = (v) => String(v ?? '');
ctx.badge = (text) => text;
ctx.fmtDateTime = (v) => String(v || '');
const overrideReq = { ...req, checkIns: [{ ...outsideCheck, at: iso(0), by: 'Alex Rigrunner', radiusM: 150 }] };
const overrideGate = ctx.tdCheckinGate(overrideReq, 'pickup', office);
const overrideEntry = ctx.tdCheckinRecordOverride(overrideReq, 'pickup', 'Pat Partner', overrideGate, 'Pickup release signed');
assert.ok(overrideEntry && overrideEntry.note.includes('outside geofence') && overrideEntry.note.includes('900 m'), 'override note includes outside check-in distance');
assert.ok(overrideEntry.note.includes('Alex Rigrunner'), 'override note includes driver name');
assert.equal(overrideEntry.by, 'Pat Partner');
assert.equal(overrideReq.checkinOverrides.length, 1);
assert.equal(overrideReq.checkinOverrides[0].checkIn.inside, false);
assert.equal(overrideReq.checkinOverrides[0].checkIn.distanceM, 900);
const overrideHtml = ctx.tdCheckinRequestHtml(overrideReq);
assert.ok(overrideHtml.includes('Office check-in overrides') && overrideHtml.includes('Pickup override'), 'request check-in log shows override line');
assert.ok(overrideHtml.includes('900 m') && overrideHtml.includes('Pat Partner'), 'override line shows check-in detail and signer');
const noCheckReq = { ...req, checkIns: [] };
const noCheckOverride = ctx.tdCheckinRecordOverride(noCheckReq, 'dropoff', 'Alex Rigrunner', ctx.tdCheckinGate(noCheckReq, 'dropoff', office), 'Drop-off signed', 'Alex Rigrunner');
assert.ok(noCheckOverride.note.includes('no driver check-in on file'));
assert.ok(ctx.tdCheckinRequestHtml(noCheckReq).includes('Drop-off override') && ctx.tdCheckinRequestHtml(noCheckReq).includes('no driver check-in on file'), 'override log renders a no-check-in override');
// Office override log names the signed-in office account, not only the typed signature.
const officeOverrideReq = { ...req, checkIns: [{ ...outsideCheck, at: iso(0), by: 'Alex Rigrunner', radiusM: 150 }] };
const officeOverrideEntry = ctx.tdCheckinRecordOverride(officeOverrideReq, 'pickup', 'Pat Partner', ctx.tdCheckinGate(officeOverrideReq, 'pickup', office), 'Pickup release signed', 'Pat Partner', 'Sunny Okafor');
assert.equal(officeOverrideEntry.by, 'Sunny Okafor', 'override log uses the signed-in office account name');
assert.equal(officeOverrideEntry.signedName, 'Pat Partner', 'override log keeps the typed signature name separately');
assert.equal(officeOverrideEntry.officeName, 'Sunny Okafor');
const officeOverrideHtml = ctx.tdCheckinRequestHtml(officeOverrideReq);
assert.ok(officeOverrideHtml.includes('Sunny Okafor') && officeOverrideHtml.includes('Pickup override'), 'override log shows the office account name');
assert.ok(!officeOverrideHtml.includes('Pat Partner'), 'override log does not show the typed partner name as the office');
assert.equal(ctx.tdOfficeAccountName({ profile: { name: 'Sunny Okafor' }, auth: { email: 'owner@example.com' } }), 'Sunny Okafor');
assert.equal(ctx.tdOfficeAccountName({ ownerName: 'Owner Account' }), 'Owner Account');
assert.equal(ctx.tdOfficeAccountName({ auth: { email: 'desk@example.com' } }), 'desk@example.com');
assert.equal(ctx.tdOfficeAccountName({}), 'Tiger Striped office');

// Access rules: only office and assigned driver see precise trip data.
assert.equal(ctx.tdCanSeePreciseTrip(req, office), true);
assert.equal(ctx.tdCanSeePreciseTrip(req, sales), true);
assert.equal(ctx.tdCanSeePreciseTrip(req, assigned), true);
assert.equal(ctx.tdCanSeePreciseTrip(req, otherDriver), false);
assert.equal(ctx.tdCanSeePreciseTrip(req, requester), false);
assert.equal(ctx.tdCanSeePreciseTrip(req, customer), false);
assert.equal(ctx.tdCanOpenRoute(req, office), true);
assert.equal(ctx.tdCanOpenRoute(req, assigned), true);
assert.equal(ctx.tdCanOpenRoute(req, requester), true, 'requester may open their own saved route');
assert.equal(ctx.tdCanOpenRoute(req, customer), false, 'unrelated customer may not open the route');
assert.equal(ctx.tdCanOpenRoute(req, otherDriver), false, 'other driver may not open the route');
assert.equal(ctx.tdCanOpenRoute({ ...req, route: null }, office), false);

// Driver alert visibility.
const stopAlert = { driverId: 'D-1', roles: ['admin', 'sales'], title: 'stop' };
assert.equal(ctx.tdAlertDriverVisible(stopAlert, office, null), true);
assert.equal(ctx.tdAlertDriverVisible(stopAlert, sales, null), true);
assert.equal(ctx.tdAlertDriverVisible(stopAlert, assigned, assigned._driver), true);
assert.equal(ctx.tdAlertDriverVisible(stopAlert, otherDriver, otherDriver._driver), false);
assert.equal(ctx.tdAlertDriverVisible(stopAlert, requester, null), false);
assert.equal(ctx.tdAlertDriverVisible(stopAlert, customer, null), false);
assert.equal(ctx.tdAlertDriverVisible({ title: 'general' }, customer, null), null, 'non-driver alerts keep the old filter');

// Trip map data.
const trip = {
  startedAt: iso(0), endedAt: iso(600000), kmDriven: 9.876,
  points: [
    { lat: 51.04575, lon: -114.06609, at: iso(0) },
    { lat: 51.0865, lon: -114.022, at: iso(600000) }
  ]
};
const mapRoute = ctx.tdTrackTripMapRoute(trip);
assert.ok(mapRoute && mapRoute.geometry.length === 2);
assert.equal(mapRoute.distanceKm, 9.876);
assert.equal(mapRoute.durationSeconds, 600, 'trip duration is rounded minutes x 60');
assert.equal(mapRoute.markers.length, 2);
assert.equal(mapRoute.pickup.lat, 51.04575);
assert.equal(mapRoute.dropoff.lat, 51.0865);
assert.equal(ctx.tdTrackStopText({ stops: [{ alerted: true }, { alerted: false }] }), '2 stops · 1 office alert');

// Esri route parser.
const { parseEsriRoute } = await import('../shared/td-route.js');
const direct = parseEsriRoute({
  routes: { features: [{
    attributes: { Total_Kilometers: 12.4, Total_TravelTime: 18 },
    geometry: { paths: [[[-114.06609, 51.04575], [-114.04, 51.07], [-114.022, 51.0865]]] }
  }] }
});
assert.ok(direct);
assert.equal(direct.distanceKm, 12.4);
assert.equal(direct.durationSeconds, 1080);
assert.ok(direct.coordinates.length >= 3);
assert.equal(direct.coordinates[0][0], -114.06609);
const legacy = parseEsriRoute({
  routeResults: [{ route: {
    attributes: { Total_Miles: 10, Total_TravelTime: 15 },
    geometry: { paths: [[[-114.06, 51.04], [-114.02, 51.08]]] }
  } }]
});
assert.ok(legacy);
assert.ok(Math.abs(legacy.distanceKm - 16.1) < 0.01, `miles convert to km: ${legacy.distanceKm}`);
assert.equal(legacy.durationSeconds, 900);
assert.equal(parseEsriRoute({ error: { message: 'Token Required' } }), null);
assert.equal(parseEsriRoute({ routes: { features: [{ attributes: { Total_Kilometers: 5 }, geometry: { paths: [[[-114, 51]]] } }] } }), null, 'one point is not a route');
assert.equal(parseEsriRoute(null), null);

// ---- Focused regression tests for three confirmed tb932 audit gaps ----

// Gap 1: saved route geocoder precision is carried into the check-in geofence.
const PICK = { lat: 51.04575, lon: -114.06609 };
const DROP = { lat: 51.0865, lon: -114.022 };
const chkReq = (precision, pickupState = {}) => ({
  id: 'TD-CHK', driverId: 'D-1', driverName: 'Alex Rigrunner', status: 'In transit',
  pickupAddress: '200 8 Ave SW, Calgary, AB', dropoffAddress: '2000 Airport Rd NE, Calgary, AB',
  pickup: { driverSignedAt: '', buyerSignedAt: '', ...pickupState }, dropoff: {},
  route: {
    pickup: { lat: PICK.lat, lon: PICK.lon, label: 'Pickup', precision },
    dropoff: { lat: DROP.lat, lon: DROP.lon, label: 'Drop-off', precision }
  },
  checkIns: []
});
const exactCenter = await ctx.tdCheckinCenter(chkReq('exact'), 'pickup');
assert.equal(exactCenter.precision, 'exact');
assert.equal(exactCenter.precise, true, 'exact saved route point is precise');
const streetCenter = await ctx.tdCheckinCenter(chkReq('street'), 'pickup');
assert.equal(streetCenter.precision, 'street');
assert.equal(streetCenter.precise, false, 'street saved route point is not precise');
const unknownCenter = await ctx.tdCheckinCenter({ ...chkReq('exact'), route: { pickup: { lat: PICK.lat, lon: PICK.lon, label: 'Pickup' }, dropoff: chkReq('exact').route.dropoff } }, 'pickup');
assert.equal(unknownCenter.precision, 'unknown');
assert.equal(unknownCenter.precise, false, 'saved route point without precision is not precise');
assert.ok(ctx.tdCheckinStatusText({ kind: 'pickup', inside: null, center: { precision: 'street' } }).includes('not precise enough'));

const driverA = { id: 'D-1', name: 'Alex Rigrunner' };
const tIso = (min) => new Date(Date.parse('2026-12-31T10:00:00.000Z') + min * 60000).toISOString();
let stateReqs = [];
let toasts = [];
let audits = [];
let alerts = [];
let saves = 0;
let geoCalls = 0;
let geoFix = { lat: PICK.lat, lon: PICK.lon };
ctx.tdState = () => ({ requests: stateReqs });
ctx.toast = (title, body, tone) => { toasts.push({ title, body, tone }); };
ctx.save = () => { saves += 1; };
ctx.addAudit = (entry) => { audits.push(entry); };
ctx.addAlert = (entry) => { alerts.push(entry); };
ctx.tdTrackOffline = () => false;
ctx.tdTrackRunActive = (r) => Boolean(r && r.driverId && !['Completed', 'Cancelled'].includes(r.status || ''));
ctx.tdCity = () => ({ name: 'Calgary' });
ctx.tdRouteGeocode = async () => null;
ctx.navigator = { geolocation: { getCurrentPosition(ok) { geoCalls += 1; ok({ coords: { latitude: geoFix.lat, longitude: geoFix.lon, accuracy: 5 } }); } } };
const resetChk = () => { toasts = []; audits = []; alerts = []; saves = 0; geoCalls = 0; };

// Street-level saved route point saves time only: no comparison, no alert, no block.
stateReqs = [chkReq('street', { driverSignedAt: tIso(0) })];
geoFix = { lat: PICK.lat, lon: PICK.lon };
resetChk();
await ctx.tdCheckinRun('TD-CHK', 'pickup', driverA);
const streetCheck = stateReqs[0].checkIns[0];
assert.ok(streetCheck, 'street check-in was saved');
assert.equal(streetCheck.center.precision, 'street');
assert.equal(streetCheck.inside, null, 'street saved route point is time-only');
assert.equal(streetCheck.distanceM, null);
assert.equal(alerts.length, 0, 'street saved route point creates no outside alert');
assert.equal(saves, 1);

// Exact saved route point far away saves an outside result and alerts the office + assigned driver.
stateReqs = [chkReq('exact', { driverSignedAt: tIso(0) })];
geoFix = { lat: 51.0005, lon: -114.1555 };
resetChk();
await ctx.tdCheckinRun('TD-CHK', 'pickup', driverA);
const exactCheck = stateReqs[0].checkIns[0];
assert.equal(exactCheck.center.precision, 'exact');
assert.equal(exactCheck.inside, false, 'exact saved route point far away is outside');
assert.ok(exactCheck.distanceM > 150);
assert.equal(alerts.length, 1, 'outside exact check-in alerts');
assert.equal(alerts[0].driverId, 'D-1');
assert.ok(alerts[0].roles.includes('admin') && alerts[0].roles.includes('sales'));

// Gap 3: check-in action rejects out-of-stage check-ins before reading location or saving.
assert.equal(ctx.tdCheckinStageAllowed({ pickup: {}, dropoff: {} }, 'pickup'), true);
assert.equal(ctx.tdCheckinStageAllowed({ pickup: {}, dropoff: {} }, 'dropoff'), false);
assert.equal(ctx.tdCheckinStageAllowed({ pickup: { driverSignedAt: tIso(0), buyerSignedAt: tIso(1) }, dropoff: {} }, 'dropoff'), true);
assert.equal(ctx.tdCheckinStageAllowed({ pickup: { driverSignedAt: tIso(0), buyerSignedAt: tIso(1) }, dropoff: {} }, 'pickup'), false);
assert.equal(ctx.tdCheckinStageAllowed({ pickup: { driverSignedAt: tIso(0), buyerSignedAt: tIso(1) }, dropoff: { driverSignedAt: tIso(2) } }, 'dropoff'), false);
assert.equal(ctx.tdCheckinStageAllowed({ pickup: {}, dropoff: { buyerSignedAt: tIso(2) } }, 'pickup'), false);
stateReqs = [chkReq('exact', { driverSignedAt: tIso(0) })];
geoFix = { lat: DROP.lat, lon: DROP.lon };
resetChk();
await ctx.tdCheckinRun('TD-CHK', 'dropoff', driverA);
assert.equal(stateReqs[0].checkIns.length, 0, 'drop-off check-in rejected before pickup release');
assert.equal(geoCalls, 0, 'rejected stage does not ask for location');
assert.equal(saves, 0, 'rejected stage does not save');
assert.equal(toasts.at(-1).title, 'Check-in not open');
stateReqs = [chkReq('exact', { driverSignedAt: tIso(0), buyerSignedAt: tIso(1) })];
resetChk();
await ctx.tdCheckinRun('TD-CHK', 'pickup', driverA);
assert.equal(stateReqs[0].checkIns.length, 0, 'pickup check-in closed after pickup release');
assert.equal(geoCalls, 0);
assert.equal(toasts.at(-1).title, 'Check-in not open');
// Drop-off check-in opens after both pickup signatures and saves an inside result.
stateReqs = [chkReq('exact', { driverSignedAt: tIso(0), buyerSignedAt: tIso(1) })];
geoFix = { lat: DROP.lat, lon: DROP.lon };
resetChk();
await ctx.tdCheckinRun('TD-CHK', 'dropoff', driverA);
assert.equal(stateReqs[0].checkIns.length, 1, 'drop-off check-in allowed after pickup release');
assert.equal(stateReqs[0].checkIns[0].inside, true);
assert.equal(saves, 1);
assert.equal(geoCalls, 1);
assert.equal(toasts.at(-1).title, 'Checked in at drop-off');
assert.equal(alerts.length, 0);
// Pickup and drop-off check-ins are both closed once the driver has signed drop-off.
stateReqs = [chkReq('exact', { driverSignedAt: tIso(0), buyerSignedAt: tIso(1) })];
stateReqs[0].dropoff = { driverSignedAt: tIso(2) };
resetChk();
await ctx.tdCheckinRun('TD-CHK', 'dropoff', driverA);
assert.equal(stateReqs[0].checkIns.length, 0);
await ctx.tdCheckinRun('TD-CHK', 'pickup', driverA);
assert.equal(stateReqs[0].checkIns.length, 0);

// Gap 2: Today alertsFor shows driver alerts to the assigned driver before the role check.
const todaySrc = fs.readFileSync('src/js/views/today.js', 'utf8');
const alertsStart = todaySrc.indexOf('var alertsFor =');
const alertsEnd = todaySrc.indexOf('\n  var warrantyMissing', alertsStart);
assert.ok(alertsStart >= 0 && alertsEnd > alertsStart, 'alertsFor source found');
vm.runInContext(todaySrc.slice(alertsStart, alertsEnd), ctx);
ctx.officeMoneyAlert = () => false;
ctx.partnerPayAlert = () => false;
ctx.mySalesAssociate = () => null;
ctx.currentPersona = () => ({ contractorId: 'C-P1' });
const tStop = { id: 'AL-STOP', driverId: 'D-1', roles: ['admin', 'sales'], title: 'Tool delivery driver stopped' };
const tGeo = { id: 'AL-GEO', driverId: 'D-1', roles: ['admin', 'sales'], title: 'Tool delivery driver outside drop-off geofence' };
const tOther = { id: 'AL-OTHER', driverId: 'D-2', roles: ['admin', 'sales'], title: 'Other driver stopped' };
const tGeneral = { id: 'AL-GEN', title: 'General shop notice', roles: null, driverId: '' };
const todayDriver = { role: 'contractor', _driver: { id: 'D-1' }, alerts: [tStop, tGeo, tOther, tGeneral] };
assert.deepEqual(Array.from(ctx.alertsFor(todayDriver)).map((a) => a.id), ['AL-STOP', 'AL-GEO', 'AL-GEN'], 'assigned driver sees own driver alerts and general notice on Today');
assert.deepEqual(Array.from(ctx.alertsFor({ role: 'contractor', _driver: { id: 'D-2' }, alerts: [tStop, tGeo, tOther] })).map((a) => a.id), ['AL-OTHER'], 'other driver sees only own driver alerts');
assert.equal(ctx.alertsFor({ role: 'admin', alerts: [tStop, tGeo, tOther] }).length, 3, 'office sees all driver alerts');
assert.equal(ctx.alertsFor({ role: 'contractor', email: 'partner@example.com', alerts: [tStop, tGeo] }).length, 0, 'partner without active driver sees no driver alerts');
assert.equal(ctx.alertsFor({ role: 'customer', customerSession: 'customer@example.com', alerts: [tStop, tGeo] }).length, 0, 'customer sees no driver alerts');

// Route and trip access guards in tool-delivery.js fail closed when access helpers are missing.
const tdSrc = fs.readFileSync('src/js/views/tool-delivery.js', 'utf8');
assert.ok(tdSrc.includes('tdOfficeAccountName') && tdSrc.includes('signed as'), 'override audit names the office account and keeps the typed signature');
const accessStart = tdSrc.indexOf('"td-route-open":');
const accessEnd = tdSrc.indexOf('"td-doc-open":', accessStart);
assert.ok(accessStart >= 0 && accessEnd > accessStart, 'route and trip handler source found');
vm.runInContext(`var __tdAccessHandlers = {${tdSrc.slice(accessStart, accessEnd)}};`, ctx);
const accessReq = {
  id: 'TD-ACC', driverId: 'D-1', requesterEmail: 'partner@example.com',
  route: req.route, pickupAddress: 'Pickup', dropoffAddress: 'Drop-off',
  trip: { id: 'TRIP-ACC', startedAt: iso(0), points: [p0] }
};
let accessRole = office;
let accessToasts = [];
let accessModals = [];
let accessTimers = [];
ctx.get = () => accessRole;
ctx.tdState = () => ({ requests: [accessReq] });
ctx.toast = (title, body, tone) => { accessToasts.push({ title, body, tone }); };
ctx.openModal = (modal) => { accessModals.push(modal); };
ctx.tdRouteModalHtml = () => '<div data-test-route-modal>route</div>';
ctx.tdTripModalHtml = () => '<div data-test-trip-modal>trip</div>';
ctx.tdRoutePaintSoon = () => {};
ctx.tdTrackTrips = () => [{ id: 'TRIP-ACC', startedAt: iso(0), points: [p0] }];
ctx.setTimeout = (fn) => { accessTimers.push(fn); return accessTimers.length; };
const resetAccess = (role = office) => { accessRole = role; accessToasts = []; accessModals = []; accessTimers = []; };
const accessHandlers = ctx.__tdAccessHandlers;
// Missing route access helper fails closed.
resetAccess(office);
vm.runInContext('var __savedCanOpenRoute = tdCanOpenRoute; tdCanOpenRoute = undefined;', ctx);
accessHandlers['td-route-open']('TD-ACC');
assert.equal(accessModals.length, 0, 'route map stays closed when route access helper is missing');
assert.equal(accessToasts.at(-1).title, 'Route access unavailable');
assert.ok(accessToasts.at(-1).body.includes('Reload the page'));
vm.runInContext('tdCanOpenRoute = __savedCanOpenRoute;', ctx);
// Missing trip access helper fails closed.
resetAccess(office);
vm.runInContext('var __savedCanSeePreciseTrip = tdCanSeePreciseTrip; tdCanSeePreciseTrip = undefined;', ctx);
accessHandlers['td-trip-open']('TD-ACC');
assert.equal(accessModals.length, 0, 'trip map stays closed when trip access helper is missing');
assert.equal(accessToasts.at(-1).title, 'Trip access unavailable');
assert.ok(accessToasts.at(-1).body.includes('Reload the page'));
vm.runInContext('tdCanSeePreciseTrip = __savedCanSeePreciseTrip;', ctx);
// Existing ownership rules still deny and allow correctly.
resetAccess(customer);
accessHandlers['td-route-open']('TD-ACC');
assert.equal(accessModals.length, 0, 'customer cannot open saved route');
assert.equal(accessToasts.at(-1).title, 'Not your route');
resetAccess(customer);
accessHandlers['td-trip-open']('TD-ACC');
assert.equal(accessModals.length, 0, 'customer cannot open trip history');
assert.equal(accessToasts.at(-1).title, 'Office or assigned driver only');
resetAccess(requester);
accessHandlers['td-route-open']('TD-ACC');
assert.equal(accessModals.length, 1, 'requester may open own route');
assert.equal(accessModals[0].title, 'Saved route · TD-ACC');
resetAccess(assigned);
accessHandlers['td-trip-open']('TD-ACC');
assert.equal(accessModals.length, 1, 'assigned driver may open trip history');
assert.equal(accessModals[0].title, 'Trip history · TD-ACC');

// Trip history card renderer also fails closed when the access helper or viewer is missing.
const historyCtx = {
  esc: (v) => String(v ?? ''), icon: () => '', fmtDateTime: () => '', badge: () => '',
  tdTrackKmText: (km) => `${Number(km) || 0} km`, tdTrackStopText: () => '',
  tdCanSeePreciseTrip: ctx.tdCanSeePreciseTrip
};
vm.createContext(historyCtx);
vm.runInContext(fs.readFileSync('src/js/td-trip-history.js', 'utf8'), historyCtx);
const historyReq = { id: 'TD-H', driverId: 'D-1', trip: { id: 'TRIP-H', startedAt: iso(0), points: [p0], kmDriven: 1 } };
assert.equal(historyCtx.tdTripHistoryHtml(historyReq, customer), '', 'trip history card hides precise data from customer');
assert.ok(historyCtx.tdTripHistoryHtml(historyReq, office).includes('Trip history'), 'trip history card shows to office');
historyCtx.tdCanSeePreciseTrip = undefined;
assert.equal(historyCtx.tdTripHistoryHtml(historyReq, office), '', 'trip history card hides precise data when access helper is missing');
assert.equal(historyCtx.tdTripHistoryHtml(historyReq, null), '', 'trip history card hides precise data without a viewer');

// Offline route tile plan, route snapshot cache and tile warming.
const tileStore = new Map();
const tileCacheMock = {
  async match(req) { return tileStore.get(typeof req === 'string' ? req : req.url) || null; },
  async put(req, res) { tileStore.set(typeof req === 'string' ? req : req.url, res); },
  async keys() { return [...tileStore.keys()].map((url) => ({ url })); },
  async delete(req) { tileStore.delete(typeof req === 'string' ? req : req.url); return true; }
};
let tileFetches = 0;
const offlineStorage = new Map();
const routeCtx = {
  console, Date, Math, Number, String, Array, Boolean, Object, JSON, Map, Set, URL, AbortController,
  setTimeout, clearTimeout, requestAnimationFrame: () => 0,
  navigator: { onLine: true },
  document: { body: null, addEventListener() {}, querySelectorAll() { return []; } },
  window: { addEventListener() {} },
  localStorage: {
    getItem(k) { return offlineStorage.has(k) ? offlineStorage.get(k) : null; },
    setItem(k, v) { offlineStorage.set(k, String(v)); },
    removeItem(k) { offlineStorage.delete(k); }
  },
  caches: { open: async () => tileCacheMock },
  fetch: async () => { tileFetches += 1; return { ok: true, type: 'cors', clone() { return { ok: true, type: 'cors', clone() { return this; } }; } }; }
};
vm.createContext(routeCtx);
vm.runInContext(fs.readFileSync('src/js/td-route.js', 'utf8'), routeCtx);
const offRoute = {
  provider: 'Esri World Street Map tiles · Esri World Route', routingProvider: 'Esri',
  distanceKm: 12.4, durationSeconds: 1080, etaAt: iso(0), pickupTime: iso(0),
  pickup: { lat: 51.04575, lon: -114.06609, label: 'Pickup' }, dropoff: { lat: 51.0865, lon: -114.022, label: 'Drop-off' },
  geometry: [[-114.06609, 51.04575], [-114.052, 51.056], [-114.04, 51.07], [-114.022, 51.0865]]
};
const phonePlan = routeCtx.tdRouteTilePlan(offRoute.geometry, 390, 190);
assert.ok(phonePlan && phonePlan.tiles.length >= 1, 'phone route tile plan has tiles');
assert.ok(phonePlan.tiles.every((t) => t.url.startsWith('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/')), 'tile plan uses Esri World Street Map tile URLs');
const warmUrls = routeCtx.tdRouteTileUrlsForRoute(offRoute);
assert.ok(warmUrls.includes(phonePlan.tiles[0].url), 'route warm URLs include phone plan tiles');
// Cache gap fill: a missing tile falls back to a saved lower-zoom parent tile.
const gapPlan = routeCtx.tdRouteTileFallbackPlan('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/11/374/685');
assert.equal(gapPlan.length, 2, 'two parent zoom levels are planned');
assert.equal(gapPlan[0].dz, 1);
assert.ok(gapPlan[0].url.endsWith('/tile/10/187/342'), 'parent tile URL at one zoom out: ' + gapPlan[0].url);
assert.equal(gapPlan[0].sx, 128);
assert.equal(gapPlan[0].sy, 0);
assert.equal(gapPlan[0].sw, 128);
assert.ok(gapPlan[1].url.endsWith('/tile/9/93/171'), 'grandparent tile URL at two zooms out: ' + gapPlan[1].url);
assert.equal(gapPlan[1].sx, 64);
assert.equal(gapPlan[1].sy, 128);
assert.equal(gapPlan[1].sw, 64);
assert.equal(routeCtx.tdRouteTileFallbackPlan('not-a-tile-url').length, 0);
assert.ok(routeCtx.tdRouteTileFallbackPlan(phonePlan.tiles[0].url).every((p) => warmUrls.includes(p.url)), 'route warm URLs include parent tile fallbacks');
const savedSnap = routeCtx.tdRouteOfflineSave('TD-OFF-1', offRoute, { tileStatus: 'saving' });
assert.equal(savedSnap.tileStatus, 'saving');
assert.equal(routeCtx.tdRouteOfflineGet('TD-OFF-1').geometry.length, offRoute.geometry.length, 'route snapshot keeps geometry');
for (let i = 2; i <= 10; i += 1) routeCtx.tdRouteOfflineSave(`TD-OFF-${i}`, offRoute, { tileStatus: 'saving' });
assert.equal(routeCtx.tdRouteOfflineGet('TD-OFF-1'), null, 'route snapshot cache keeps only the newest 8');
assert.equal(routeCtx.tdRouteOfflineGet('TD-OFF-10').distanceKm, 12.4, 'stored route object is the saved route');
const warm1 = await routeCtx.tdRoutePrepareOffline('TD-WARM', offRoute);
assert.equal(warm1.total, warmUrls.length, 'warm plan covers all size variants');
assert.equal(warm1.fetched, warmUrls.length);
assert.equal(warm1.saved, true, 'warm route snapshot saved');
assert.equal(routeCtx.tdRouteOfflineInfo('TD-WARM').tileStatus, 'ready', 'warm route becomes offline ready');
assert.equal(routeCtx.tdRouteOfflineInfo('TD-WARM').tilesCached, warmUrls.length);
const warmCount = tileFetches;
const warm2 = await routeCtx.tdRoutePrepareOffline('TD-WARM', offRoute);
assert.equal(warm2.cached, warmUrls.length, 'second warm uses cached tiles');
assert.equal(tileFetches, warmCount, 'second warm makes no more tile requests');
// One exact tile removed from the cache is filled from a saved parent tile offline.
tileStore.delete(warmUrls[0]);
routeCtx.noServiceOn = () => true;
const gapWarm = await routeCtx.tdRoutePrepareOffline('TD-GAP', offRoute);
assert.equal(gapWarm.failed, 0, 'a missing tile covered by a saved parent tile is not a failure');
assert.ok(gapWarm.filled >= 1, 'a missing tile is counted as filled from a parent tile');
assert.equal(routeCtx.tdRouteOfflineInfo('TD-GAP').tileStatus, 'ready', 'parent tile coverage keeps Offline ready');
routeCtx.noServiceOn = () => false;
tileStore.clear();
routeCtx.noServiceOn = () => true;
const offlineWarm = await routeCtx.tdRoutePrepareOffline('TD-OFFLINE', offRoute);
assert.equal(offlineWarm.failed, warmUrls.length, 'offline warm does not fetch missing tiles');
assert.equal(tileFetches, warmCount, 'offline warm makes no network request');
assert.equal(routeCtx.tdRouteOfflineInfo('TD-OFFLINE').tileStatus, 'none');
routeCtx.noServiceOn = () => false;
// Saved time updates on every new save, not the old route savedAt.
routeCtx.tdRouteOfflineSave('TD-TIME', { ...offRoute, savedAt: '2020-01-01T00:00:00.000Z' }, { tileStatus: 'saving' });
assert.notEqual(routeCtx.tdRouteOfflineInfo('TD-TIME').savedAt, '2020-01-01T00:00:00.000Z', 'resaving updates savedAt');
// Removing a snapshot clears it from the device store.
assert.equal(routeCtx.tdRouteOfflineRemove('TD-TIME'), true);
assert.equal(routeCtx.tdRouteOfflineGet('TD-TIME'), null, 'route snapshot removed on completion or reassign');
// Opaque cached tile is replaced with a readable copy when online.
tileStore.clear();
tileStore.set(warmUrls[0], { type: 'opaque', ok: false });
const opaqueWarm = await routeCtx.tdRouteWarmTiles(offRoute, 'TD-OPAQUE');
assert.ok(opaqueWarm.fetched >= 1, 'opaque cached tile is fetched again');
assert.notEqual(tileStore.get(warmUrls[0]).type, 'opaque', 'cache holds a readable tile after refresh');
// Concurrent page/worker cache put: a failed page put still counts a readable copy.
tileStore.clear();
const realPut = tileCacheMock.put;
tileCacheMock.put = async (req, res) => {
  tileStore.set(typeof req === 'string' ? req : req.url, { type: 'cors', ok: true });
  throw new Error('concurrent put');
};
const concurrentWarm = await routeCtx.tdRouteWarmTiles(offRoute, 'TD-CONC');
tileCacheMock.put = realPut;
assert.equal(concurrentWarm.fetched, warmUrls.length, 'concurrent cache put with a readable stored copy is counted');

// A tile fetch that fails or times out still counts as covered by a saved parent tile.
tileStore.clear();
const realFetch = routeCtx.fetch;
const timeoutParent = routeCtx.tdRouteTileFallbackPlan(warmUrls[0])[0];
tileStore.set(timeoutParent.url, { type: 'cors', ok: true });
routeCtx.fetch = async (url) => {
  if (String(url) === warmUrls[0]) throw new Error('timeout');
  return { ok: true, type: 'cors', clone() { return { ok: true, type: 'cors', clone() { return this; } }; } };
};
const timeoutWarm = await routeCtx.tdRouteWarmTiles(offRoute, 'TD-TIMEOUT');
assert.equal(timeoutWarm.failed, 0, 'a timed-out tile with a saved parent tile is not a failure');
assert.ok(timeoutWarm.filled >= 1, 'a timed-out tile with a saved parent tile counts as filled');
const timeoutPrep = await routeCtx.tdRoutePrepareOffline('TD-TIMEOUT', offRoute);
assert.equal(timeoutPrep.status, 'ready', 'a timed-out tile covered by a parent tile stays Offline ready');
// A parent tile queued later in the same warm still covers a tile that failed first.
tileStore.clear();
routeCtx.fetch = async (url) => {
  if (String(url) === warmUrls[0]) throw new Error('timeout');
  return { ok: true, type: 'cors', clone() { return { ok: true, type: 'cors', clone() { return this; } }; } };
};
const lateParentWarm = await routeCtx.tdRouteWarmTiles(offRoute, 'TD-LATE-PARENT');
assert.equal(lateParentWarm.failed, 0, 'a parent tile fetched later in the warm covers an early failed tile');
assert.ok(lateParentWarm.filled >= 1, 'early failed tile is counted filled once its parent is saved');
routeCtx.fetch = realFetch;

// Slow tile fetches stop at the warm budget instead of draining in waves for a minute.
tileStore.clear();
const realBudget = routeCtx.TD_ROUTE_WARM_BUDGET_MS;
routeCtx.TD_ROUTE_WARM_BUDGET_MS = 120;
routeCtx.fetch = (url, init) => new Promise((resolve, reject) => {
  const sig = init && init.signal;
  if (sig) sig.addEventListener('abort', () => reject(new Error('aborted')));
});
const slowStart = Date.now();
const slowWarm = await routeCtx.tdRouteWarmTiles(offRoute, 'TD-SLOW');
const slowElapsed = Date.now() - slowStart;
assert.equal(slowWarm.failed, warmUrls.length, 'slow tile warm stops at the warm budget and counts missing tiles');
assert.ok(slowElapsed < 3000, 'slow tile warm finishes within the warm budget: ' + slowElapsed + ' ms');
routeCtx.fetch = realFetch;
routeCtx.TD_ROUTE_WARM_BUDGET_MS = realBudget;

// Two renders of the same route reuse the busy warm job; a forced save starts its own.
tileStore.clear();
routeCtx.fetch = async () => {
  await new Promise((resolve) => setTimeout(resolve, 15));
  return { ok: true, type: 'cors', clone() { return { ok: true, type: 'cors', clone() { return this; } }; } };
};
const dupA = routeCtx.tdRoutePrepareOffline('TD-DUP', offRoute);
const dupB = routeCtx.tdRoutePrepareOffline('TD-DUP', offRoute);
assert.equal(dupA, dupB, 'a second render of the same route reuses the busy warm job');
const dupForce = routeCtx.tdRoutePrepareOffline('TD-DUP', offRoute, { force: true });
assert.notEqual(dupForce, dupA, 'a forced save starts its own warm job');
const [dupRA, dupRB, dupRF] = await Promise.all([dupA, dupB, dupForce]);
assert.equal(dupRA, dupRB, 'both renders get the same warm result');
assert.equal(dupRF.saved, true, 'forced save still saves the route');

// A new modal map or resized map during a slow warm starts a warm for its own tiles.
tileStore.clear();
let modGateResolve = null;
const modGate = new Promise((resolve) => { modGateResolve = resolve; });
let modFetches = [];
routeCtx.fetch = (url, opts) => new Promise((resolve, reject) => {
  modFetches.push(String(url));
  if (opts && opts.signal) opts.signal.addEventListener('abort', () => reject(new Error('aborted')));
  modGate.then(() => resolve({ ok: true, type: 'cors', clone() { return { ok: true, type: 'cors', clone() { return this; } }; } }));
});
const modalHost = { __tdRouteTileUrls: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/11/777/333'] };
const realQuery = routeCtx.document.querySelectorAll;
let showModalHost = false;
routeCtx.document.querySelectorAll = (sel) => sel.includes('[data-td-route-map]') && showModalHost ? [modalHost] : [];
const modA = routeCtx.tdRoutePrepareOffline('TD-MODAL', offRoute);
for (let i = 0; i < 20 && modFetches.length === 0; i += 1) await new Promise((resolve) => setTimeout(resolve, 5));
showModalHost = true;
const modB = routeCtx.tdRoutePrepareOffline('TD-MODAL', offRoute);
assert.notEqual(modB, modA, 'a new modal map during a slow warm starts its own warm job');
modGateResolve();
const [modRA, modRB] = await Promise.all([modA, modB]);
routeCtx.document.querySelectorAll = realQuery;
routeCtx.fetch = realFetch;
assert.equal(modRA.status, 'superseded', 'superseded warm does not overwrite the newer status');
assert.ok(modRB.urls.includes(modalHost.__tdRouteTileUrls[0]), 'new modal map tile is in the newer warm plan');
assert.ok(modFetches.includes(modalHost.__tdRouteTileUrls[0]), 'new modal map tile was fetched');
assert.ok(tileStore.has(modalHost.__tdRouteTileUrls[0]), 'new modal map tile is cached by the newer warm');

// A forced save during a slow warm starts at once rather than waiting a second budget.
tileStore.clear();
let forceGateResolve = null;
const forceGate = new Promise((resolve) => { forceGateResolve = resolve; });
let forceFetches = 0;
routeCtx.fetch = (url, opts) => new Promise((resolve, reject) => {
  forceFetches += 1;
  if (opts && opts.signal) opts.signal.addEventListener('abort', () => reject(new Error('aborted')));
  forceGate.then(() => resolve({ ok: true, type: 'cors', clone() { return { ok: true, type: 'cors', clone() { return this; } }; } }));
});
const forceSlow = routeCtx.tdRoutePrepareOffline('TD-FORCE', offRoute);
for (let i = 0; i < 20 && forceFetches === 0; i += 1) await new Promise((resolve) => setTimeout(resolve, 5));
const forceBefore = forceFetches;
const forceJob = routeCtx.tdRoutePrepareOffline('TD-FORCE', offRoute, { force: true });
await new Promise((resolve) => setTimeout(resolve, 30));
const forceStartedEarly = forceFetches > forceBefore;
forceGateResolve();
const [forceRA, forceRB] = await Promise.all([forceSlow, forceJob]);
routeCtx.fetch = realFetch;
assert.equal(forceStartedEarly, true, 'forced save starts its own fetch while the slow warm is still running');
assert.equal(forceRA.status, 'superseded', 'superseded warm does not overwrite the newer status');
assert.equal(forceRB.saved, true, 'forced save still saves the route');

// Offline stripes clear only when every tile on the map has a picture.
const makeTileEl = (host, url) => ({
  dataset: { tdTile: url }, complete: false, naturalWidth: 0, style: {}, src: '',
  closest(sel) { return sel === '[data-td-route-map]' ? host : null; },
  addEventListener() {}
});
const stripeSet = new Set();
const stripeImgs = [];
const stripeHost = {
  classList: { add(c) { stripeSet.add(c); }, remove(c) { stripeSet.delete(c); }, contains(c) { return stripeSet.has(c); } },
  querySelectorAll() { return stripeImgs; }
};
const stripeA = makeTileEl(stripeHost, 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/11/700/400');
const stripeB = makeTileEl(stripeHost, 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/11/701/400');
stripeImgs.push(stripeA, stripeB);
stripeB.complete = true; stripeB.naturalWidth = 256;
routeCtx.tdRouteTileMarkMissing(stripeA);
assert.equal(stripeHost.classList.contains('td-rm-offline'), true, 'a missing tile shows fallback stripes');
stripeA.complete = true; stripeA.naturalWidth = 256; delete stripeA.dataset.tdRouteMissing;
routeCtx.tdRouteMapRefreshOffline(stripeHost);
assert.equal(stripeHost.classList.contains('td-rm-offline'), false, 'stripes clear when every tile has a picture');
stripeA.complete = false; stripeA.naturalWidth = 0; stripeA.dataset.tdRouteMissing = '1';
routeCtx.tdRouteMapRefreshOffline(stripeHost);
assert.equal(stripeHost.classList.contains('td-rm-offline'), true, 'stripes stay while a tile is missing even when another tile is cached');
stripeB.dataset.tdRouteCached = '1';
routeCtx.tdRouteMapRefreshOffline(stripeHost);
assert.equal(stripeHost.classList.contains('td-rm-offline'), true, 'one cached tile does not hide another missing tile');
stripeA.complete = true; stripeA.naturalWidth = 256; delete stripeA.dataset.tdRouteMissing;
stripeB.complete = false; stripeB.naturalWidth = 0;
routeCtx.tdRouteMapRefreshOffline(stripeHost);
assert.equal(stripeHost.classList.contains('td-rm-offline'), true, 'a cached tile without a loaded picture does not clear stripes');
stripeB.complete = true; stripeB.naturalWidth = 256;
routeCtx.tdRouteMapRefreshOffline(stripeHost);
assert.equal(stripeHost.classList.contains('td-rm-offline'), false, 'stripes clear after the cached picture loads');
stripeB.dataset.tdRouteCached = '';

// Slow tile after two waits is marked missing, then a late load clears the stripes.
tileStore.clear();
const realImgTimeout = routeCtx.TD_ROUTE_IMG_TIMEOUT_MS;
routeCtx.TD_ROUTE_IMG_TIMEOUT_MS = 25;
stripeSet.clear(); stripeImgs.length = 0;
const slowA = makeTileEl(stripeHost, 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/12/700/400');
const slowB = makeTileEl(stripeHost, 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/12/701/400');
stripeImgs.push(slowA, slowB);
slowB.complete = true; slowB.naturalWidth = 256;
routeCtx.tdRouteTileSlowCheck(slowA);
await new Promise((resolve) => setTimeout(resolve, 80));
assert.equal(slowA.dataset.tdRouteMissing, '1', 'a slow tile with no saved copy is marked missing after the second wait');
assert.equal(stripeHost.classList.contains('td-rm-offline'), true, 'a slow tile with no saved copy shows stripes');
slowA.complete = true; slowA.naturalWidth = 256; delete slowA.dataset.tdRouteMissing;
routeCtx.tdRouteMapRefreshOffline(stripeHost);
assert.equal(stripeHost.classList.contains('td-rm-offline'), false, 'a late tile load clears the stripes');
routeCtx.TD_ROUTE_IMG_TIMEOUT_MS = realImgTimeout;
// Protected tiles for saved routes survive global trimming.
tileStore.clear();
const protectUrls = ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/9/100/100', 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/9/100/101'];
routeCtx.tdRouteOfflineSave('TD-PROTECT', offRoute, { tileStatus: 'ready', tileUrls: protectUrls, tiles: 2, tilesCached: 2 });
for (let i = 0; i < 325; i += 1) tileStore.set(`https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/2/0/${i}`, { ok: true });
protectUrls.forEach((u) => tileStore.set(u, { ok: true }));
await routeCtx.tdRouteTileTrim(tileCacheMock);
assert.equal(tileStore.size, 320, 'tile cache still bounded at 320');
assert.ok(protectUrls.every((u) => tileStore.has(u)), 'saved route tiles are protected from global eviction');
// Timeout and failed-image retry code paths are present.
const routeSrc = fs.readFileSync('src/js/td-route.js', 'utf8');
assert.ok(routeSrc.includes('TD_ROUTE_TILE_TIMEOUT_MS') && routeSrc.includes('AbortController') && routeSrc.includes('ctrl.abort()'), 'tile fetch has a timeout');
assert.ok(routeSrc.includes('tdRouteRetried') && routeSrc.includes('tdRouteRepaintCached'), 'failed tile images retry after cache fills');
assert.ok(routeSrc.includes('host.__tdRouteData') && routeSrc.includes('else if (host.__tdRouteData) data = host.__tdRouteData'), 'map repaint keeps route data after the first paint removes the JSON script');
// Route line smoothing keeps endpoints exact and stays inside the segment box.
const smoothIn = [[10, 10], [100, 10], [100, 100], [10, 100]];
const smoothOut1 = routeCtx.tdRouteSmoothPoints(smoothIn, 1);
assert.ok(smoothOut1.length > smoothIn.length, 'route smoothing adds points on corners');
assert.equal(JSON.stringify(Array.from(smoothOut1[0])), JSON.stringify(smoothIn[0]), 'route smoothing keeps the pickup point exact');
assert.equal(JSON.stringify(Array.from(smoothOut1[smoothOut1.length - 1])), JSON.stringify(smoothIn[smoothIn.length - 1]), 'route smoothing keeps the drop-off point exact');
assert.ok(smoothOut1.every((pt) => pt[0] >= 10 && pt[0] <= 100 && pt[1] >= 10 && pt[1] <= 100), 'route smoothing stays inside the route box');
assert.equal(routeCtx.tdRouteSmoothPoints([[1, 2], [3, 4]], 2).length, 2, 'a two point route stays a straight line');
// The Satellite button picks a corner away from the road line and pins.
const cornerPts = [{ x: 150, y: 45 }, { x: 130, y: 120 }, { x: 140, y: 160 }];
assert.equal(routeCtx.tdRouteLayerCorner(cornerPts, 274, 190, { x: 132, y: 158 }, { x: 156, y: 44 }), 'tl', 'layer button moves to the clear top-left corner on a phone map');
assert.equal(routeCtx.tdRouteLayerCorner([{ x: 80, y: 120 }], 736, 220, { x: 80, y: 120 }, { x: 90, y: 140 }), 'tr', 'layer button stays top-right when that corner is clear');
assert.ok(routeSrc.includes('tdRouteSmoothPoints(screen.map((p) => [p.x, p.y]))') && routeSrc.includes('tdRouteLayerCorner(screen, W, H, a, b)'), 'route map paint passes array points to the smoothing helper and uses the corner picker');
assert.ok(fs.readFileSync('styles.css', 'utf8').includes('.td-rm-layer.tl{left:8px'), 'layer button has corner position styles');
assert.ok(routeSrc.includes('tdRouteTileFallbackPlan') && routeSrc.includes('tdTileZoomFill') && routeSrc.includes('tdRouteTileParentCovered'), 'cache gaps fill from saved parent tiles');
assert.ok(routeSrc.includes('TD_ROUTE_IMG_TIMEOUT_MS') && routeSrc.includes('tdRouteTileWatch') && routeSrc.includes('tdRouteTileSlowCheck'), 'slow map tiles time out and use the saved copy');
assert.ok(routeSrc.includes('tdRouteOfflineWarmGen') && routeSrc.includes('superseded'), 'newer warm jobs supersede older jobs');
const stateSrc = fs.readFileSync('src/js/state.js', 'utf8');
assert.ok(stateSrc.includes('tsf-td-route-offline-v1') && stateSrc.includes('tiger-striped-route-tiles-v1') && stateSrc.includes('tdRouteResetAll'), 'device reset clears route snapshots and tile cache');
// Device storage failure must not report Offline ready.
const realSetItem = routeCtx.localStorage.setItem;
routeCtx.localStorage.setItem = () => { throw new Error('quota'); };
const quotaWarm = await routeCtx.tdRoutePrepareOffline('TD-QUOTA', offRoute);
routeCtx.localStorage.setItem = realSetItem;
assert.equal(quotaWarm.saved, false, 'snapshot write failure is reported');
assert.equal(quotaWarm.status, 'none', 'snapshot write failure is not offline ready');
assert.equal(routeCtx.tdRouteOfflineInfo('TD-QUOTA'), null);
// Tile cache cap trims the oldest tiles.
tileStore.clear();
for (let i = 0; i < 330; i += 1) tileStore.set(`https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/1/0/${i}`, { ok: true });
await routeCtx.tdRouteTileTrim(tileCacheMock);
assert.equal(tileStore.size, 320, 'tile cache keeps at most 320 tiles');
assert.equal(tileStore.has('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/1/0/0'), false, 'oldest tile is trimmed');
tileStore.clear();

// Service worker tile cache: cache-first, preserves tile cache, survives cache errors.
const swSource = fs.readFileSync('sw.js', 'utf8');
assert.ok(swSource.includes('MAP_TILE_TIMEOUT_MS') && swSource.includes('AbortController') && swSource.includes('ctrl.abort()'), 'service worker tile fetch has a timeout');
const swVersion = (swSource.match(/const VERSION = '([^']+)'/) || [])[1];
const swShellCache = `tiger-striped-${swVersion}`;
const swTileCache = 'tiger-striped-route-tiles-v1';
const swCaches = new Map();
let swFailPut = false;
let swFailOpen = false;
const makeSwCache = () => {
  const store = new Map();
  return {
    store,
    async match(req) { return store.get(typeof req === 'string' ? req : req.url) || null; },
    async put(req, res) { if (swFailPut) throw new Error('quota'); store.set(typeof req === 'string' ? req : req.url, res); },
    async keys() { return [...store.keys()].map((url) => ({ url })); },
    async delete(req) { return store.delete(typeof req === 'string' ? req : req.url); }
  };
};
const swOpen = async (name) => {
  if (swFailOpen) throw new Error('cache unavailable');
  if (!swCaches.has(name)) swCaches.set(name, makeSwCache());
  return swCaches.get(name);
};
const swHandlers = {};
let swFetchImpl = async () => { throw new Error('offline'); };
const swCtx = {
  console, Date, Math, Number, String, Array, Boolean, Object, JSON, Map, Set, URL, Promise, Response, Request, setTimeout, clearTimeout, AbortController,
  self: {
    location: { origin: 'https://app.test' },
    addEventListener(type, fn) { swHandlers[type] = fn; },
    skipWaiting() { return Promise.resolve(); },
    clients: { claim() { return Promise.resolve(); }, matchAll() { return Promise.resolve([]); } },
    registration: { showNotification() { return Promise.resolve(); } }
  },
  caches: {
    open: swOpen,
    keys: async () => [...swCaches.keys()],
    delete: async (name) => swCaches.delete(name),
    match: async (req) => {
      for (const c of swCaches.values()) { const hit = await c.match(req); if (hit) return hit; }
      return undefined;
    }
  },
  fetch: (req) => swFetchImpl(req)
};
vm.createContext(swCtx);
vm.runInContext(swSource, swCtx);
assert.ok(swHandlers.fetch && swHandlers.activate, 'service worker fetch and activate listeners registered');
const swTileUrl = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/11/685/374';
const swEvent = (url) => {
  const ev = { request: { method: 'GET', url, mode: 'cors', destination: 'image' }, responsePromise: null, waitUntil() {}, respondWith(p) { this.responsePromise = p; } };
  swHandlers.fetch(ev);
  return ev.responsePromise;
};
const shellCache = await swOpen(swShellCache);
await shellCache.put('https://app.test/', new Response('shell'));
const oldCache = await swOpen('tiger-striped-old');
await oldCache.put('https://app.test/old', new Response('old'));
const swTileCacheObj = await swOpen(swTileCache);
await swTileCacheObj.put(swTileUrl, new Response('cached-tile', { status: 200 }));
let swActivatePromise = null;
swHandlers.activate({ waitUntil(p) { swActivatePromise = p; } });
await swActivatePromise;
assert.ok(swCaches.has(swTileCache), 'service worker activate preserves the tile cache');
assert.ok(swCaches.has(swShellCache), 'service worker activate preserves the current shell cache');
assert.equal(swCaches.has('tiger-striped-old'), false, 'service worker activate deletes old shell caches');
const swHit = await swEvent(swTileUrl);
assert.equal(await swHit.text(), 'cached-tile', 'service worker serves cached route tile first');
let swNetCalls = 0;
const swMissUrl = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/11/900/900';
swFetchImpl = async () => { swNetCalls += 1; return new Response('network-tile', { status: 200 }); };
const swNet = await swEvent(swMissUrl);
assert.equal(await swNet.text(), 'network-tile');
assert.equal(swNetCalls, 1);
assert.ok(swTileCacheObj.store.has(swMissUrl), 'service worker caches a fetched route tile');
swFailPut = true;
const swQuotaUrl = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/11/900/901';
const swQuotaRes = await swEvent(swQuotaUrl);
swFailPut = false;
assert.equal(swQuotaRes.ok, true, 'cache write failure still returns the online tile');
assert.equal(await swQuotaRes.text(), 'network-tile');
swFailOpen = true;
const swOpenFailRes = await swEvent('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/11/900/902');
swFailOpen = false;
assert.equal(swOpenFailRes.ok, true, 'cache open failure still returns the online tile');

// Service worker tile fetch timeout: a slow tile response stops at the timeout and returns an error.
{
  const timeoutHandlers = {};
  const timeoutCtx = {
    console, Date, Math, Number, String, Array, Boolean, Object, JSON, Map, Set, URL, Promise, Response, Request, setTimeout: (fn, ms) => setTimeout(() => fn(), ms), clearTimeout: (id) => clearTimeout(id), AbortController,
    self: {
      location: { origin: 'https://app.test' },
      addEventListener(type, fn) { timeoutHandlers[type] = fn; },
      skipWaiting() { return Promise.resolve(); },
      clients: { claim() { return Promise.resolve(); }, matchAll() { return Promise.resolve([]); } },
      registration: { showNotification() { return Promise.resolve(); } }
    },
    caches: {
      open: async () => ({ match: async () => undefined, put: async () => {}, keys: async () => [], delete: async () => true }),
      keys: async () => [], delete: async () => true, match: async () => undefined
    },
    fetch: (req) => new Promise((resolve, reject) => {
      const sig = req && req.signal;
      if (!sig) return;
      if (sig.aborted) { reject(new Error('tile timeout')); return; }
      sig.addEventListener('abort', () => reject(new Error('tile timeout')));
    })
  };
  vm.createContext(timeoutCtx);
  vm.runInContext(swSource.replace('const MAP_TILE_TIMEOUT_MS = 8000;', 'const MAP_TILE_TIMEOUT_MS = 40;'), timeoutCtx);
  const timeoutStart = Date.now();
  const timeoutEv = { request: { method: 'GET', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/13/1/1', mode: 'cors', destination: 'image' }, waitUntil() {}, respondWith(p) { this.responsePromise = p; } };
  timeoutHandlers.fetch(timeoutEv);
  const timeoutRes = await timeoutEv.responsePromise;
  const timeoutElapsed = Date.now() - timeoutStart;
  assert.equal(timeoutRes.type, 'error', 'service worker returns a network error when a tile fetch times out');
  assert.ok(timeoutElapsed >= 30 && timeoutElapsed < 1500, 'service worker tile timeout fires near the timeout constant: ' + timeoutElapsed + ' ms');
}

// Service worker tile timeout also covers a tile whose body stalls after headers arrive.
{
  const bodyHandlers = {};
  let bodyTimer = null;
  let bodyCleared = false;
  let bodyReadStarted = false;
  let bodyAbortSeen = false;
  const BodyRequest = class { constructor(url, init) { this.url = url; this.signal = init && init.signal; } };
  const bodyCtx = {
    console, Date, Math, Number, String, Array, Boolean, Object, JSON, Map, Set, URL, Promise, Response, Request: BodyRequest, Headers,
    setTimeout: (fn, ms) => { bodyTimer = { fn, ms }; return 1; },
    clearTimeout: () => { bodyCleared = true; },
    AbortController,
    self: {
      location: { origin: 'https://app.test' },
      addEventListener(type, fn) { bodyHandlers[type] = fn; },
      skipWaiting() { return Promise.resolve(); },
      clients: { claim() { return Promise.resolve(); }, matchAll() { return Promise.resolve([]); } },
      registration: { showNotification() { return Promise.resolve(); } }
    },
    caches: {
      open: async () => ({ match: async () => undefined, put: async () => {}, keys: async () => [], delete: async () => true }),
      keys: async () => [], delete: async () => true, match: async () => undefined
    },
    fetch: (req) => {
      const sig = req && req.signal;
      const stalled = {
        ok: true, status: 200, statusText: 'OK', type: 'cors',
        headers: new Headers({ 'content-type': 'image/png' }),
        clone() { return this; },
        arrayBuffer: () => {
          bodyReadStarted = true;
          return new Promise((resolve, reject) => {
            if (!sig) return;
            if (sig.aborted) { bodyAbortSeen = true; reject(new Error('tile body timeout')); return; }
            sig.addEventListener('abort', () => { bodyAbortSeen = true; reject(new Error('tile body timeout')); });
          });
        }
      };
      return Promise.resolve(stalled);
    }
  };
  vm.createContext(bodyCtx);
  vm.runInContext(swSource.replace('const MAP_TILE_TIMEOUT_MS = 8000;', 'const MAP_TILE_TIMEOUT_MS = 40;'), bodyCtx);
  const bodyEv = { request: { method: 'GET', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/13/1/2', mode: 'cors', destination: 'image' }, waitUntil() {}, respondWith(p) { this.responsePromise = p; } };
  bodyHandlers.fetch(bodyEv);
  for (let i = 0; i < 40 && !bodyReadStarted; i += 1) await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal(bodyReadStarted, true, 'tile body read starts after the tile headers arrive');
  assert.ok(bodyTimer && bodyTimer.ms === 40, 'tile timeout stays armed after the tile headers arrive');
  assert.equal(bodyCleared, false, 'tile timeout is not cleared before the tile body finishes');
  bodyTimer.fn();
  for (let i = 0; i < 20 && !(bodyAbortSeen && bodyCleared); i += 1) await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(bodyAbortSeen, true, 'tile timeout aborts a tile body that stalls after headers arrive');
  assert.equal(bodyCleared, true, 'tile timeout clears after the stalled body is cut off');
  assert.ok(swSource.includes('await fetched.arrayBuffer()') && swSource.includes('new Response(body,'), 'service worker reads the tile body while the timeout is armed');
}
swFetchImpl = async () => { throw new Error('offline'); };
const swOfflineRes = await swEvent('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/11/900/903');
assert.equal(swOfflineRes.type, 'error', 'offline cache miss returns a network error');
swTileCacheObj.store.clear();
for (let i = 0; i < 321; i += 1) swTileCacheObj.store.set(`https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/12/0/${i}`, new Response('old'));
swFetchImpl = async () => new Response('newest', { status: 200 });
const swCapUrl = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/12/1/500';
await swEvent(swCapUrl);
assert.equal(swTileCacheObj.store.size, 320, 'service worker tile cache keeps at most 320 tiles');
assert.equal(swTileCacheObj.store.has('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/12/0/0'), false, 'service worker trims the oldest tile');
// Old opaque cached copy is upgraded to a readable tile online.
const swOpaqueUrl = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/12/2/222';
swTileCacheObj.store.set(swOpaqueUrl, { type: 'opaque', ok: false, clone() { return this; } });
swFetchImpl = async () => new Response('readable-refresh', { status: 200 });
const swOpaqueRes = await swEvent(swOpaqueUrl);
assert.equal(await swOpaqueRes.text(), 'readable-refresh', 'opaque cached copy is refreshed from network');
assert.notEqual(swTileCacheObj.store.get(swOpaqueUrl).type, 'opaque', 'upgraded cache entry is readable');
// Concurrent service worker page cache write: cache.put throws after another copy was stored.
const swRaceUrl = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/12/2/223';
const swMatchOrig = swTileCacheObj.match;
const swPutOrig = swTileCacheObj.put;
let swRaceFirstMiss = true;
swTileCacheObj.match = async (req) => {
  const url = typeof req === 'string' ? req : (req && req.url) || '';
  if (url === swRaceUrl && swRaceFirstMiss) { swRaceFirstMiss = false; return null; }
  return swMatchOrig.call(swTileCacheObj, req);
};
swTileCacheObj.put = async () => { swTileCacheObj.store.set(swRaceUrl, new Response('copied-by-page', { status: 200 })); throw new Error('put race'); };
swFetchImpl = async () => new Response('network-copy', { status: 200 });
const swRaceRes = await swEvent(swRaceUrl);
swTileCacheObj.match = swMatchOrig;
swTileCacheObj.put = swPutOrig;
assert.equal(await swRaceRes.text(), 'network-copy', 'worker still returns the online tile on a put race');
assert.equal(await (await swTileCacheObj.match(swRaceUrl)).text(), 'copied-by-page', 'page copy stored during the race stays cached');
// Old shell cache upgrade keeps the tile cache and protected saved-route tiles.
const metaCache = await swOpen('tiger-striped-route-tiles-meta-v1');
const protectedSaved = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/12/9/900';
await metaCache.put('/__td-route-protected', new Response(JSON.stringify({ urls: [protectedSaved] }), { status: 200 }));
swTileCacheObj.store.clear();
for (let i = 0; i < 321; i += 1) swTileCacheObj.store.set(`https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/13/0/${i}`, new Response('old'));
swTileCacheObj.store.set(protectedSaved, new Response('protected'));
const swTrimUrl = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/13/1/777';
swFetchImpl = async () => new Response('new', { status: 200 });
await swEvent(swTrimUrl);
assert.equal(swTileCacheObj.store.size, 320, 'protected trim keeps the 320 tile cap');
assert.ok(swTileCacheObj.store.has(protectedSaved), 'service worker keeps a tile used by a saved route');
const oldCacheAgain = await swOpen('tiger-striped-upgrade-old');
await oldCacheAgain.put('https://app.test/old', new Response('old'));
let upgradeActivate = null;
swHandlers.activate({ waitUntil(p) { upgradeActivate = p; } });
await upgradeActivate;
assert.ok(swCaches.has(swTileCache) && swCaches.has('tiger-striped-route-tiles-meta-v1'), 'upgrade keeps tile and meta caches');
assert.equal(swCaches.has('tiger-striped-upgrade-old'), false, 'upgrade deletes old shell cache');

console.log('ALL TOOL DELIVERY UNIT TESTS PASSED:', {
  watchdogMs,
  stopMinutes: fold3.stops[0].minutes,
  checkinInsideM: near.distanceM,
  esriKm: direct.distanceKm
});
