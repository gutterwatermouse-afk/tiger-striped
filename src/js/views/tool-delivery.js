  // files/js/views/tool-delivery.js
  /* Tiger Striped Tool Delivery: tools-only courier jobs for partner, office
     and customer portals, plus the Tool Delivery Driver portal and screening.
     Rates use the highest per-km taxi meter ceiling in each city. Red Deer and
     Lethbridge set no municipal maximum, so Tiger Striped uses the Calgary
     ceiling as its own platform cap. No people or animals are ever carried. */
  var TD_VERSION = "TD-2026-12-31-A";
  var TD_PICKUP_FEE = 35;
  var TD_DROPOFF_FEE = 35;
  var TD_FEE_PER_KM_PCT = 0.25;
  var TD_FEE_LABOUR_PCT = 0.15;
  var TD_CITIES = {
    calgary: {
      key: "calgary",
      name: "Calgary",
      ratePerKm: 1.91,
      authority: "Livery Transport Bylaw 20M2021, Schedule A (amended by Bylaw 19M2022)",
      capType: "City maximum taxi meter rate",
      basis: "$4.50 first 120 m, then $0.23 for each additional 120 m above 20.24 km/h; $33.80/hour waiting time. The distance rate is about $1.9167/km, capped here at $1.91/km to stay under the ceiling.",
      licence: "Courier / delivery service: no City of Calgary business licence required (City of Calgary warehousing and distribution licensing guide).",
      parking: "Follow Calgary parking and loading rules at each stop.",
      sources: [
        ["City of Calgary - Rates and Fares", "https://www.calgary.ca/taxis-ride-share/meter-rates.html"],
        ["City of Calgary - Livery Transport Bylaw review", "https://www.calgary.ca/bylaws/livery-transport.html"]
      ]
    },
    edmonton: {
      key: "edmonton",
      name: "Edmonton",
      ratePerKm: 1.85,
      authority: "Vehicle for Hire Bylaw 17400, Schedule A",
      capType: "City-prescribed taxi meter rate",
      basis: "$4.10 first 135 m, then $0.25 for each additional 135 m; $0.20 for each additional 24 seconds waiting time. The distance rate is about $1.8519/km, capped here at $1.85/km.",
      licence: "Business Licence Bylaw 20002 lists Delivery and Logistic Service (pick-up, transport and delivery of goods, including courier services). Confirm the business licence for the delivery business.",
      parking: "Follow Edmonton traffic and loading rules at each stop.",
      sources: [
        ["City of Edmonton - Vehicle for Hire Bylaw 17400", "https://www.edmonton.ca/sites/default/files/public-files/documents/Bylaws/C17400.pdf"],
        ["City of Edmonton - Vehicle for Hire Passengers", "https://www.edmonton.ca/business_economy/vehicle-for-hire-passengers"],
        ["City of Edmonton - Business Licence Bylaw 20002", "https://www.edmonton.ca/sites/default/files/public-files/BL20002.pdf"]
      ]
    },
    "red-deer": {
      key: "red-deer",
      name: "Red Deer",
      ratePerKm: 1.91,
      authority: "Vehicle for Hire Bylaw 3706/2024 (s. 64); Traffic Bylaw 3707/2025 (courier parking)",
      capType: "No city taxi maximum - Tiger Striped platform ceiling",
      basis: "Red Deer removed taxi drop rates in 2024 and lets each taxi brokerage set its own rates. No legal maximum exists, so Tiger Striped sets its own ceiling at the Calgary maximum of $1.91/km.",
      licence: "Business Licence Bylaw 3609/2018: a person carrying on business in Red Deer must hold a valid business licence. Courier parking permit: $21/year under Traffic Bylaw 3707/2025.",
      parking: "Courier service permit allows paid on-street parking for up to 15 minutes per stop.",
      sources: [
        ["City of Red Deer - Vehicle for Hire Bylaw 3706/2024", "https://www.reddeer.ca/media/reddeerca/city-government/bylaws/Vehicle-for-Hire-Bylaw-3706-2024.pdf"],
        ["City of Red Deer - May 2024 bylaw amendments", "http://www.reddeer.ca/whats-happening/news-room/news-archive/2024-news-archive/may-2024-news-archive/vehicle-for-hire-bylaw-amendments-approved-by-city-council.html"],
        ["City of Red Deer - Traffic Bylaw 3707/2025", "https://www.reddeer.ca/media/reddeerca/city-government/bylaws/3707-2025-Traffic-Bylaw.pdf"]
      ]
    },
    lethbridge: {
      key: "lethbridge",
      name: "Lethbridge",
      ratePerKm: 1.91,
      authority: "Business Licence Bylaw 5658 (as amended by Bylaw 6422, 2023)",
      capType: "No city taxi maximum - Tiger Striped platform ceiling",
      basis: "Lethbridge deregulated taxi fares on November 14, 2023 and deleted the meter and fare rules. No legal maximum exists, so Tiger Striped sets its own ceiling at the Calgary maximum of $1.91/km.",
      licence: "Business Licence Bylaw 5658 requires a business licence for a Delivery/Courier Service in the City. Delivery/courier parking permit: $286/year for each registered vehicle.",
      parking: "A licensed delivery/courier vehicle with the permit may use a metered space free for up to 15 consecutive minutes (Traffic Bylaw 5834, s. 1205(6)).",
      sources: [
        ["City of Lethbridge - Council Highlights, November 14, 2023", "http://www.lethbridge.ca/news/posts/council-highlights-november-14-2023"],
        ["City of Lethbridge - Business Licence Bylaw 5658 consolidation", "https://www.lethbridge.ca/media/uavhqzsd/5658-business-license-bylaw-enforcement-penalty-sanction-5-27-2025-file-name-5-27-2025.pdf"],
        ["City of Lethbridge - Traffic Bylaw 5834", "https://www.lethbridge.ca/media/w0skxk5j/5834-lethbridge-traffic-bylaw.pdf"]
      ]
    }
  };
  var TD_CITY_KEYS = ["calgary", "edmonton", "red-deer", "lethbridge"];
  var tdCity = (key) => {
    const k = String(key || "").trim().toLowerCase().replace(/\s+/g, "-");
    return TD_CITIES[k] || TD_CITIES.calgary;
  };
  var tdCityOptions = (selected = "calgary") => TD_CITY_KEYS.map((k) => ({ value: k, label: `${TD_CITIES[k].name} - ${money(TD_CITIES[k].ratePerKm)}/km`, selected: k === selected }));
  var tdPremium = (s2 = get()) => typeof premiumIsActive === "function" && premiumIsActive(s2);
  var tdQuote = (cityKey, km, premium = false) => {
    const city = tdCity(cityKey);
    const distanceKm = Math.max(0, Number(km) || 0);
    const distanceCharge = round2(distanceKm * city.ratePerKm);
    const pickupFee = TD_PICKUP_FEE;
    const dropoffFee = TD_DROPOFF_FEE;
    const driverFees = round2(pickupFee + dropoffFee);
    const tigerDistanceFee = round2(distanceCharge * TD_FEE_PER_KM_PCT);
    const tigerLabourFee = round2(driverFees * TD_FEE_LABOUR_PCT);
    const tigerFeeFull = round2(tigerDistanceFee + tigerLabourFee);
    const premiumOff = typeof PREM_DELIVERY_FEE_OFF === "number" ? PREM_DELIVERY_FEE_OFF : 0.15;
    const premiumDiscount = premium ? round2(tigerFeeFull * premiumOff) : 0;
    const tigerFee = round2(tigerFeeFull - premiumDiscount);
    const driverPay = round2(distanceCharge + driverFees);
    const customerTotal = round2(driverPay + tigerFee);
    return {
      cityKey: city.key, cityName: city.name, ratePerKm: city.ratePerKm, authority: city.authority, capType: city.capType,
      distanceKm, distanceCharge, pickupFee, dropoffFee, driverFees, tigerDistanceFee, tigerLabourFee, tigerFeeFull, premiumDiscount, premium, tigerFee, driverPay, customerTotal
    };
  };
  var tdState = () => {
    const s2 = get();
    if (!s2.toolDelivery || typeof s2.toolDelivery !== "object") s2.toolDelivery = { applications: [], requests: [], documents: [], counters: {}, driverViewId: "" };
    const tl = s2.toolDelivery;
    if (!Array.isArray(tl.applications)) tl.applications = [];
    if (!Array.isArray(tl.requests)) tl.requests = [];
    if (!Array.isArray(tl.documents)) tl.documents = [];
    if (!tl.counters || typeof tl.counters !== "object") tl.counters = {};
    tl.driverViewId = String(tl.driverViewId || "");
    return tl;
  };
  var tdProfileEmail = (s2) => String(s2.customerSession || s2.staffSession || s2.remote?.email || s2.auth?.email || s2.profile?.email || currentPersona()?.email || "").trim().toLowerCase();
  var tdParty = (s2, portal = "") => {
    const p = currentPersona();
    if (s2.role === "customer") {
      const c = typeof signedCustomer === "function" ? signedCustomer() : null;
      return {
        name: c?.name || p.name || "Customer", email: String(c?.email || p.email || s2.customerSession || "").trim().toLowerCase(),
        company: c?.name || p.name || "Customer", phone: c?.phone || "", role: "Customer", portal: portal || "customer",
        contractorId: "", address: c?.address || ""
      };
    }
    if (s2.role === "contractor") {
      const cid = s2.staffContractorId || p.contractorId || "";
      const c = (s2.roofing?.contractors || []).find((x) => x && String(x.id) === String(cid)) || null;
      return {
        name: p.name || c?.name || "Partner", email: String(p.email || c?.email || s2.staffSession || "").trim().toLowerCase(),
        company: c?.company || p.company || c?.name || "Partner", phone: c?.phone || "", role: "Partner", portal: portal || "partner",
        contractorId: c?.id || cid, address: c?.address || ""
      };
    }
    return {
      name: p.name || s2.profile?.name || "Tiger Striped", email: String(p.email || s2.auth?.email || s2.ownerEmail || "").trim().toLowerCase(),
      company: s2.role === "admin" ? (s2.profile?.company || "Tiger Striped") : (p.company || "Tiger Striped"),
      phone: s2.profile?.phone || "", role: s2.role === "admin" ? "Administrator" : s2.role === "sales" ? "Sales associate" : "Partner",
      portal: portal || (s2.role === "admin" ? "admin" : "partner"), contractorId: ""
    };
  };
  var tdId = (s2, prefix, list) => {
    const used = new Set((list || []).map((x) => String(x?.id || "")));
    let n4 = (list || []).length + 1;
    let id = `${prefix}-${1000 + n4}`;
    while (used.has(id)) { n4 += 1; id = `${prefix}-${1000 + n4}`; }
    return id;
  };
  var tdDaysAgoDate = (d) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(d || ""))) return null;
    const from = new Date(`${todayISO()}T12:00:00Z`).getTime();
    const at = new Date(`${d}T12:00:00Z`).getTime();
    if (Number.isNaN(at)) return null;
    return Math.round((from - at) / 86400000);
  };
  var tdDateOk = (d, maxAgeDays) => {
    const age = tdDaysAgoDate(d);
    return age !== null && age >= 0 && age <= maxAgeDays;
  };
  var tdFutureOrToday = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || "")) && String(d) >= todayISO();
  var tdRequestButton = (portal = "portal") => `<button class="btn td-request-btn" type="button" data-action="td-request-open" data-id="${esc(portal)}">${icon("truck")}Request tool delivery</button>`;
  var tdStatusTone = (status) => status === "Completed" ? "ok" : /needed|Waiting|assigned|accepted/.test(status) ? "warn" : "viking";
  var tdReqStatus = (req) => {
    if (!req) return "";
    if (req.status === "Cancelled") return "Cancelled";
    if (!req.driverId) return req.pickup?.buyerSignedAt ? "Waiting for driver" : "Open";
    if (!req.pickup?.driverSignedAt) return "Driver assigned";
    if (!req.pickup?.buyerSignedAt) return "Driver accepted - partner release needed";
    if (!req.dropoff?.driverSignedAt) return "In transit";
    if (!req.dropoff?.buyerSignedAt) return "Delivered - partner acceptance needed";
    return "Completed";
  };
  /* The partner or customer types the km they measured. Tiger Striped accepts
     that km or changes it before a driver can take the job. Older requests
     saved without kmStatus are treated as accepted. */
  var tdKmStatus = (req) => (req && req.kmStatus === "pending" ? "pending" : "accepted");
  var tdKmPending = (req) => tdKmStatus(req) === "pending";
  var tdCustomerLabel = (req) => {
    if (!req) return "Customer";
    const party = String(req.party || "").trim();
    const requester = String(req.requestedByName || "").trim();
    if (party && requester && party !== requester) return `${party} (${requester})`;
    return party || requester || String(req.contactEmail || req.email || "").trim() || "Customer";
  };
  var tdKmNote = (req) => {
    if (!req) return "";
    const requested = Number(req.kmRequested ?? req.distanceKm ?? 0);
    const current = Number(req.distanceKm ?? 0);
    const driverConfirmed = req.kmConfirmedByRole === "Driver" && req.kmApprovedBy;
    if (tdKmPending(req)) return `Tiger Striped has not checked the ${requested.toFixed(1)} km you typed yet. Tiger Striped office or an approved driver confirms it before a driver can take the job.`;
    if (req.kmChanged) return `Tiger Striped changed the distance from ${requested.toFixed(1)} km to ${current.toFixed(1)} km${req.kmApprovedBy ? ` (${req.kmApprovedBy})` : ""}. The charges below use ${current.toFixed(1)} km.`;
    if (req.kmAcceptedAt) return driverConfirmed ? `Driver ${req.kmApprovedBy} confirmed the ${current.toFixed(1)} km distance for ${tdCustomerLabel(req)}.` : `Tiger Striped accepted the ${current.toFixed(1)} km distance${req.kmApprovedBy ? ` (${req.kmApprovedBy})` : ""}.`;
    return "";
  };
  /* Driver desk wording: the km is shown with the customer name so the driver
     knows whose request they confirm. */
  var tdKmDriverNote = (req) => {
    if (!req) return "";
    const requested = Number(req.kmRequested ?? req.distanceKm ?? 0);
    const current = Number(req.distanceKm ?? 0);
    const customer = tdCustomerLabel(req);
    const by = req.kmApprovedBy ? `${req.kmConfirmedByRole === "Driver" ? "driver " : "Tiger Striped office "}${req.kmApprovedBy}` : "";
    if (tdKmPending(req)) return `${customer} typed ${requested.toFixed(1)} km. Confirm the km so the job opens for drivers.`;
    if (req.kmChanged) return `${customer} typed ${requested.toFixed(1)} km. The distance was changed to ${current.toFixed(1)} km${by ? ` by ${by}` : ""}. The charges use ${current.toFixed(1)} km.`;
    if (req.kmAcceptedAt) return `${customer} · ${current.toFixed(1)} km confirmed${by ? ` by ${by}` : ""}.`;
    return "";
  };
  var tdDocButtons = (doc) => doc ? `<button class="btn xs ghost" type="button" data-action="td-doc-open" data-id="${esc(doc.id)}">${icon("eye")}Open contract PDF</button><button class="btn xs subtle" type="button" data-action="td-doc-download" data-id="${esc(doc.id)}">${icon("download")}Download</button>` : "";
  var tdSaveDoc = (s2, doc) => {
    const tl = tdState();
    tl.documents = tl.documents.filter((d) => d && d.id !== doc.id);
    tl.documents.unshift(doc);
    if (tl.documents.length > 240) tl.documents = tl.documents.slice(0, 240);
    return doc;
  };
  var tdDriverChecks = (app) => {
    const a = app || {};
    const licenceOk = /^[1-5]$/.test(String(a.licenceClass || "")) && tdFutureOrToday(a.licenceExpiry);
    const abstractAge = tdDaysAgoDate(a.abstractDate);
    const abstractOk = abstractAge !== null && abstractAge >= 0 && abstractAge <= 30 && Number(a.abstractDemerits) <= 3 && a.abstractSuspensions === "No" && a.abstractConvictions === "None";
    const criminalOk = a.crcResult === "Clear" && tdDateOk(a.crcDate, 90);
    const plateOk = String(a.plateClass) === "Class 1";
    const insuranceOk = Number(a.liability) >= 1000000 && tdFutureOrToday(a.autoExpiry) && Number(a.cargoAmount) >= 15000 && tdFutureOrToday(a.cargoExpiry);
    const wcbOk = Boolean(String(a.wcbClearance || "").trim()) && tdDateOk(a.wcbDate, 90);
    const cityLicenceOk = tdCity(a.city).key === "calgary" ? true : Boolean(String(a.cityLicence || "").trim());
    return [
      { key: "licence", label: "Valid Alberta driver's licence (Class 1-5)", ok: licenceOk, detail: licenceOk ? `Class ${a.licenceClass}, expires ${a.licenceExpiry}` : "Licence class or expiry date is missing or expired." },
      { key: "abstract", label: "Driver's abstract within 30 days: no suspensions, no impaired/careless conviction, 3 or fewer demerit points", ok: abstractOk, detail: abstractOk ? `Dated ${a.abstractDate}; ${Number(a.abstractDemerits) || 0} demerit points; no suspensions` : `Dated ${a.abstractDate || "not given"}; ${Number(a.abstractDemerits) || 0} demerits; suspensions: ${a.abstractSuspensions || "not given"}; driving convictions: ${a.abstractConvictions || "not given"}.` },
      { key: "criminal", label: "Criminal record check clear and dated within 90 days", ok: criminalOk, detail: criminalOk ? `Clear; dated ${a.crcDate}; ref ${a.crcRef || "on file"}` : `Result: ${a.crcResult || "not given"}; dated ${a.crcDate || "not given"}; must be Clear and dated within 90 days.` },
      { key: "plate", label: "Commercial vehicle registration - Class 1 plate", ok: plateOk, detail: plateOk ? `Plate ${a.plate || "on file"}; Class 1` : `Plate class is ${a.plateClass || "not given"}. Class 1 is required for transporting another person's goods for compensation.` },
      { key: "insurance", label: "Commercial auto liability $1,000,000+ and cargo insurance $15,000+ (Alberta CVCI Reg. s. 24)", ok: insuranceOk, detail: insuranceOk ? `Liability ${money(Number(a.liability) || 0)}; cargo ${money(Number(a.cargoAmount) || 0)}` : `Liability ${money(Number(a.liability) || 0)} expiring ${a.autoExpiry || "not given"}; cargo ${money(Number(a.cargoAmount) || 0)} expiring ${a.cargoExpiry || "not given"}.` },
      { key: "wcb", label: "WCB-Alberta clearance or personal coverage dated within 90 days", ok: wcbOk, detail: wcbOk ? `Clearance/account ${a.wcbClearance}; dated ${a.wcbDate}` : "Provide a WCB-Alberta clearance letter, account or personal coverage dated within 90 days." },
      { key: "cityLicence", label: "City business / courier licence checked where required", ok: cityLicenceOk, detail: cityLicenceOk ? tdCity(a.city).name : "Edmonton, Red Deer and Lethbridge require a business or delivery/courier licence; enter the licence or confirmation number." },
      { key: "lift", label: "Can safely lift and carry 75 to 100 lb (34 to 45 kg)", ok: a.lift75 === true, detail: a.lift75 === true ? "Confirmed: can lift 75-100 lb by themselves on every job." : "The driver must confirm they can safely lift 75 to 100 pounds on every job." },
      { key: "noHumans", label: "Agrees: tools only, no people or animals", ok: a.noHumans === true, detail: a.noHumans === true ? "Tools only, no passengers." : "The tools-only rule must be accepted." },
      { key: "consent", label: "Written consent for the criminal record check and driver's abstract", ok: a.consent === true, detail: a.consent === true ? "Consent recorded under PIPA and the Access to Motor Vehicle Information Regulation." : "Consent is required." },
      { key: "agreement", label: "Driver agreement e-signed by the driver", ok: Boolean(a.agreement?.driverSignedAt), detail: a.agreement?.driverSignedAt ? `Signed by ${a.agreement.driverSignedName} on ${fmtDateTime(a.agreement.driverSignedAt)}` : "The driver must e-sign the independent contractor agreement." }
    ];
  };
  var tdDriverTone = (status) => status === "Active" ? "ok" : status === "Declined" ? "bad" : status === "Awaiting office" ? "warn" : "viking";
  var tdOfficeOk = (s2) => ["admin", "sales"].includes(s2.role);
  var tdIsAdmin = (s2) => s2.role === "admin";
  var tdProfileApplication = (s2) => {
    const tl = tdState();
    if (s2.role === "admin" && tl.driverViewId) {
      const picked = tl.applications.find((a) => a && a.id === tl.driverViewId);
      if (picked) return picked;
    }
    const mail = tdProfileEmail(s2);
    if (!mail) return null;
    return tl.applications.find((a) => a && String(a.email || "").trim().toLowerCase() === mail) || null;
  };
  var tdActiveDriverForView = (s2) => {
    const app = tdProfileApplication(s2);
    return app && app.status === "Active" ? app : null;
  };
  var tdRequestsFor = (s2) => {
    const tl = tdState();
    const all = tl.requests.slice().reverse();
    if (tdOfficeOk(s2)) return all;
    const p = tdParty(s2);
    const mail = String(p.email || tdProfileEmail(s2) || "").toLowerCase();
    const cid = String(p.contractorId || s2.staffContractorId || "").trim();
    return all.filter((r) => {
      const emails = [r.email, r.requestedByEmail, r.contactEmail].map((x) => String(x || "").toLowerCase());
      if (mail && emails.includes(mail)) return true;
      if (cid && String(r.contractorId || "") === cid) return true;
      return false;
    });
  };
  var tdCanBuyerSign = (s2, req) => {
    if (!req) return false;
    if (tdOfficeOk(s2)) return true;
    const p = tdParty(s2);
    const mail = String(p.email || tdProfileEmail(s2) || "").toLowerCase();
    const cid = String(p.contractorId || s2.staffContractorId || "").trim();
    const emails = [req.email, req.requestedByEmail, req.contactEmail].map((x) => String(x || "").toLowerCase());
    return Boolean((mail && emails.includes(mail)) || (cid && String(req.contractorId || "") === cid));
  };
  var tdQuoteReceipt = (q) => q.flat ? `<div class="receipt td-quote-receipt" id="td-quote-receipt" data-td-flat-quote="1">
    ${kv("Service", `Tool Delivery Driver · same city · ${esc(q.cityName || "")}`)}
    ${kv("Flat rate", `${money(q.baseFare || 100)} + GST ${money(q.gst || 5)} (5%)`)}
    ${kv("Driver payout", `<b>${money(q.driverPay || 80)}</b>`)}
    ${kv("Tiger Striped keeps", money(q.tigerFee || 20))}
    ${kv("Customer total", `<b>${money(q.customerTotal || 105)}</b>`)}
  </div>` : `<div class="receipt td-quote-receipt" id="td-quote-receipt">
    ${kv("City rate ceiling", `${money(q.ratePerKm)} per km - ${esc(q.cityName)}`)}
    ${kv("Distance", `${Number(q.distanceKm).toFixed(1)} km x ${money(q.ratePerKm)}`)}
    ${kv("Per-km charge", money(q.distanceCharge))}
    ${kv("Driver pickup labour", money(q.pickupFee))}
    ${kv("Driver drop-off labour", money(q.dropoffFee))}
    ${kv("Driver payout", `<b>${money(q.driverPay)}</b>`)}
    ${Number(q.premiumDiscount) > 0 ? kv(`Tiger Striped fee before Premium (25% distance + 15% labour)`, money(q.tigerFeeFull || (Number(q.tigerFee) + Number(q.premiumDiscount)))) + kv("Tiger Premium discount · 15% off the fee", `-${money(q.premiumDiscount)}`) : ""}
    ${kv(`Tiger Striped fee${Number(q.premiumDiscount) > 0 ? " after Tiger Premium" : " (25% distance + 15% labour)"}`, money(q.tigerFee))}
    ${kv("Customer total", `<b>${money(q.customerTotal)}</b>`)}
  </div>`;
  var tdEstimateHtml = (cityKey, km) => {
    const premium = tdPremium();
    const q = tdQuote(cityKey, km, premium);
    return `${tdQuoteReceipt(q)}<div class="tiny dim mt6">Max per km for ${esc(q.cityName)}: ${money(q.ratePerKm)}. ${q.capType === "No city taxi maximum - Tiger Striped platform ceiling" ? "The city sets no taxi maximum; Tiger Striped caps the rate at the Calgary ceiling." : esc(q.authority) + "."}${premium ? " Tiger Premium 15% discount applied to the Tiger Striped fee." : " Tiger Premium members save 15% on the Tiger Striped fee."}</div>`;
  };
  var tdLawTableHtml = () => `<div class="tbl-wrap"><table class="tbl compact td-law-table">
    <thead><tr><th>City</th><th class="r">Max per km used</th><th>Legal basis / cap</th><th>Licence / local rule</th></tr></thead>
    <tbody>${TD_CITY_KEYS.map((k) => {
      const c = TD_CITIES[k];
      return `<tr><td><b>${esc(c.name)}</b></td><td class="r num"><b>${money(c.ratePerKm)}</b></td><td class="small">${esc(c.authority)}<div class="tiny dim">${esc(c.capType)}. ${esc(c.basis)}</div></td><td class="small">${esc(c.licence)}</td></tr>`;
    }).join("")}</tbody>
  </table></div>
  <div class="tiny dim mt10">Taxi fare bylaws govern passenger taxis. A tools-only courier is outside the vehicle-for-hire definition because no passenger is carried. The per-km ceilings above are still used as the legal price ceiling for distance. Sources: ${TD_CITY_KEYS.map((k) => TD_CITIES[k].sources.map(([label, url]) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a>`).join(" ")).join(" \\xB7 ")}. General information, not legal advice.</div>`;
  var tdTermsSummary = (kind) => {
    if (kind === "buyer") {
      return `<div class="terms-box">
        <p><b>1. Tools only - no people.</b> This service moves tools and equipment only. No person, passenger, child or animal may ride in the vehicle. The driver must refuse any unsafe or unlawful load.</p>
        <p><b>2. Charges.</b> Distance = km x the maximum per-km ceiling used for the city. Pickup labour is $35. Drop-off labour is $35. Tiger Striped fee is 25% of the distance charge plus 15% of the $70 driver labour fees ($10.50). The customer pays the driver payout plus the Tiger Striped fee shown on the request. If you book as a Tiger Striped partner, the total charge is deducted from your next partner payout with a receipt to you. When the tools are moved to a new job site, the driver payout is released on job completion.</p>
        <p><b>3. Loading and delivery.</b> The requester must give accurate addresses, tool counts, access and a safe loading area. The driver may inspect the tools and refuse a load that is unsafe, too heavy, leaking or prohibited.</p>
        <p><b>4. Pickup and drop-off signatures.</b> The driver signs to accept the pickup. The partner or buyer signs the pickup release. The driver signs at drop-off and the partner or buyer signs the drop-off acceptance before the job is complete. The driver checks in at the pickup geofence before the partner or buyer signs the pickup release, and checks in at the drop-off geofence before signing drop-off. An outside check-in alerts the office and blocks the signature unless the office overrides it.</p>
        <p><b>5. Independent contractor.</b> The driver is an independent subcontractor using their own vehicle, not a Tiger Striped employee. Tiger Striped arranges the job, checks the driver's screening and charges the platform fee.</p>
        <p><b>6. Risk and claims.</b> Tools travel at the owner's risk. Report loss or damage in writing within 24 hours. Tiger Striped is not the carrier and is not liable for the driver's acts beyond the fees it keeps, to the extent the law allows.</p>
        <p><b>7. Law and e-signature.</b> Alberta law applies. Electronic signatures are valid under the Electronic Transactions Act (Alberta). Signing this acceptance creates the buyer acceptance contract PDF.</p>
      </div>`;
    }
    if (kind === "driverPickup") {
      return `<div class="terms-box">
        <p><b>1. Tools only.</b> I confirm the load is tools and equipment only. I will not carry any person, passenger or animal.</p>
        <p><b>2. Own vehicle and licence.</b> I will use my own registered commercial vehicle with a Class 1 plate, valid commercial auto liability of at least $1,000,000, cargo insurance of at least $15,000, and WCB-Alberta coverage as required for couriers.</p>
        <p><b>3. Pickup acceptance.</b> I have inspected the tools, secured the load and accept the pickup and drop-off addresses and the charge shown. I will check in at the pickup geofence before pickup release and at the drop-off geofence before signing drop-off. I will drive safely and follow Alberta traffic law and city loading rules.</p>
        <p><b>4. Pay.</b> I am paid the per-km charge plus $35 pickup labour plus $35 drop-off labour when both pickup releases and the drop-off acceptance are signed. Tiger Striped keeps its fee of 25% of the distance charge plus 15% of the driver labour fees.</p>
        <p><b>5. Independent contractor.</b> I am an independent subcontractor, responsible for my own taxes, insurance, vehicle costs and WCB obligations. I am not an employee of Tiger Striped.</p>
        <p><b>6. E-signature.</b> My typed name is my electronic signature under the Electronic Transactions Act (Alberta).</p>
      </div>`;
    }
    if (kind === "driverDrop") {
      return `<div class="terms-box">
        <p><b>1. Delivery confirmation.</b> I confirm I delivered the tools listed on this job to the drop-off address, handed them to the receiver or left them as instructed, and recorded any shortage or damage note below. I checked in at the drop-off geofence before this signature, or Tiger Striped office overrode the check-in.</p>
        <p><b>2. No people carried.</b> No person, passenger or animal was carried in my vehicle on this job.</p>
        <p><b>3. Payment.</b> Signing this drop-off confirmation completes my delivery record. Tiger Striped's fee and my payout are shown on the job.</p>
        <p><b>4. Truth and e-signature.</b> The information is true. My typed name is my electronic signature under the Electronic Transactions Act (Alberta).</p>
      </div>`;
    }
    if (kind === "buyerPickup") {
      return `<div class="terms-box">
        <p><b>1. Pickup release.</b> I release the listed tools to the named delivery driver for delivery to the drop-off address. I confirm the tools are safe to carry and are tools only (no people or animals).</p>
        <p><b>2. Charges.</b> I accept the distance charge, $35 pickup labour, $35 drop-off labour, the Tiger Striped fee and the customer total shown on this request.</p>
        <p><b>3. Driver screening.</b> Tiger Striped has recorded the driver's licence, driver's abstract, criminal record check, commercial insurance, cargo insurance, WCB and city licence checks in the Tool Delivery Driver portal.</p>
        <p><b>4. E-signature.</b> My typed name is my electronic signature under the Electronic Transactions Act (Alberta).</p>
      </div>`;
    }
    if (kind === "buyerDrop") {
      return `<div class="terms-box">
        <p><b>1. Drop-off acceptance.</b> I confirm the tools listed on this request were received at the drop-off address, or I have recorded the damage or shortage below.</p>
        <p><b>2. Final release.</b> Signing marks the job complete and releases the driver payout shown on the job, less any written dispute I record now.</p>
        <p><b>3. No people carried.</b> This delivery was tools only; no person, passenger or animal was carried.</p>
        <p><b>4. E-signature.</b> My typed name is my electronic signature under the Electronic Transactions Act (Alberta).</p>
      </div>`;
    }
    return `<div class="terms-box">
      <p><b>1. Independent contractor.</b> The driver is an independent subcontractor, not an employee, agent or partner of Tiger Striped. The driver owns and operates their own vehicle, sets their own hours, can refuse a job, and pays their own taxes, CPP, EI, vehicle costs, insurance and WCB obligations.</p>
      <p><b>2. Tools only - no people.</b> The driver carries tools and equipment only. No person, passenger, child or animal may be carried. A breach ends the contract and removes the driver from the portal.</p>
      <p><b>3. Licence, vehicle and insurance.</b> The driver keeps a valid Alberta Class 1-5 licence, a commercial vehicle with a Class 1 plate, commercial auto liability of at least $1,000,000, cargo insurance of at least $15,000 as required by the Vehicle Equipment and Inspection Regulation (Alberta Reg. 314/2002) s. 24, and WCB-Alberta coverage or a clearance letter, because courier delivery is a compulsory WCB industry (Industry 50714).</p>
      <p><b>4. Screening.</b> Before activation and as required after, Tiger Striped records a Criminal Record Check dated within 90 days and must be clear, a driver's abstract dated within 30 days with no suspensions, no impaired or careless driving conviction and three or fewer demerit points, with the driver's written consent under the Access to Motor Vehicle Information Regulation. City business/courier licences are required in Edmonton, Red Deer and Lethbridge; Calgary couriers do not need a city licence.</p>
      <p><b>5. Charges and pay.</b> The customer pays the per-km charge at the city ceiling plus $35 pickup labour plus $35 drop-off labour plus the Tiger Striped fee. The Tiger Striped fee is 25% of the per-km charge plus 15% of the $70 labour fees ($10.50). The driver is paid the per-km charge plus the $70 labour after both pickup signatures and both drop-off signatures are recorded. No pay is due on an uncompleted or fraudulent job.</p>
      <p><b>6. Safety and cargo.</b> The driver follows the Traffic Safety Act (Alberta), commercial vehicle rules, city loading bylaws, and secures every load. The driver may refuse an unsafe, illegal, too-heavy or prohibited load. No dangerous goods, alcohol, drugs, firearms, cash or living things.</p>
      <p><b>7. Conduct and privacy.</b> The driver treats customers, partners and the public with respect, keeps customer addresses and job details private under the Personal Information Protection Act (Alberta), and reports a collision, loss, damage or delay the same day.</p>
      <p><b>8. Term and termination.</b> This agreement starts when both parties e-sign and runs job to job until ended. Either party may end it with written notice. Tiger Striped may suspend or end it at once for unsafe driving, an expired licence/insurance/WCB, a failed record check, carrying a person, fraud, theft or a serious breach.</p>
      <p><b>9. Liability and insurance.</b> The driver indemnifies Tiger Striped for claims caused by the driver's negligence, unlawful act, uninsured use or breach. The driver maintains the required insurance and WCB coverage while active.</p>
      <p><b>10. E-signature and law.</b> Alberta law applies. Electronic signatures are valid under the Electronic Transactions Act (Alberta). Disputes go to negotiation, then mediation/arbitration in Alberta. The signed PDF holds the full terms; this summary does not replace it.</p>
    </div>`;
  };
  var tdBuildDriverDoc = (app, opts = {}) => {
    const company = typeof contractCompany === "function" ? contractCompany() : { name: "Tiger Striped", address: "Calgary, Alberta, Canada", phone: "1-587-914-6423", email: "office@tigerstriped.ca", signer: "Tiger Striped office" };
    const office = app.officeSignature || null;
    const driver = app.agreement || null;
    const text2 = typeof documentText === "function" ? documentText({
      heading: "TOOL DELIVERY DRIVER INDEPENDENT CONTRACTOR AGREEMENT",
      contractNo: `TDD-${app.id}`,
      version: TD_VERSION,
      portal: company.name,
      meta: [
        ["Company", company.name], ["Business address", company.address], ["Telephone", company.phone], ["Email", company.email],
        ["Driver", app.name], ["Business name", app.company || "Independent contractor"], ["Email", app.email], ["Phone", app.phone],
        ["City", tdCity(app.city).name + ", Alberta"], ["Licence", `Class ${app.licenceClass || "?"} - ${app.licenceNumber || ""} - expires ${app.licenceExpiry || ""}`],
        ["Vehicle", `${app.vehicle || ""} - plate ${app.plate || ""} (${app.plateClass || ""})`],
        ["Commercial auto insurance", `${app.insurer || ""} - liability ${money(Number(app.liability) || 0)} - expires ${app.autoExpiry || ""}`],
        ["Cargo insurance", `${app.cargoPolicy || ""} - ${money(Number(app.cargoAmount) || 0)} - expires ${app.cargoExpiry || ""}`],
        ["WCB-Alberta", `${app.wcbClearance || ""} - dated ${app.wcbDate || ""}`],
        ["Criminal record check", `${app.crcResult || ""} - dated ${app.crcDate || ""} - ref ${app.crcRef || ""}`],
        ["Driver's abstract", `dated ${app.abstractDate || ""} - ${Number(app.abstractDemerits) || 0} demerit points - suspensions: ${app.abstractSuspensions || ""} - convictions: ${app.abstractConvictions || ""} - ref ${app.abstractRef || ""}`],
        ["City licence / permit", app.cityLicence || "Not required in Calgary; checked where required"],
        ["Service rule", "Tools only - no people or animals carried"],
        ["Charges", "Per-km at city ceiling + $35 pickup labour + $35 drop-off labour + Tiger Striped fee"],
        ["Tiger Striped fee", "25% of the per-km charge + 15% of the $70 driver labour fees"]
      ],
      clauses: [
        { h: "Parties and engagement", p: [`This Tool Delivery Driver Independent Contractor Agreement is made as of the date of the electronic signatures below at ${company.address}, between ${company.name} (the "Company" or "Tiger Striped") and ${app.name}${app.company ? ` of ${app.company}` : ""}, of ${tdCity(app.city).name}, Alberta (the "Driver"). The Company engages the Driver as an independent subcontractor to deliver tools and equipment only in ${tdCity(app.city).name} and the other Alberta cities where the Company operates the tool delivery service.`] },
        { h: "Independent contractor status", p: [`The Driver is an independent contractor and not an employee, partner, agent or joint venturer of the Company. The Driver owns and uses their own vehicle and equipment, controls the route and hours worked, may refuse a job, may work for other businesses that do not conflict with this Agreement, and is responsible for their own income tax, CPP, EI, GST registration and remittance, fuel, maintenance, phone and all business expenses. No employment benefits, vacation pay, overtime, severance or notice pay are provided except where required by law.`] },
        { h: "Tools only - no people or animals", p: [`The Driver shall carry tools and equipment only. The Driver must not carry any person, passenger, child or animal in the vehicle on a Company job. The Driver must refuse any load that includes a person, animal, illegal item, dangerous good, alcohol, drug, firearm, cash or load that is unsafe to secure. A breach of this clause is a serious breach and ends this Agreement immediately.`] },
        { h: "Licence, vehicle registration and insurance", p: [`The Driver shall hold and keep valid an Alberta driver's licence of Class 1, 2, 3, 4 or 5 for the vehicle used. The Driver shall operate a commercial vehicle registered with a Class 1 plate, because the vehicle carries another person's goods for compensation. The Driver shall keep commercial automobile liability insurance of at least $1,000,000 and cargo insurance of at least $15,000 for loss or damage to goods carried, as required by section 24 of the Vehicle Equipment and Inspection Regulation (Alberta Reg. 314/2002) for vehicles of 12,700 kg registered gross weight or less. The Driver shall provide current policy details and expiry dates to the Company and must stop driving on a Company job if any licence, registration or insurance expires or is cancelled.`] },
        { h: "Screening and record checks", p: [`Before activation, and at renewal as the Company requires, the Driver shall provide a Criminal Record Check dated within 90 days showing a Clear result, and a driver's abstract dated within 30 days showing no licence suspension, no impaired or careless driving conviction and three or fewer demerit points. The Driver authorises the Company or its agent to obtain the driver's abstract and consents to the collection and use of the criminal record check and driving record under the Personal Information Protection Act (Alberta) and the Access to Motor Vehicle Information Regulation (Alberta Reg. 140/2003). The Driver shall tell the Company within 24 hours of any new criminal charge or conviction, licence suspension, demerit points, collision or insurance cancellation. The Company may request a new abstract and criminal record check at any time.`] },
        { h: "City and provincial licensing", p: [`The Driver shall keep every business, delivery/courier or parking permit needed in the city where the Driver works. Calgary couriers do not need a City of Calgary business licence; Edmonton lists Delivery and Logistic Service under Business Licence Bylaw 20002; Red Deer requires a business licence under Bylaw 3609/2018 (courier parking permit under Traffic Bylaw 3707/2025); Lethbridge requires a Delivery/Courier Service licence under Business Licence Bylaw 5658 and a courier parking permit. The Driver shall follow the Traffic Safety Act (Alberta), the Vehicle Equipment and Inspection Regulation, WCB-Alberta rules and every city traffic and loading bylaw.`] },
        { h: "Workers' compensation and safety", p: [`Courier delivery is a compulsory WCB-Alberta industry (Industry 50714, General Trucking). The Driver shall keep a WCB-Alberta account, personal coverage or clearance letter current, or the Company may register and cover the Driver as a worker and deduct the premium from amounts payable. The Driver shall secure every load, inspect straps and cargo, follow safe lifting and driving practices and report any collision, injury, loss, damage or delay to the Company the same day.`] },
        { h: "Charges, platform fee and driver pay", p: [`For each job, the customer pays a per-kilometre charge calculated at the city ceiling used by the Company ( Calgary $1.91/km; Edmonton $1.85/km; Red Deer and Lethbridge capped at $1.91/km because those cities set no taxi maximum), plus $35 pickup labour, plus $35 drop-off labour, plus the Company's fee. The Company's fee is 25% of the per-kilometre charge plus 15% of the $70 driver labour fees ($10.50). The Driver is paid the per-kilometre charge plus the $70 labour fees after the driver pickup signature, the partner/buyer pickup release, the driver drop-off confirmation and the partner/buyer drop-off acceptance are recorded. The Company may withhold or recover pay for an uncompleted, fraudulent, duplicated or chargeback job.`] },
        { h: "Pickup release and drop-off", p: [`At pickup the Driver signs to accept the job and confirms the tools and their condition. The Driver checks in at the pickup geofence before the partner or buyer signs the pickup release, and checks in at the drop-off geofence before signing delivery. An outside check-in alerts the office and blocks the signature unless the office overrides it. At the drop-off the Driver delivers the tools to the named address, records any shortage or damage and signs the delivery confirmation. The partner or buyer signs the drop-off acceptance. The Driver shall not leave tools unsecured unless the customer instructs in writing. Title and risk of loss or damage remain with the customer, and the Driver must carry the cargo insurance required by law.`] },
        { h: "Conduct, privacy and non-solicitation", p: [`The Driver shall act honestly and professionally, follow the customer's reasonable instructions, protect tools from weather and damage, and not solicit the customer's tools or business away from the Company during the job or for six months after. Customer names, addresses and job details are confidential and shall be used only for the job. The Driver shall not take photos of customer property except as needed to record damage or delivery and shall follow the Personal Information Protection Act (Alberta).`] },
        { h: "Term, suspension and termination", p: [`This Agreement starts when both parties e-sign and continues job by job until ended. Either party may end it for any reason with written notice. The Company may suspend or end it immediately if the Driver's licence, insurance, cargo insurance, registration or WCB coverage expires; a criminal record or driving record check is not clear; the Driver carries a person or animal; the Driver drives unsafely, is impaired, commits fraud, theft or harassment; or the Driver breaches this Agreement or the law. On ending, the Driver must finish or hand over any active job and return Company property. Pay earned on completed signed jobs remains payable.`] },
        { h: "Liability, indemnity and insurance", p: [`The Driver indemnifies the Company against all claims, losses, fines and costs caused by the Driver's negligence, unlawful act, uninsured or underinsured use, or breach of this Agreement. The Driver is responsible for their own vehicle, fuel, repairs, insurance, tickets and taxes. The Company is not liable for the Driver's acts except as required by law. The Driver must maintain the insurance required in this Agreement and provide proof on request.`] },
        { h: "Dispute resolution and general", p: [`This Agreement is governed by the laws of Alberta and the federal laws of Canada that apply in Alberta. The parties shall first try to resolve a dispute by discussion, then by mediation or arbitration in Alberta under the Arbitration Act (Alberta). This Agreement and the signed job contracts form the entire agreement. Electronic signatures are valid under the Electronic Transactions Act (Alberta). If a clause is invalid, the rest remains in force. The Company may update the fee schedule or city ceilings on written notice to the Driver before the next job; a job already accepted keeps its price. Template version ${TD_VERSION}. Prepared with legal research and not legal advice.`] }
      ],
      signBlocks: [
        { title: "SIGNED FOR TIGER STRIPED", rows: [
          ["Name", office ? office.signedName : company.signer],
          ["Title", office ? (office.title || "Authorized representative") : "Hiring desk / authorized representative"],
          ["Date", office ? fmtDateTime(office.signedAt) : "________________"],
          ["Signature", office ? `/s/ ${office.signedName}` : "________________"]
        ] },
        { title: "SIGNED BY THE DELIVERY DRIVER", rows: [
          ["Name", driver ? driver.driverSignedName : app.name],
          ["Business name", app.company || "Independent contractor"],
          ["City", tdCity(app.city).name],
          ["Date", driver ? fmtDateTime(driver.driverSignedAt) : "________________"],
          ["Signature", driver ? `/s/ ${driver.driverSignedName}` : "________________"]
        ] }
      ],
      note: `Tool Delivery Driver agreement TDD-${app.id}. Tools only, no people. ${office && driver ? `Signed by ${driver.driverSignedName} and ${office.signedName}.` : "Awaiting both signatures."} Template ${TD_VERSION}.`
    }) : "";
    if (opts.textOnly) return text2;
    const pdf = typeof contractPdfFile === "function" ? contractPdfFile(text2, { reference: `TDD-${app.id}`, footer: office && driver ? `Signed by ${office.signedName} & ${driver.driverSignedName}` : "Awaiting signatures" }) : { dataUrl: "", size: "0 KB", bytes: 0, mime: "application/pdf" };
    return {
      id: `TDD-${app.id}`, kind: "driver", refId: app.id,
      name: `Tool delivery driver agreement - ${app.name}`,
      fileName: `${app.id}-tool-delivery-driver-agreement.pdf`,
      ...pdf, typeLabel: "Tool Delivery Driver agreement", at: new Date().toISOString(),
      by: office && driver ? `${office.signedName} / ${driver.driverSignedName}` : driver ? driver.driverSignedName : app.name,
      status: office && driver ? "Signed by both parties" : "Awaiting signatures",
      note: `Tools-only independent contractor agreement · ${tdCity(app.city).name} · Tiger Striped fee 25% distance + 15% labour`
    };
  };
  var tdBuildBuyerDoc = (req, opts = {}) => {
    const company = typeof contractCompany === "function" ? contractCompany() : { name: "Tiger Striped", address: "Calgary, Alberta, Canada", phone: "1-587-914-6423", email: "office@tigerstriped.ca", signer: "Tiger Striped office" };
    const q = req.rate || tdQuote(req.city, req.distanceKm);
    const sig = req.buyerTerms || {};
    const officeSig = req.officeTermsSignature || null;
    const text2 = typeof documentText === "function" ? documentText({
      heading: "TOOL DELIVERY ACCEPTANCE TERMS AND CONDITIONS",
      contractNo: `TDB-${req.id}`,
      version: TD_VERSION,
      portal: company.name,
      meta: [
        ["Company", company.name], ["Business address", company.address], ["Telephone", company.phone], ["Email", company.email],
        ["Buyer / partner", req.party || req.requestedByName || ""], ["Contact", req.requestedByName || ""], ["Email", req.email || ""], ["Phone", req.phone || ""],
        ["Service city", `${q.cityName}, Alberta`], ["Pickup address", req.pickupAddress || ""], ["Drop-off / job address", req.dropoffAddress || ""],
        ["Requested time", req.when || ""], ["Tools", `${req.tools || ""}${req.toolCount ? ` (${req.toolCount} items)` : ""}`],
        ["Service rule", "Tools only - no people or animals carried"],
        ...(q.flat ? [["Delivery option", "Tool Delivery Driver · same city only"], ["Flat rate", `${money(q.baseFare || 100)} + GST ${money(q.gst || 5)} (5%)`], ["Driver payout", money(q.driverPay || 80)], ["Tiger Striped keeps", money(q.tigerFee || 20)], ["Customer total", money(q.customerTotal || 105)]] : [["Distance", `${Number(q.distanceKm).toFixed(1)} km at ${money(q.ratePerKm)}/km`], ["Per-km charge", money(q.distanceCharge)], ["Pickup labour", money(q.pickupFee)], ["Drop-off labour", money(q.dropoffFee)], ["Driver payout", money(q.driverPay)], ["Tiger Striped fee (25% distance + 15% labour)", money(q.tigerFee)], ["Customer total", money(q.customerTotal)]]),
        ["Rate authority", `${q.authority}. ${q.capType}.`]
      ],
      clauses: [
        { h: "Parties and service", p: [`This Tool Delivery Acceptance Terms and Conditions is made as of the electronic signature below at ${company.address}, between ${req.party || req.requestedByName || "the buyer"}${req.email ? ` (${req.email})` : ""} (the "Buyer" or "Partner") and ${company.name} (the "Company"). The Company arranges for an independent subcontractor delivery driver to move the Buyer's tools and equipment only from the pickup address to the drop-off address in ${q.cityName}, Alberta.`] },
        { h: "Tools only - no people or animals", p: [`The Buyer shall book tools and equipment only. No person, passenger, child or animal may be carried in the delivery vehicle. The Buyer shall not include illegal items, dangerous goods, alcohol, drugs, firearms, cash or living things. The driver may inspect the load and refuse any load that is unsafe, too heavy, unlawful or not tools.`] },
        { h: "Charges and payment", p: [q.flat ? `The Buyer and Seller are in the same city (${q.cityName}). The Buyer agrees to pay the flat Tool Delivery Driver rate of ${money(q.baseFare || 100)} plus GST at 5% of ${money(q.gst || 5)}, for a total customer charge of ${money(q.customerTotal || 105)}. Tiger Striped keeps ${money(q.tigerFee || 20)} and the driver payout is ${money(q.driverPay || 80)}. If the Buyer is a Tiger Striped partner, the total customer charge is deducted from the partner's next contractor payout with a receipt to the partner, and Tiger Striped posts the charge to Tool Delivery on its books and pays the driver. The driver saves the route snapshot and map tiles on the device before the run so the pickup and drop-off still open with no service. The route snapshot stays for up to 8 routes and the tile cache holds up to 320 tiles. The saved map is removed when the device is reset.` : `The Buyer agrees to pay the distance charge of ${money(q.distanceCharge)} (${Number(q.distanceKm).toFixed(1)} km at the ${money(q.ratePerKm)}/km ${q.cityName} ceiling), the $35 pickup labour fee, the $35 drop-off labour fee, and the Tiger Striped fee of ${money(q.tigerFee)} (25% of the distance charge plus 15% of the $70 driver labour fees). The total customer charge is ${money(q.customerTotal)}. The driver payout is ${money(q.driverPay)} (distance plus the $70 labour fees). Tiger Striped keeps the Tiger Striped fee. If the Buyer is a Tiger Striped partner, the total customer charge is deducted from the partner's next contractor payout with a receipt to the partner, and Tiger Striped posts the charge to Tool Delivery on its books and pays the driver. When the tools are moved to a new job site, the driver payout is released when the job is complete. The per-km ceiling is Calgary $1.91/km (City of Calgary Livery Transport Bylaw 20M2021, as amended), Edmonton $1.85/km (Vehicle for Hire Bylaw 17400, Schedule A), and Red Deer and Lethbridge $1.91/km as the Company's platform ceiling because those cities set no taxi maximum (Red Deer Bylaw 3706/2024; Lethbridge Bylaw 5658 as amended by Bylaw 6422). No GST or other tax is added unless required by law.`] },
        { h: "Pickup release and signatures", p: [`The Buyer shall give accurate pickup and drop-off addresses, access details, tool list and count, and a safe place to load. The assigned driver signs to accept the job and the pickup. The driver checks in at the pickup geofence before the Buyer signs the pickup release, and checks in at the drop-off geofence before signing drop-off. The Buyer signs the pickup release before the tools are released. The driver signs the drop-off confirmation and the Buyer signs the drop-off acceptance. An outside check-in alerts the office and blocks the signature unless the office overrides it. A job is complete only when both pickup signatures and both drop-off signatures are recorded. Electronic signatures are valid under the Electronic Transactions Act (Alberta).`] },
        { h: "Driver status and screening", p: [`The delivery driver is an independent subcontractor using their own commercial vehicle, not an employee or agent of the Company or the Buyer. Before activation, the Company records the driver's valid Alberta licence, driver's abstract dated within 30 days, Criminal Record Check dated within 90 days, Class 1 commercial plate, commercial auto and cargo insurance as required by Alberta law, WCB-Alberta coverage and any required city business or courier licence. The Company does not guarantee a driver is available for every requested time.`] },
        { h: "Risk, loss and damage", p: [`The Buyer's tools travel at the Buyer's risk. The Buyer should remove or protect valuable, fragile or weather-sensitive items and tell the driver about any special handling. Any loss, shortage or damage must be reported to the Company in writing within 24 hours with photos if possible. The driver carries cargo insurance of at least $15,000 as required by the Vehicle Equipment and Inspection Regulation (Alberta Reg. 314/2002) s. 24. The Company is not the carrier and is not liable for the driver's acts beyond the Tiger Striped fee it keeps, to the extent the law allows.`] },
        { h: "Cancellation and refusal", p: [`The Buyer may cancel a request before a driver signs pickup at no charge. If the tools are not ready, unsafe or not as described, the driver may refuse the job and no payout is due. A false booking or a booking that includes a person or animal is cancelled and may end the Buyer's use of the service.`] },
        { h: "Privacy, law and e-signature", p: [`The Company collects the Buyer's contact and delivery details only to arrange and record the job, under the Personal Information Protection Act (Alberta). This Agreement is governed by Alberta law. Electronic signatures have the same effect as handwritten signatures under the Electronic Transactions Act (Alberta). Disputes go to discussion, then mediation or arbitration in Alberta. Template version ${TD_VERSION}. General information, not legal advice.`] }
      ],
      signBlocks: [
        { title: "SIGNED FOR TIGER STRIPED (ACCEPTANCE)", rows: [
          ["Name", officeSig ? officeSig.signedName : company.signer],
          ["Title", "Authorized representative"],
          ["Date", officeSig ? fmtDateTime(officeSig.signedAt) : "________________"],
          ["Signature", officeSig ? `/s/ ${officeSig.signedName}` : "________________"]
        ] },
        { title: "SIGNED BY THE BUYER / PARTNER", rows: [
          ["Buyer / partner", req.party || req.requestedByName || ""],
          ["Name", sig.signedName || req.requestedByName || ""],
          ["Role", req.requestedByRole || ""],
          ["Date", sig.signedAt ? fmtDateTime(sig.signedAt) : "________________"],
          ["Signature", sig.signedAt ? `/s/ ${sig.signedName}` : "________________"]
        ] }
      ],
      note: `Tool delivery acceptance TDB-${req.id}. Tools only. Customer total ${money(q.customerTotal)} · driver payout ${money(q.driverPay)} · Tiger Striped fee ${money(q.tigerFee)}. Template ${TD_VERSION}.`
    }) : "";
    if (opts.textOnly) return text2;
    const pdf = typeof contractPdfFile === "function" ? contractPdfFile(text2, { reference: `TDB-${req.id}`, footer: sig.signedAt ? `Signed by ${sig.signedName}` : "Awaiting buyer signature" }) : { dataUrl: "", size: "0 KB", bytes: 0, mime: "application/pdf" };
    return {
      id: `TDB-${req.id}`, kind: "buyer", refId: req.id,
      name: `Tool delivery acceptance terms - ${req.id}`,
      fileName: `${req.id}-tool-delivery-acceptance-terms.pdf`,
      ...pdf, typeLabel: "Tool delivery acceptance terms", at: req.at,
      by: sig.signedName || req.requestedByName || "", status: sig.signedAt ? "Signed by buyer" : "Awaiting signature",
      note: `Tools only · ${q.cityName} · ${money(q.customerTotal)} total · Tiger Striped fee ${money(q.tigerFee)}`
    };
  };
  var tdBuildJobDoc = (req, opts = {}) => {
    const company = typeof contractCompany === "function" ? contractCompany() : { name: "Tiger Striped", address: "Calgary, Alberta, Canada", phone: "1-587-914-6423", email: "office@tigerstriped.ca", signer: "Tiger Striped office" };
    const q = req.rate || tdQuote(req.city, req.distanceKm);
    const driver = tdState().applications.find((a) => a && a.id === req.driverId) || null;
    const bp = req.pickup || {};
    const bd = req.dropoff || {};
    const text2 = typeof documentText === "function" ? documentText({
      heading: "TOOL PICKUP AND DROP-OFF SERVICE CONTRACT",
      contractNo: `TDJ-${req.id}`,
      version: TD_VERSION,
      portal: company.name,
      meta: [
        ["Company", company.name], ["Business address", company.address], ["Telephone", company.phone], ["Email", company.email],
        ["Request", req.id], ["Buyer / partner", req.party || req.requestedByName || ""], ["Buyer contact", `${req.requestedByName || ""} · ${req.email || ""} · ${req.phone || ""}`],
        ["Delivery driver", driver ? `${driver.name}${driver.company ? ` · ${driver.company}` : ""}` : "Not assigned yet"],
        ["Driver vehicle / plate", driver ? `${driver.vehicle || ""} · ${driver.plate || ""}` : ""],
        ["Service city", `${q.cityName}, Alberta`], ["Pickup address", req.pickupAddress || ""], ["Drop-off / job address", req.dropoffAddress || ""],
        ["Requested time", req.when || ""], ["Tools", `${req.tools || ""}${req.toolCount ? ` (${req.toolCount} items)` : ""}`], ["Notes", req.notes || "None"],
        ...(q.flat ? [["Delivery option", "Tool Delivery Driver · same city only"], ["Flat rate", `${money(q.baseFare || 100)} + GST ${money(q.gst || 5)} (5%)`], ["Driver payout", money(q.driverPay || 80)], ["Tiger Striped keeps", money(q.tigerFee || 20)], ["Customer total", money(q.customerTotal || 105)]] : [["Distance", `${Number(q.distanceKm).toFixed(1)} km at ${money(q.ratePerKm)}/km`], ["Per-km charge", money(q.distanceCharge)], ["Pickup labour", money(q.pickupFee)], ["Drop-off labour", money(q.dropoffFee)], ["Driver payout", money(q.driverPay)], ["Tiger Striped fee (25% distance + 15% labour)", money(q.tigerFee)], ["Customer total", money(q.customerTotal)]]),
        ["Service rule", "Tools only - no people or animals carried"]
      ],
      clauses: [
        { h: "Parties and job", p: [`This Tool Pickup and Drop-off Service Contract is made for request ${req.id} at ${company.address}, between ${req.party || req.requestedByName || "the Buyer/Partner"} (the "Buyer" or "Partner"), ${driver ? `${driver.name}${driver.company ? ` of ${driver.company}` : ""} (the "Delivery Driver")` : "the Delivery Driver once assigned"}, and ${company.name} (the "Company" or "Platform"). The Delivery Driver is an independent subcontractor using their own commercial vehicle. The Company arranges the job and records the signatures and fees.`] },
        { h: "Tools only - no people or animals", p: [`Only tools and equipment listed above may be carried. No person, passenger, child or animal may be in the vehicle. No illegal items, dangerous goods, alcohol, drugs, firearms, cash or living things. The Delivery Driver must inspect the load, secure it and refuse anything unsafe or outside this clause.`] },
        { h: "Charges and payout", p: [q.flat ? `The Buyer and Seller are in the same city (${q.cityName}). The Buyer pays the flat Tool Delivery Driver rate of ${money(q.baseFare || 100)} plus GST at 5% of ${money(q.gst || 5)}, for a total of ${money(q.customerTotal || 105)}. Tiger Striped keeps ${money(q.tigerFee || 20)} and the Delivery Driver is paid ${money(q.driverPay || 80)} after both pickup signatures and both drop-off signatures are recorded. No payout is due until completion. If the Buyer is a Tiger Striped partner, the full customer total is deducted from the partner's next contractor payout with a receipt to the partner, and Tiger Striped posts the charge to Tool Delivery on its books. The driver saves the route snapshot and map tiles on the device before the run; the route snapshot stays for up to 8 routes and the tile cache holds up to 320 tiles, and the saved map is removed when the device is reset.` : `The Buyer pays ${money(q.customerTotal)}: ${money(q.distanceCharge)} distance (${Number(q.distanceKm).toFixed(1)} km at ${money(q.ratePerKm)}/km), ${money(q.pickupFee)} pickup labour, ${money(q.dropoffFee)} drop-off labour and ${money(q.tigerFee)} Tiger Striped fee. The Tiger Striped fee is 25% of the distance charge plus 15% of the $70 driver labour fees. The Delivery Driver is paid ${money(q.driverPay)} (distance plus the $70 labour fees) after both pickup signatures and both drop-off signatures are recorded. No payout is due until completion. When the tools are moved to a new job site, the driver payout is released on completion. If the Buyer is a Tiger Striped partner, the full customer total is deducted from the partner's next contractor payout with a receipt to the partner, and Tiger Striped posts the charge to Tool Delivery on its books.`] },
        { h: "Pickup release and acceptance", p: [`The Delivery Driver signs to accept the job, inspect the tools and take custody for carriage. The Delivery Driver checks in at the pickup geofence before pickup release, and the Buyer/Partner signs the pickup release and confirms the tools are safe to transport and are tools only. An outside check-in alerts the office and blocks the signature unless the office overrides it. The Delivery Driver must not carry a person or animal at any time. The load must be secured for the trip.`] },
        { h: "Drop-off and acceptance", p: [`The Delivery Driver checks in at the drop-off geofence before signing drop-off, delivers the tools to the drop-off address, records any shortage, damage or delay and signs the drop-off confirmation. An outside check-in alerts the office and blocks the signature unless the office overrides it. The Buyer/Partner signs the drop-off acceptance confirming receipt in good condition or recording a written damage or shortage note. A job is complete only when the drop-off acceptance is signed. Any claim should be noted at drop-off and sent in writing within 24 hours.`] },
        { h: "Driver licence, insurance and safety", p: [`The Delivery Driver holds a valid Alberta licence, a commercial vehicle with Class 1 plate, commercial auto liability of at least $1,000,000, cargo insurance of at least $15,000 as required by the Vehicle Equipment and Inspection Regulation (Alberta Reg. 314/2002) s. 24, and current WCB-Alberta coverage or clearance. Courier delivery is a compulsory WCB industry (Industry 50714). The Driver follows the Traffic Safety Act (Alberta), city loading bylaws and safe driving rules.`] },
        { h: "Risk, liability and indemnity", p: [`The Buyer's tools travel at the Buyer's risk. The Driver is responsible for loss or damage caused by the Driver's negligence or breach and must carry cargo insurance. The Driver indemnifies the Company and the Buyer for claims caused by the Driver's negligence, unlawful act or breach. The Company is not the carrier and is not liable for the Driver's acts beyond the Tiger Striped fee it keeps, to the extent the law allows.`] },
        { h: "E-signatures and law", p: [`This contract is governed by Alberta law. Electronic signatures are valid under the Electronic Transactions Act (Alberta). The four signature blocks below record the driver pickup acceptance, buyer/partner pickup release, driver drop-off confirmation and buyer/partner drop-off acceptance. Template version ${TD_VERSION}. General information, not legal advice.`] }
      ],
      signBlocks: [
        { title: "DRIVER PICKUP ACCEPTANCE", rows: [
          ["Driver", driver ? driver.name : "________________"],
          ["Company", driver ? (driver.company || "Independent contractor") : "________________"],
          ["Date", bp.driverSignedAt ? fmtDateTime(bp.driverSignedAt) : "________________"],
          ["Signature", bp.driverSignedAt ? `/s/ ${bp.driverSignedName}` : "________________"]
        ] },
        { title: "BUYER / PARTNER PICKUP RELEASE", rows: [
          ["Buyer / partner", req.party || req.requestedByName || ""],
          ["Name", bp.buyerSignedName || ""],
          ["Date", bp.buyerSignedAt ? fmtDateTime(bp.buyerSignedAt) : "________________"],
          ["Signature", bp.buyerSignedAt ? `/s/ ${bp.buyerSignedName}` : "________________"]
        ] },
        { title: "DRIVER DROP-OFF CONFIRMATION", rows: [
          ["Driver", driver ? driver.name : "________________"],
          ["Date", bd.driverSignedAt ? fmtDateTime(bd.driverSignedAt) : "________________"],
          ["Signature", bd.driverSignedAt ? `/s/ ${bd.driverSignedName}` : "________________"],
          ["Drop-off note", bd.driverNote || "None"]
        ] },
        { title: "BUYER / PARTNER DROP-OFF ACCEPTANCE", rows: [
          ["Buyer / partner", req.party || req.requestedByName || ""],
          ["Name", bd.buyerSignedName || ""],
          ["Condition", bd.buyerCondition || ""],
          ["Note", bd.buyerNote || "None"],
          ["Date", bd.buyerSignedAt ? fmtDateTime(bd.buyerSignedAt) : "________________"],
          ["Signature", bd.buyerSignedAt ? `/s/ ${bd.buyerSignedName}` : "________________"]
        ] },
        { title: "TIGER STRIPED PLATFORM RECORD", rows: [
          ["Company", company.name],
          ["Platform fee", money(q.tigerFee)],
          ["Recorded", fmtDateTime(new Date().toISOString())]
        ] }
      ],
      note: `Tool delivery job contract TDJ-${req.id}. Tools only. Customer total ${money(q.customerTotal)} · driver payout ${money(q.driverPay)} · Tiger Striped fee ${money(q.tigerFee)}. Template ${TD_VERSION}.`
    }) : "";
    if (opts.textOnly) return text2;
    const pdf = typeof contractPdfFile === "function" ? contractPdfFile(text2, { reference: `TDJ-${req.id}`, footer: `Request ${req.id} · tools only` }) : { dataUrl: "", size: "0 KB", bytes: 0, mime: "application/pdf" };
    const done = Boolean(bp.driverSignedAt && bp.buyerSignedAt && bd.driverSignedAt && bd.buyerSignedAt);
    return {
      id: `TDJ-${req.id}`, kind: "job", refId: req.id,
      name: `Tool pickup & drop-off contract - ${req.id}`,
      fileName: `${req.id}-tool-pickup-dropoff-contract.pdf`,
      ...pdf, typeLabel: "Tool pickup & drop-off contract", at: new Date().toISOString(),
      by: driver ? driver.name : req.requestedByName || "", status: done ? "All four signatures recorded" : "In progress",
      note: `Tools only · driver ${driver ? driver.name : "not assigned"} · customer total ${money(q.customerTotal)}`
    };
  };
  var tdRefreshDriverDoc = (s2, app) => {
    if (!app) return;
    const doc = tdBuildDriverDoc(app);
    tdSaveDoc(s2, doc);
    app.docId = doc.id;
  };
  var tdRefreshBuyerDoc = (s2, req) => {
    if (!req) return;
    const doc = tdBuildBuyerDoc(req);
    tdSaveDoc(s2, doc);
    req.buyerDocId = doc.id;
  };
  var tdRefreshJobDoc = (s2, req) => {
    if (!req) return;
    const doc = tdBuildJobDoc(req);
    tdSaveDoc(s2, doc);
    req.jobDocId = doc.id;
  };
  var tdContractTextHtml = (text, label = "Full contract") => `<div class="td-contract-doc" data-td-contract="1" tabindex="0" role="region" aria-label="${esc(label)}">
        <div class="td-contract-doc-head">${icon("file")}<b>${esc(label)}</b><span class="tiny dim">This is the full contract. Your typed name and date are written on the PDF.</span></div>
        <pre>${esc(String(text || ""))}</pre>
      </div>`;
  var tdRequestContractText = (data = {}) => {
    const s2 = get();
    const p = tdParty(s2, data.portal || "portal");
    const name = String(data.name || p.name || "Requester");
    const party = String(data.party || p.company || name);
    const email = String(data.email || p.email || "");
    const phone = String(data.phone || p.phone || "");
    const q = tdQuote(tdCity(String(data.city || "calgary")).key, Math.max(0, Number(data.km ?? 10) || 0), tdPremium(s2));
    const preview = {
      id: tdId(s2, "TD", tdState().requests), at: new Date().toISOString(), portal: String(data.portal || "portal"),
      requestedByRole: s2.role === "admin" ? "Administrator" : s2.role === "sales" ? "Sales associate" : s2.role === "contractor" ? "Partner" : "Customer",
      requestedByEmail: tdProfileEmail(s2) || email, requestedByName: name, party, contactEmail: email, email, phone,
      city: q.cityKey, pickupAddress: String(data.pickup || ""), dropoffAddress: String(data.dropoff || ""), when: String(data.when || `${todayISO()}T10:00`),
      tools: String(data.tools || ""), toolCount: Math.max(1, Math.round(Number(data.count ?? 1) || 1)), notes: String(data.notes || ""), distanceKm: q.distanceKm, rate: q, buyerTerms: null
    };
    return tdBuildBuyerDoc(preview, { textOnly: true });
  };
  var tdRequestFormContractData = () => ({
    portal: val("td-req-portal"), name: val("td-req-name"), party: val("td-req-party"), email: val("td-req-email"), phone: val("td-req-phone"),
    city: val("td-req-city"), km: typeof tdRouteFormKm === "function" ? tdRouteFormKm(val("td-req-distance")) : val("td-req-distance"), pickup: val("td-req-pickup"), dropoff: val("td-req-dropoff"),
    when: val("td-req-when"), count: val("td-req-count"), tools: val("td-req-tools"), notes: val("td-req-notes")
  });
  var tdRefreshRequestContract = () => {
    const box = document.getElementById("td-req-contract");
    if (box) box.innerHTML = tdContractTextHtml(tdRequestContractText(tdRequestFormContractData()), "Tool Delivery Acceptance Terms and Conditions");
  };
  var tdOpenSign = ({ title, subtitle, terms, contract, contractLabel, action, id, submitLabel, checkboxLabel, defaultName, hint }) => {
    openModal({
      title, subtitle, action, submitLabel, wide: true,
      body: `<input type="hidden" id="td-sign-id" value="${esc(id || "")}">
        ${terms}
        ${contract ? tdContractTextHtml(contract, contractLabel || "Full contract") : ""}
        <div class="field"><span>Terms and conditions</span>
          <label class="checkline mt6"><input type="checkbox" id="td-sign-agree"> ${esc(checkboxLabel)}</label>
        </div>
        ${field({ label: "Signature - type your full legal name", id: "td-sign-name", value: defaultName || "", placeholder: "e.g. Alex Morgan", attrs: 'class="sig-input" autocomplete="off"', hint: hint || "Typing your name here is your electronic signature under the Electronic Transactions Act (Alberta)." })}
        <div class="tiny dim">${esc(subtitle || "")}</div>`
    });
  };
  var tdRequestCard = (req, s2) => {
    const q = req.rate || tdQuote(req.city, req.distanceKm);
    const st = tdReqStatus(req);
    const driver = tdState().applications.find((a) => a && a.id === req.driverId) || null;
    const canBuyer = tdCanBuyerSign(s2, req);
    const buyerDoc = tdState().documents.find((d) => d && d.id === `TDB-${req.id}`);
    const jobDoc = tdState().documents.find((d) => d && d.id === `TDJ-${req.id}`);
    const actions = [];
    if (req.driverId && !req.pickup?.buyerSignedAt && canBuyer) actions.push(`<button class="btn sm primary" type="button" data-action="td-buyer-pickup-open" data-id="${esc(req.id)}">${icon("check")}Sign pickup release</button>`);
    if (req.driverId && req.dropoff?.driverSignedAt && !req.dropoff?.buyerSignedAt && canBuyer) actions.push(`<button class="btn sm primary" type="button" data-action="td-buyer-dropoff-open" data-id="${esc(req.id)}">${icon("check")}Sign drop-off acceptance</button>`);
    if (tdIsAdmin(s2) && st === "Completed" && req.payoutStatus !== "Paid") actions.push(`<button class="btn sm subtle" type="button" data-action="td-payout-paid" data-id="${esc(req.id)}">${icon("wallet")}Mark driver paid</button>`);
    if (tdIsAdmin(s2) && !req.driverId && st === "Open") {
      if (tdKmPending(req)) actions.push(`<button class="btn sm primary" type="button" data-action="td-km-accept" data-id="${esc(req.id)}">${icon("check")}Accept ${Number(q.distanceKm).toFixed(1)} km</button>`);
      actions.push(`<button class="btn sm ghost" type="button" data-action="td-km-edit-open" data-id="${esc(req.id)}">${icon("settings")}Change km</button>`);
    }
    return `<div class="card td-request-card" data-request-id="${esc(req.id)}" data-status="${esc(st)}" data-km-status="${esc(tdKmStatus(req))}">
      <div class="card-head"><h3>${icon("truck")}${esc(req.id)} · ${esc(req.party || req.requestedByName || "Tool delivery")}</h3><div class="right flex gap6">${badge(st, tdStatusTone(st))}${tdKmPending(req) ? badge("km to confirm", "warn") : req.kmChanged ? badge("km changed", "tiger") : ""}${badge(q.cityName, "muted")}</div></div>
      <div class="td-route"><div><span class="td-pin">A</span><div><div class="tiny dim">Pickup</div><b>${esc(req.pickupAddress || "")}</b></div></div><div class="td-arrow">→</div><div><span class="td-pin">B</span><div><div class="tiny dim">Drop-off / job</div><b>${esc(req.dropoffAddress || "")}</b></div></div></div>
      ${tdRouteSavedHtml(req.route, req.id)}
      ${(typeof tdCanSeePreciseTrip === "function" && tdCanSeePreciseTrip(req, s2))
        ? `${typeof tdCheckinRequestHtml === "function" ? tdCheckinRequestHtml(req) : ""}${typeof tdTripHistoryHtml === "function" ? tdTripHistoryHtml(req, s2) : ""}`
        : (typeof tdCheckinSummaryHtml === "function" ? tdCheckinSummaryHtml(req) : "")}
      <div class="receipt mt10">
        ${kv("Tools", `${esc(req.tools || "")}${req.toolCount ? ` · ${esc(String(req.toolCount))} item${Number(req.toolCount) === 1 ? "" : "s"}` : ""}`)}
        ${kv("Requested time", esc(req.when || "As soon as a driver is available"))}
        ${q.flat ? `${kv("Delivery option", "Tool Delivery Driver · same city only")}${kv("Flat rate", `${money(q.baseFare || 100)} + GST ${money(q.gst || 5)} (5%)`)}${kv("Driver payout", `<b>${money(q.driverPay || 80)}</b>`)}${kv("Tiger Striped keeps", money(q.tigerFee || 20))}${kv("Customer total", `<b>${money(q.customerTotal || 105)}</b>`)}${req.sourceLabel ? kv("Source", `${esc(req.sourceLabel)}${req.sourceRef ? ` · ${esc(req.sourceRef)}` : ""}`) : ""}` : `${kv("City rate", `${money(q.ratePerKm)}/km · ${esc(q.capType)}`)}
        ${kv("Customer in this km", `<b>${esc(tdCustomerLabel(req))}</b>`)}
        ${req.kmRequested !== undefined && Number(req.kmRequested) !== Number(q.distanceKm) ? kv("Distance typed by requester", `${Number(req.kmRequested).toFixed(1)} km`) : ""}
        ${kv("Distance", `${Number(q.distanceKm).toFixed(1)} km${req.kmSource === "route" ? " · route km used for pricing" : ""}${tdKmPending(req) ? " · waiting for Tiger Striped" : ""}`)}
        ${kv("Driver pickup + drop-off labour", `${money(q.pickupFee)} + ${money(q.dropoffFee)} = ${money(q.driverFees)}`)}
        ${kv("Per-km charge", money(q.distanceCharge))}
        ${kv("Driver payout", `<b>${money(q.driverPay)}</b>`)}
        ${Number(q.premiumDiscount) > 0 ? kv("Tiger Premium discount · 15% off the fee", `-${money(q.premiumDiscount)}`) : ""}
        ${kv(`Tiger Striped fee${Number(q.premiumDiscount) > 0 ? " after Tiger Premium" : " (25% distance + 15% labour)"}`, money(q.tigerFee))}
        ${kv("Customer total", `<b>${money(q.customerTotal)}</b>`)}`}
        ${req.moveToNewJob !== false ? kv("New job move", "Driver payout released on job completion") : kv("New job move", "Driver payout marked paid by the office")}
        ${req.partnerDeductedAt ? kv("Partner payout deduction", `${money(Number(req.partnerDeductedAmount) || Number(q.customerTotal) || 0)}${req.partnerDeductedPayoutId ? ` · ${esc(req.partnerDeductedPayoutId)}` : ""}${req.partnerDeductedWoId ? ` · job ${esc(req.partnerDeductedWoId)}` : ""}`) : ""}
      </div>
      ${req.notes ? `<div class="note mt10"><b>Notes:</b> ${esc(req.notes)}</div>` : ""}
      <div class="td-sign-grid mt12">
        <div class="td-sign-slot ${req.buyerTerms?.signedAt ? "done" : ""}"><span>Buyer acceptance</span><b>${req.buyerTerms?.signedAt ? `Signed · ${esc(req.buyerTerms.signedName)}` : "To sign"}</b><div class="tiny dim">${req.buyerTerms?.signedAt ? fmtDateTime(req.buyerTerms.signedAt) : ""}</div></div>
        <div class="td-sign-slot ${req.pickup?.buyerSignedAt ? "done" : ""}"><span>Partner pickup release</span><b>${req.pickup?.buyerSignedAt ? `Signed · ${esc(req.pickup.buyerSignedName)}` : "Waiting"}</b><div class="tiny dim">${req.pickup?.buyerSignedAt ? fmtDateTime(req.pickup.buyerSignedAt) : ""}</div></div>
        <div class="td-sign-slot ${req.pickup?.driverSignedAt ? "done" : ""}"><span>Driver pickup acceptance</span><b>${req.pickup?.driverSignedAt ? `Signed · ${esc(req.pickup.driverSignedName)}` : "Waiting"}</b><div class="tiny dim">${req.pickup?.driverSignedAt ? fmtDateTime(req.pickup.driverSignedAt) : ""}</div></div>
        <div class="td-sign-slot ${req.dropoff?.driverSignedAt ? "done" : ""}"><span>Driver drop-off confirmation</span><b>${req.dropoff?.driverSignedAt ? `Signed · ${esc(req.dropoff.driverSignedName)}` : "Waiting"}</b><div class="tiny dim">${req.dropoff?.driverSignedAt ? fmtDateTime(req.dropoff.driverSignedAt) : ""}</div></div>
        <div class="td-sign-slot ${req.dropoff?.buyerSignedAt ? "done" : ""}"><span>Partner drop-off acceptance</span><b>${req.dropoff?.buyerSignedAt ? `Signed · ${esc(req.dropoff.buyerSignedName)}` : "Waiting"}</b><div class="tiny dim">${req.dropoff?.buyerSignedAt ? fmtDateTime(req.dropoff.buyerSignedAt) : ""}</div></div>
        <div class="td-sign-slot ${driver ? "done" : ""}"><span>Assigned driver</span><b>${driver ? esc(driver.name) : "Not assigned"}</b><div class="tiny dim">${driver ? esc(driver.vehicle || "") : "An approved driver signs pickup to accept"}</div></div>
      </div>
      ${req.dropoff?.buyerCondition ? `<div class="note mt10"><b>Drop-off condition:</b> ${esc(req.dropoff.buyerCondition)}${req.dropoff.buyerNote ? ` · ${esc(req.dropoff.buyerNote)}` : ""}</div>` : ""}
      ${req.partnerDeductedAt ? `<div class="note mt10">${icon("wallet")} Tool delivery charge ${money(Number(req.partnerDeductedAmount) || Number(q.customerTotal) || 0)} was deducted from the partner payout${req.partnerDeductedPayoutId ? ` ${esc(req.partnerDeductedPayoutId)}` : ""}${req.partnerDeductedWoId ? ` on ${esc(req.partnerDeductedWoId)}` : ""} and posted to Tool Delivery. Receipt filed in the partner's payment papers.</div>` : ""}
      ${req.payoutStatus === "Paid" ? `<div class="note mt10">${icon("check")} Driver payout ${money(q.driverPay)} paid ${req.paidAt ? fmtDateTime(req.paidAt) : ""}${req.autoPaidAtCompletion ? " · released on job completion" : ""}.</div>` : req.payoutStatus === "Payable" ? `<div class="note mt10">${icon("wallet")} Job complete. Driver payout ${money(q.driverPay)} is payable.</div>` : req.payoutStatus === "Payable - held for note" ? `<div class="note mt10">${icon("alert")} Job complete. Driver payout ${money(q.driverPay)} is held for the damage or shortage note before payment.</div>` : ""}
      ${tdKmNote(req) ? `<div class="note mt10 td-km-note" data-km-status="${esc(tdKmStatus(req))}" data-km-requested="${esc(String(req.kmRequested ?? req.distanceKm ?? ""))}" data-km-current="${esc(String(q.distanceKm))}">${icon(tdKmPending(req) ? "clock" : req.kmChanged ? "alert" : "check")} ${esc(tdKmNote(req))}</div>` : ""}
      <div class="btn-row mt12">
        ${actions.join("")}
        ${buyerDoc ? `<button class="btn sm ghost" type="button" data-action="td-doc-open" data-id="${esc(buyerDoc.id)}">${icon("file")}Buyer terms PDF</button>` : ""}
        ${jobDoc ? `<button class="btn sm ghost" type="button" data-action="td-doc-open" data-id="${esc(jobDoc.id)}">${icon("file")}Job contract PDF</button>` : ""}
      </div>
      <div class="tiny dim mt8">${req.driverId ? "Both the delivery driver and the partner/buyer sign pickup and drop-off. The job completes when all four signatures are recorded. Pickup release needs an inside pickup check-in and drop-off signing needs a drop-off check-in." : tdKmPending(req) ? "Waiting for Tiger Striped office or an approved driver to confirm the km before a driver can take the job." : "Waiting for an approved Tool Delivery Driver to accept and sign pickup."}</div>
    </div>`;
  };
  var tdDriverApplicationCard = (app, s2) => {
    const checks = tdDriverChecks(app);
    const failed = checks.filter((c) => !c.ok);
    const admin = tdIsAdmin(s2);
    const doc = tdState().documents.find((d) => d && d.id === `TDD-${app.id}`);
    const active = app.status === "Active";
    return `<div class="card td-driver-card" data-driver-id="${esc(app.id)}" data-driver-status="${esc(app.status)}">
      <div class="card-head"><h3>${icon("user")}${esc(app.name)}${app.company ? ` · ${esc(app.company)}` : ""}</h3><div class="right flex gap6">${badge(app.status, tdDriverTone(app.status))}${badge(`${esc(tdCity(app.city).name)}`, "muted")}</div></div>
      <div class="tiny dim">${esc(app.id)} · ${esc(app.email)} · ${esc(app.phone)}</div>
      <div class="grid g3 mt12">
        <div><div class="tiny dim">Licence</div><div class="small">Class ${esc(app.licenceClass || "—")} · expires ${esc(app.licenceExpiry || "—")}</div></div>
        <div><div class="tiny dim">Vehicle / plate</div><div class="small">${esc(app.vehicle || "—")} · ${esc(app.plate || "—")} (${esc(app.plateClass || "—")})</div></div>
        <div><div class="tiny dim">Contact</div><div class="small">${esc(app.phone || "—")}</div></div>
      </div>
      <div class="td-screening mt12">
        <div class="flex between wrap gap8"><b>Screening record</b>${badge(failed.length ? `${failed.length} item${failed.length === 1 ? "" : "s"} not met` : "All screening checks met", failed.length ? "warn" : "ok")}</div>
        ${checks.map((c) => `<div class="td-check ${c.ok ? "ok" : "fail"}"><span>${c.ok ? "✓" : "✕"}</span><div><b>${esc(c.label)}</b><div class="tiny dim">${esc(c.detail)}</div></div></div>`).join("")}
      </div>
      <div class="receipt mt10">
        ${kv("Criminal record check", `${esc(app.crcResult || "—")} · dated ${esc(app.crcDate || "—")} · ref ${esc(app.crcRef || "—")}${app.crcFile ? ` · file ${esc(app.crcFile)}` : ""}`)}
        ${kv("Driver's abstract", `dated ${esc(app.abstractDate || "—")} · ${esc(String(app.abstractDemerits ?? "—"))} demerit points · suspensions: ${esc(app.abstractSuspensions || "—")} · convictions: ${esc(app.abstractConvictions || "—")} · ref ${esc(app.abstractRef || "—")}${app.abstractFile ? ` · file ${esc(app.abstractFile)}` : ""}`)}
        ${kv("Auto / cargo insurance", `${esc(app.insurer || "—")} · liability ${money(Number(app.liability) || 0)} exp ${esc(app.autoExpiry || "—")} · cargo ${money(Number(app.cargoAmount) || 0)} exp ${esc(app.cargoExpiry || "—")}`)}
        ${kv("WCB-Alberta", `${esc(app.wcbClearance || "—")} · dated ${esc(app.wcbDate || "—")}`)}
        ${kv("City licence / permit", esc(app.cityLicence || (tdCity(app.city).key === "calgary" ? "Not required in Calgary" : "Not given")))}
        ${kv("Lifting requirement", app.lift75 === true ? "Confirmed: can safely lift and carry 75-100 lb (34-45 kg)" : "Not confirmed yet")}
        ${app.agreement?.driverSignedAt ? kv("Driver agreement e-signature", `${esc(app.agreement.driverSignedName)} · ${fmtDateTime(app.agreement.driverSignedAt)}`) : kv("Driver agreement e-signature", "Not signed yet")}
        ${app.officeSignature?.signedAt ? kv("Tiger Striped e-signature", `${esc(app.officeSignature.signedName)} · ${fmtDateTime(app.officeSignature.signedAt)}`) : ""}
        ${app.declineNote ? kv("Office note", esc(app.declineNote)) : ""}
      </div>
      <div class="btn-row mt12">
        ${doc ? tdDocButtons(doc) : ""}
        ${!app.agreement?.driverSignedAt && !["Declined"].includes(app.status) && (admin || tdProfileEmail(s2) === String(app.email || "").toLowerCase()) ? `<button class="btn sm primary" type="button" data-action="td-driver-agreement-open" data-id="${esc(app.id)}">${icon("check")}Sign driver agreement</button>` : ""}
        ${admin && !active && app.agreement?.driverSignedAt && app.status !== "Declined" ? `<button class="btn sm primary" type="button" data-action="td-driver-approve-open" data-id="${esc(app.id)}">${icon("shield")}Approve & sign for Tiger Striped</button>` : ""}
        ${admin && !active && app.status !== "Declined" ? `<button class="btn sm ghost" type="button" data-action="td-driver-decline-open" data-id="${esc(app.id)}">${icon("x")}Decline</button>` : ""}
        ${admin && active ? `<button class="btn sm ghost" type="button" data-action="td-driver-view" data-id="${esc(app.id)}">${icon("eye")}Open driver desk</button>` : ""}
      </div>
    </div>`;
  };
  var tdDriverDesk = (driver, s2) => {
    const tl = tdState();
    const pendingKmJobs = tl.requests.filter((r) => r && !r.driverId && tdReqStatus(r) === "Open" && tdKmPending(r)).slice().reverse();
    const openJobs = tl.requests.filter((r) => r && !r.driverId && tdReqStatus(r) === "Open" && !tdKmPending(r));
    const mine = tl.requests.filter((r) => r && r.driverId === driver.id).slice().reverse();
    const payable = mine.filter((r) => r.status === "Completed" && r.payoutStatus !== "Paid").reduce((n4, r) => n4 + Number(r.rate?.driverPay || 0), 0);
    const paid = mine.filter((r) => r.payoutStatus === "Paid").reduce((n4, r) => n4 + Number(r.rate?.driverPay || 0), 0);
    const kmCard = (req) => {
      const q = req.rate || tdQuote(req.city, req.distanceKm);
      const requested = Number(req.kmRequested ?? req.distanceKm ?? 0);
      const customer = tdCustomerLabel(req);
      return `<div class="card td-km-card" data-request-id="${esc(req.id)}" data-km-status="pending" data-customer="${esc(customer)}">
        <div class="card-head"><h3>${icon("truck")}${esc(req.id)} · ${esc(customer)}</h3><div class="right flex gap6">${badge("km to confirm", "warn")}${badge(q.cityName, "muted")}</div></div>
        <div class="small"><b>${esc(req.pickupAddress)}</b> → <b>${esc(req.dropoffAddress)}</b></div>
        <div class="tiny dim mt4">Typed ${requested.toFixed(1)} km · pickup ${esc(req.when || "now")} · ${esc(req.tools || "Tools")}</div>
        <div class="btn-row mt10">
          <button class="btn sm primary" type="button" data-action="td-km-accept" data-id="${esc(req.id)}" data-km-source="driver-desk" data-customer="${esc(customer)}">${icon("check")}Confirm ${requested.toFixed(1)} km</button>
        </div>
        <div class="receipt mt10">
          ${kv("Customer", `<b>${esc(customer)}</b>`)}
          ${kv("Distance typed by customer", `${requested.toFixed(1)} km`)}
          ${kv("City rate", `${money(q.ratePerKm)}/km · ${esc(q.capType)}`)}
          ${kv("Per-km charge", `${money(q.distanceCharge)} (${money(q.ratePerKm)}/km)`)}
          ${kv("Pickup labour", money(q.pickupFee))}
          ${kv("Drop-off labour", money(q.dropoffFee))}
          ${kv("Your payout", `<b>${money(q.driverPay)}</b>`)}
          ${kv("Tiger Striped fee", money(q.tigerFee))}
          ${kv("Customer total", money(q.customerTotal))}
        </div>
        <div class="note mt10 td-km-note" data-km-status="pending" data-km-requested="${esc(String(requested))}" data-km-current="${esc(String(q.distanceKm))}" data-km-customer="${esc(customer)}">${icon("clock")} <b>${esc(customer)}</b> typed ${requested.toFixed(1)} km. Confirm the km so this job opens for drivers. If the km is wrong, ask Tiger Striped office to change it.</div>
      </div>`;
    };
    const jobCard = (req) => {
      const q = req.rate || tdQuote(req.city, req.distanceKm);
      const canPickup = !req.pickup?.driverSignedAt;
      const canDrop = req.pickup?.driverSignedAt && req.pickup?.buyerSignedAt && !req.dropoff?.driverSignedAt;
      const st = tdReqStatus(req);
      const cachedRoute = req.route || (typeof tdRouteOfflineGet === "function" ? tdRouteOfflineGet(req.id) : null);
      const activeAssigned = req.driverId === driver.id && Boolean(cachedRoute && Array.isArray(cachedRoute.geometry) && cachedRoute.geometry.length >= 2) && (typeof tdTrackRunActive !== "function" || tdTrackRunActive(req));
      const routeMeta = activeAssigned && typeof tdRouteOfflineInfo === "function" ? tdRouteOfflineInfo(req.id) : null;
      return `<div class="card td-job-card" data-request-id="${esc(req.id)}" data-job-status="${esc(st)}" data-customer="${esc(tdCustomerLabel(req))}">
        <div class="card-head"><h3>${icon("truck")}${esc(req.id)} · ${esc(req.tools || "Tools")}</h3><div class="right flex gap6">${req.kmChanged ? badge("km changed", "tiger") : ""}${badge(st, tdStatusTone(st))}</div></div>
        <div class="small"><b>${esc(req.pickupAddress)}</b> → <b>${esc(req.dropoffAddress)}</b></div>
        <div class="tiny dim mt4">${esc(q.cityName)} · ${Number(q.distanceKm).toFixed(1)} km · pickup ${esc(req.when || "now")}</div>
        <div class="receipt mt10">
          ${kv("Customer", `<b>${esc(tdCustomerLabel(req))}</b>`)}
          ${req.route ? kv("Route preview", esc(tdRouteSummaryText(req.route))) : ""}
          ${q.flat ? `${kv("Delivery option", "Tool Delivery Driver · same city only")}${kv("Flat rate", `${money(q.baseFare || 100)} + GST ${money(q.gst || 5)} (5%)`)}${kv("Your payout", `<b>${money(q.driverPay || 80)}</b>`)}${kv("Tiger Striped keeps", money(q.tigerFee || 20))}${kv("Customer total", money(q.customerTotal || 105))}` : `${kv("Distance", `${Number(q.distanceKm).toFixed(1)} km`)}${kv("Per-km charge", `${money(q.distanceCharge)} (${money(q.ratePerKm)}/km)`)}${kv("Pickup labour", money(q.pickupFee))}${kv("Drop-off labour", money(q.dropoffFee))}${kv("Your payout", `<b>${money(q.driverPay)}</b>`)}${kv("Tiger Striped fee", money(q.tigerFee))}${kv("Customer total", money(q.customerTotal))}`}
        </div>
        ${activeAssigned ? `<div class="td-route-saved td-driver-route" data-td-driver-route="${esc(req.id)}">
          <div class="td-route-preview-head"><div><b>${icon("route")}Active route</b><span class="tiny dim">${esc(tdRouteKmText(cachedRoute.distanceKm))} · ${esc(tdRouteDurationText(cachedRoute.durationSeconds))} drive · saved for no service</span></div><span class="pill ${typeof tdRouteOfflineTone === "function" ? tdRouteOfflineTone(routeMeta) : "muted"}" data-td-route-offline-status="${esc(req.id)}">${esc(typeof tdRouteOfflineLabel === "function" ? tdRouteOfflineLabel(routeMeta) : "Saving map...")}</span></div>
          ${typeof tdRouteMapHtml === "function" ? tdRouteMapHtml(cachedRoute) : ""}
          <div class="btn-row mt8">
            <button class="btn sm primary" type="button" data-action="td-route-open" data-id="${esc(req.id)}">${icon("route")}Open active route</button>
            <button class="btn sm ghost" type="button" data-action="td-route-offline-save" data-id="${esc(req.id)}">${icon("wifi-off")}Save map for offline</button>
          </div>
        </div>` : ""}
        <div class="note mt10">${icon("alert")} <b>Tools only.</b> Do not carry any person, passenger, child or animal.</div>
        ${tdKmDriverNote(req) ? `<div class="note mt10 td-km-note" data-km-status="${esc(tdKmStatus(req))}" data-km-requested="${esc(String(req.kmRequested ?? req.distanceKm ?? ""))}" data-km-current="${esc(String(q.distanceKm))}" data-km-customer="${esc(tdCustomerLabel(req))}">${icon(req.kmChanged ? "alert" : "check")} ${esc(tdKmDriverNote(req))}</div>` : ""}
        ${tdTrackDriverHtml(req, driver)}
        ${typeof tdCheckinDriverHtml === "function" ? tdCheckinDriverHtml(req, driver) : ""}
        <div class="btn-row mt12">
          ${canPickup && !driverBusy(driver, tl) ? `<button class="btn sm primary" type="button" data-action="td-driver-pickup-open" data-id="${esc(req.id)}">${icon("check")}Accept & sign pickup</button>` : ""}
          ${canPickup && driverBusy(driver, tl) ? `<span class="tiny dim">Finish your active job before accepting another.</span>` : ""}
          ${canDrop ? `<button class="btn sm primary" type="button" data-action="td-driver-dropoff-open" data-id="${esc(req.id)}">${icon("check")}Sign drop-off complete</button>` : ""}
          ${!canPickup && !canDrop && st !== "Completed" ? `<span class="tiny dim">${req.pickup?.driverSignedAt && !req.pickup?.buyerSignedAt ? "Waiting for the partner/buyer pickup release before drop-off." : req.dropoff?.driverSignedAt && !req.dropoff?.buyerSignedAt ? "Waiting for the partner/buyer drop-off acceptance." : "Complete."}</span>` : ""}
        </div>
      </div>`;
    };
    const activeRoutes = mine.filter((r) => r && r.driverId === driver.id && r.route && Array.isArray(r.route.geometry) && r.route.geometry.length >= 2 && (typeof tdTrackRunActive !== "function" || tdTrackRunActive(r)));
    if (activeRoutes.length && typeof tdRoutePrepareOffline === "function") {
      setTimeout(() => { activeRoutes.forEach((r) => tdRoutePrepareOffline(r.id, r.route)); }, 180);
    }
    return `<div class="td-driver-desk" id="td-driver-desk" data-driver-id="${esc(driver.id)}" data-pending-km="${pendingKmJobs.length}">
      <div class="grid g3 mb14">
        ${stat({ k: "Open jobs", v: String(openJobs.length), s: pendingKmJobs.length ? `${pendingKmJobs.length} km to confirm` : "Tools only", tone: openJobs.length ? "accent" : "" })}
        ${stat({ k: "Completed jobs", v: String(mine.filter((r) => r.status === "Completed").length), s: "Both sides signed" })}
        ${stat({ k: "Payable", v: money(payable), s: `Paid to date ${money(paid)}` })}
      </div>
      <div class="card-head"><h3>${icon("clock")}Km to confirm</h3><div class="right">${badge(`${pendingKmJobs.length} waiting`, pendingKmJobs.length ? "warn" : "ok")}</div></div>
      ${pendingKmJobs.length ? `<div class="col gap12 mb18">${pendingKmJobs.map(kmCard).join("")}</div>` : `<div class="empty mb18"><b>No km to confirm</b>New requests show here with the customer and typed km until the km is confirmed.</div>`}
      <div class="card-head"><h3>${icon("truck")}Open tool jobs</h3><div class="right">${badge(`${openJobs.length} waiting`, openJobs.length ? "tiger" : "ok")}</div></div>
      ${openJobs.length ? `<div class="col gap12 mb18">${openJobs.map(jobCard).join("")}</div>` : `<div class="empty mb18"><b>No open jobs right now</b>New tool delivery requests appear here for approved drivers.</div>`}
      <div class="card-head"><h3>${icon("file")}Your jobs</h3><div class="right">${badge(`${mine.length} assigned`, "muted")}</div></div>
      ${mine.length ? `<div class="col gap12">${mine.map(jobCard).join("")}</div>` : `<div class="empty"><b>No jobs assigned yet</b>Accept an open job and sign the pickup to start.</div>`}
    </div>`;
  };
  var driverBusy = (driver, tl) => (tl.requests || []).some((r) => r && r.driverId === driver.id && tdReqStatus(r) !== "Completed" && tdReqStatus(r) !== "Cancelled");
  var tdDriverApplyCardHtml = (myEmail) => `<div class="card" id="td-apply-card">
              <div class="card-head"><h3>${icon("user")}Become a Tool Delivery Driver</h3><div class="right">${badge("Hiring open", "tiger")}</div></div>
              <div class="small muted mb12">Complete the screening below. You must sign the independent contractor agreement, then Tiger Striped reviews the checks and counter-signs. Drivers use their own commercial vehicle and must be able to lift 75 to 100 pounds. Tools only - no people.</div>
              <form data-action="td-driver-application-save" id="td-driver-form">
                <div class="form-grid">
                  ${field({ label: "Full legal name", id: "td-driver-name", value: currentPersona()?.name || "", placeholder: "First and last name" })}
                  ${field({ label: "Business name (if any)", id: "td-driver-company", required: false, placeholder: "e.g. Bow Valley Tool Runs" })}
                  ${field({ label: "Email", id: "td-driver-email", type: "email", value: myEmail, placeholder: "you@example.com" })}
                  ${field({ label: "Phone", id: "td-driver-phone", type: "tel", placeholder: "403-555-0100" })}
                  ${field({ label: "City you drive in", id: "td-driver-city", type: "select", options: tdCityOptions("calgary") })}
                  ${field({ label: "Alberta driver's licence class", id: "td-driver-class", type: "select", options: ["Class 5", "Class 4", "Class 3", "Class 2", "Class 1"].map((x) => ({ value: x.replace("Class ", ""), label: x })) })}
                  ${field({ label: "Driver's licence number", id: "td-driver-licence", placeholder: "Licence number" })}
                  ${field({ label: "Licence expiry", id: "td-driver-licence-exp", type: "date" })}
                  ${field({ label: "Vehicle (year, make, model)", id: "td-driver-vehicle", placeholder: "e.g. 2020 Ford F-150" })}
                  ${field({ label: "Plate number", id: "td-driver-plate", placeholder: "Commercial plate" })}
                  ${field({ label: "Commercial plate class", id: "td-driver-plate-class", type: "select", options: [{ value: "Class 1", label: "Class 1 - goods for compensation" }, { value: "Class 2", label: "Class 2 - within 10 km only" }, { value: "Class 3", label: "Class 3 - own goods only" }, { value: "Personal", label: "Personal plate" }] })}
                  ${field({ label: "City business / courier licence number", id: "td-driver-city-licence", required: false, hint: "Edmonton, Red Deer and Lethbridge require a licence. Calgary couriers do not need a city licence; type Not required if in Calgary.", placeholder: "Licence or confirmation no." })}
                  ${field({ label: "Commercial auto insurer", id: "td-driver-insurer", placeholder: "Insurer name" })}
                  ${field({ label: "Auto liability amount (CAD)", id: "td-driver-liability", type: "number", min: 0, step: 1000, placeholder: "1000000" })}
                  ${field({ label: "Auto insurance expiry", id: "td-driver-auto-exp", type: "date" })}
                  ${field({ label: "Cargo insurance policy number", id: "td-driver-cargo-policy", placeholder: "Policy number" })}
                  ${field({ label: "Cargo insurance amount (CAD)", id: "td-driver-cargo-amount", type: "number", min: 0, step: 1000, placeholder: "15000" })}
                  ${field({ label: "Cargo insurance expiry", id: "td-driver-cargo-exp", type: "date" })}
                  ${field({ label: "WCB-Alberta account / clearance no.", id: "td-driver-wcb", placeholder: "Account or clearance number" })}
                  ${field({ label: "WCB clearance date", id: "td-driver-wcb-date", type: "date" })}
                  ${field({ label: "Criminal record check date", id: "td-driver-crc-date", type: "date" })}
                  ${field({ label: "Criminal record check result", id: "td-driver-crc-result", type: "select", options: ["Clear", "Record disclosed"] })}
                  ${field({ label: "Criminal record check reference", id: "td-driver-crc-ref", placeholder: "RCMP / police reference" })}
                  ${field({ label: "Criminal record check file (optional)", id: "td-driver-crc-file", type: "file", required: false, attrs: 'accept="application/pdf,image/*"' })}
                  ${field({ label: "Driver's abstract date", id: "td-driver-abstract-date", type: "date" })}
                  ${field({ label: "Demerit points on abstract", id: "td-driver-abstract-demerits", type: "number", min: 0, max: 15, step: 1, placeholder: "0" })}
                  ${field({ label: "Suspensions on abstract", id: "td-driver-abstract-suspensions", type: "select", options: ["No", "Yes"] })}
                  ${field({ label: "Driving convictions", id: "td-driver-abstract-convictions", type: "select", options: ["None", "Impaired or careless", "Other"] })}
                  ${field({ label: "Driver's abstract reference", id: "td-driver-abstract-ref", placeholder: "Abstract confirmation no." })}
                  ${field({ label: "Driver's abstract file (optional)", id: "td-driver-abstract-file", type: "file", required: false, attrs: 'accept="application/pdf,image/*"' })}
                </div>
                <div class="field"><span>Consent and declarations</span>
                  <label class="checkline mt6"><input type="checkbox" id="td-driver-consent"> I consent to Tiger Striped collecting and using a Criminal Record Check and my driver's abstract for screening, under PIPA and the Access to Motor Vehicle Information Regulation. I authorise the Company to obtain my abstract.</label>
                  <label class="checkline mt6"><input type="checkbox" id="td-driver-own-vehicle"> I will use my own commercial vehicle and I understand I am an independent subcontractor, not an employee.</label>
                  <label class="checkline mt6"><input type="checkbox" id="td-driver-no-humans"> I will carry tools only. No person, passenger, child or animal will ever be in my vehicle on a Tiger Striped job.</label>
                  <label class="checkline mt6"><input type="checkbox" id="td-driver-lift"> I can safely lift and carry 75 to 100 pounds (34 to 45 kg) by myself on every job. I will ask for help or refuse any load that is too heavy.</label>
                  <label class="checkline mt6"><input type="checkbox" id="td-driver-truth"> The licence, insurance, WCB, criminal record and driving record information I gave is true and complete.</label>
                </div>
                <button class="btn primary mt10" type="submit">${icon("send")}Submit driver application</button>
              </form>
              <div class="note mt12">${icon("shield")} <b>Why these checks?</b> Alberta taxi/vehicle-for-hire rules are passenger-focused and do not set a provincial criminal record or abstract rule for tools-only couriers. City passenger rules do set criminal record and abstract standards. Tiger Striped applies those standards to every tool delivery driver as a condition of the contract, plus the Provincial cargo insurance rule ($15,000) and compulsory WCB courier coverage.</div>
            </div>`;
  function driverApplyPage() {
    const s2 = get();
    const myEmail = tdProfileEmail(s2);
    const myApp = tdProfileApplication(s2);
    const activeDriver = tdActiveDriverForView(s2);
    const allApps = tdState().applications.slice().reverse();
    const guest = Boolean(s2.auth?.signedOut || !s2.auth?.onboarded);
    const office = tdOfficeOk(s2) && !guest;
    const steps = [
      ["Apply online", "Fill in the application form below. Give your licence, vehicle, commercial insurance, WCB-Alberta coverage and record check details."],
      ["Screening checks", "Each driver is screened on lifting, licence, driver's abstract, criminal record check, Class 1 commercial plate, insurance, cargo insurance, WCB-Alberta, city licence and the tools-only rule."],
      ["Sign the agreement", "E-sign the Tool Delivery Driver Independent Contractor Agreement in your application card."],
      ["Office review", "Tiger Striped reviews every check and counter-signs the agreement. All checks must pass before approval."],
      ["Start driving", "When approved, open your driver desk on the Tool Delivery portal to accept tools-only jobs and sign pickup and drop-off."]
    ];
    const checks = [
      ["Lift 75 to 100 lb safely", "You must be able to lift and carry 75 to 100 pounds (34 to 45 kg) by yourself on every job. Ask for help or refuse any load that is too heavy."],
      ["Own commercial vehicle", "Your own vehicle with a Class 1 commercial plate and valid registration."],
      ["Valid Alberta driver's licence", "Class 1-5, current, plus a driver's abstract dated within 30 days: 3 or fewer demerit points, no suspensions, no impaired or careless convictions."],
      ["Clear criminal record check", "Result Clear, dated within 90 days, with written consent."],
      ["Commercial insurance", "Auto liability $1,000,000+ and cargo insurance $15,000+, both current."],
      ["WCB-Alberta coverage", "WCB-Alberta clearance, account or personal coverage dated within 90 days."],
      ["City licence where required", "Edmonton, Red Deer and Lethbridge need a business or courier licence. Calgary couriers do not."],
      ["Tools only - no people", "Never carry a person, passenger, child or animal. Tools and equipment only."],
      ["Driver agreement e-signed", "Sign the independent contractor agreement. Tiger Striped counter-signs after screening."]
    ];
    return {
      title: "Become a Tiger Striped driver",
      eyebrow: "Tool Delivery Driver application",
      html: `
      <div class="page-head">
        <div><h1>Become a Tiger Striped driver</h1><div class="lede">Deliver tools and equipment to job sites across Alberta in your own commercial vehicle. Drivers are independent subcontractors. Every applicant goes through the same hiring process: screening documents, agreement e-signature, office review and approval. You must be able to lift 75 to 100 pounds (34 to 45 kg) safely. Tools only - no people or animals.</div></div>
        <div class="actions"><span class="pill tiger">${icon("shield")}Screened drivers</span>${office ? `<a class="btn primary" href="#/tool-delivery">${icon("inbox")}Review driver applications</a>` : ""}<a class="btn ghost" href="#/tool-delivery">${icon("truck")}Tool Delivery portal</a></div>
      </div>
      <div class="note mt16"><b>Hiring process and guidelines.</b> Follow the five steps. Every screening check must pass and both signatures must be recorded before the driver desk opens. Applications are reviewed within five business days. No application fee.</div>
      <div class="grid g-2-1 mt16">
        <div class="col gap16">
          ${myApp ? `<div class="card" id="td-my-application-card">
            <div class="card-head"><h3>${icon("user")}Your driver application &amp; contracts</h3><div class="right">${badge(myApp.status, tdDriverTone(myApp.status))}</div></div>
            ${tdDriverApplicationCard(myApp, s2)}
            ${myApp.status === "Active" ? `<div class="note mt12">${icon("check")} Your driver account is active. Use the Driver desk on the Tool Delivery portal to accept a job and sign pickup.</div>` : myApp.status === "Declined" ? `<div class="note mt10">${icon("alert")} Your application was declined.${myApp.declineNote ? ` Office note: ${esc(myApp.declineNote)}` : ""}</div>` : `<div class="note mt12">${icon("clock")} Next: ${!myApp.agreement?.driverSignedAt ? "sign the driver agreement." : "Tiger Striped reviews the screening checks and signs for the office."}</div>`}
            <div class="tiny dim mt10">Application reference ${esc(myApp.id)} · submitted ${myApp.at ? fmtDate(myApp.at) : "today"}.</div>
          </div>` : tdDriverApplyCardHtml(myEmail)}
          ${activeDriver ? `<div class="note">${icon("truck")} <b>You are an active driver.</b> <a href="#/tool-delivery">Open the Tool Delivery portal</a> to see your driver desk and jobs.</div>` : ""}
          ${office ? allApps.filter((a) => !myApp || a.id !== myApp.id).map((a) => tdDriverApplicationCard(a, s2)).join("") : ""}
        </div>
        <div class="col gap16">
          <div class="card">
            <div class="card-head"><h3>${icon("file")}Hiring process</h3><div class="right">${badge("5 steps", "tiger")}</div></div>
            <div class="col gap10">
              ${steps.map(([t, d], i) => `<div class="flex gap10"><span class="avatar tiger" style="width:28px;height:28px;font-size:13.5px">${i + 1}</span><div><div style="font-weight:600;font-size:15.8px">${esc(t)}</div><div class="tiny muted">${esc(d)}</div></div></div>`).join("")}
            </div>
            <div class="note mt14">${icon("shield")} Applications missing any requirement stay in review until the evidence is supplied.</div>
          </div>
          <div class="card">
            <div class="card-head"><h3>${icon("check")}Guidelines &amp; screening requirements</h3><div class="right">${badge("Required", "warn")}</div></div>
            <div class="col gap10">
              ${checks.map(([t, d]) => `<div><div style="font-weight:650;font-size:15.8px">${esc(t)}</div><div class="tiny muted">${esc(d)}</div></div>`).join("")}
            </div>
            <div class="note mt14">${icon("truck")} Drivers use their own commercial vehicle. Tools only - no people or animals. The per-km ceiling, $35 pickup labour, $35 drop-off labour and Tiger Striped fee are shown on the Tool Delivery portal.</div>
          </div>
        </div>
      </div>`
    };
  }
  function toolDeliveryPage() {
    const s2 = get();
    const tl = tdState();
    if (typeof tdTrackAutoResume === "function") setTimeout(() => tdTrackAutoResume(get()), 0);
    const office = tdOfficeOk(s2);
    const admin = tdIsAdmin(s2);
    const myApp = tdProfileApplication(s2);
    const activeDriver = tdActiveDriverForView(s2);
    const myEmail = tdProfileEmail(s2);
    const myRequests = tdRequestsFor(s2);
    const viewingDriver = admin && activeDriver && tl.driverViewId === activeDriver.id;
    const allReqs = tl.requests.slice();
    const earnedFees = allReqs.reduce((n4, r) => n4 + Number(r.rate?.tigerFee || 0), 0);
    const driverPayable = allReqs.reduce((n4, r) => n4 + Number(r.rate?.driverPay || 0), 0);
    const customerTotal = allReqs.reduce((n4, r) => n4 + Number(r.rate?.customerTotal || 0), 0);
    const pendingDrivers = tl.applications.filter((a) => a && a.status !== "Active" && a.status !== "Declined");
    const activeDrivers = tl.applications.filter((a) => a && a.status === "Active");
    const openReqs = allReqs.filter((r) => r && !r.driverId && tdReqStatus(r) === "Open").length;
    const pendingKmReqs = allReqs.filter((r) => r && !r.driverId && tdReqStatus(r) === "Open" && tdKmPending(r)).length;
    const appsForMe = admin || office ? tl.applications.slice().reverse() : (myApp ? [myApp] : []);
    const myDriverCard = myApp ? tdDriverApplicationCard(myApp, s2) : "";
    const portalLabel = s2.role === "customer" ? "Customer portal" : s2.role === "admin" ? "Admin portal" : s2.role === "sales" ? "Sales portal" : s2.role === "worker" ? "Worker portal" : "Partner portal";
    const isPremium = tdPremium(s2);
    return {
      title: "Tool Delivery Driver",
      eyebrow: "Tiger Striped · Tool delivery",
      html: `<div class="td-portal" id="tool-delivery-portal" data-role="${esc(s2.role)}" data-open-requests="${openReqs}" data-pending-km="${pendingKmReqs}" data-active-drivers="${activeDrivers.length}">
        <div class="td-rig-banner">
          <img src="./photos/tool-delivery-tiger-semi.jpg" alt="A tiger sitting in the driver's seat of a big Tiger Striped semi truck on an Alberta highway" width="1200" height="648" decoding="async" loading="lazy">
          <div class="td-rig-overlay">
            <div class="td-rig-kicker"><span class="td-rig-dot"></span>RIG 01 · ALBERTA · TOOLS ONLY</div>
            <h1>Tool Delivery Driver</h1>
            <p>Deliver tools to the job. No people. No passengers. Tools and equipment only.</p>
            <div class="td-rig-tags"><span>Calgary</span><span>Edmonton</span><span>Red Deer</span><span>Lethbridge</span></div>
          </div>
        </div>
        <div class="td-portal-top">
          <div>
            <div class="flex gap8 wrap mb6">${badge(portalLabel, "tiger")}${badge("Tools only - no humans", "warn")}${badge("Independent contractor drivers", "viking")}</div>
            <div class="td-tagline">CAB RATES · CRIMINAL RECORD CHECK · DRIVER'S ABSTRACT · E-SIGNED CONTRACTS</div>
            <div class="small muted">A partner, admin or customer can request a tools-only delivery once from their own portal. Approved delivery drivers sign pickup and drop-off. Tiger Striped takes 25% of the per-km charge and 15% of the $70 driver pickup/drop-off labour fees.</div>
          </div>
          <div class="actions">
            ${tdRequestButton(portalLabel)}
            ${activeDriver ? `<a class="btn td-btn-dark" href="#/tool-delivery" data-action="td-scroll-desk">${icon("truck")}Driver desk</a>` : `<a class="btn td-btn-dark" href="#/driver-apply">${icon("user")}Become a driver</a>`}
          </div>
        </div>
        <div class="note mb18 td-payout-note" data-td-driver-payout="1">${icon("wallet")} <b>Driver payout explained.</b>
          <ul class="td-payout-list">
            <li><b>Per-km job:</b> driver payout = distance charge (km × city rate) + $35 pickup labour + $35 drop-off labour. Example: 10 km at $1.91/km = $19.10 + $70 = <b>$89.10</b>.</li>
            <li><b>Flat same-city job</b> (from Tiger Market, TIGERS PAW-N or Material Buy Back): flat $100 + GST $5 = $105. The driver gets $80. Tiger Striped keeps $20.</li>
            <li><b>When paid:</b> after all four signatures on file (driver pickup, partner or buyer pickup release, driver drop-off and partner or buyer drop-off) and no damage or shortage note. A damage or shortage note holds the payout for office review.</li>
            <li><b>Release:</b> when the tools move to a new job site, the payout is released on job completion. Otherwise the office marks the driver paid. Tiger Premium lowers the Tiger Striped fee only. The driver payout stays the same.</li>
          </ul>
        </div>
        <div class="note mb18" id="${isPremium ? "td-premium-active" : "td-premium-upsell"}">${icon("star")} <b>${isPremium ? "Tiger Premium delivery discount on." : "Tiger Premium members save on Tool Delivery."}</b> ${isPremium ? "Your Tiger Premium 15% discount is applied to the Tiger Striped fee on every request you make. The driver payout stays the same." : "Premium members save 15% on the Tiger Striped fee on every tool delivery request. The driver payout stays the same."} <a href="#/premium">${isPremium ? "Manage Tiger Premium" : "See Tiger Premium"}</a></div>
        <div class="grid g4 mb18">
          ${stat({ k: "Open job requests", v: String(openReqs), s: "Tools waiting for a driver", tone: openReqs ? "accent" : "" })}
          ${stat({ k: "Active drivers", v: String(activeDrivers.length), s: `${pendingDrivers.length} in screening` })}
          ${stat({ k: "Tiger Striped fees", v: money(earnedFees), s: `25% distance + 15% labour · ${allReqs.length} request${allReqs.length === 1 ? "" : "s"}` })}
          ${stat({ k: "Driver payouts", v: money(driverPayable), s: `Customer totals ${money(customerTotal)}` })}
        </div>
        ${office ? `<div class="mb18">${tdTrackOfficeCardHtml()}</div>` : ""}
        ${activeDriver ? `<div class="td-desk-wrap mb18">${viewingDriver ? `<div class="note mb10">${icon("eye")} Viewing the driver desk as ${esc(activeDriver.name)}. <button class="btn xs ghost" type="button" data-action="td-driver-exit">Back to office view</button></div>` : ""}${tdDriverDesk(activeDriver, s2)}</div>` : ""}

        <div class="grid g-2-1 td-main-grid">
          <div class="col gap16">
            <div class="card">
              <div class="card-head"><h3>${icon("truck")}Your tool delivery requests</h3><div class="right">${badge(`${myRequests.length} on file`, "muted")}</div></div>
              ${myRequests.length ? `<div class="col gap12">${myRequests.map((r) => tdRequestCard(r, s2)).join("")}</div>` : `<div class="empty"><b>No tool delivery requests yet</b>Use the Request tool delivery button at the top of this portal or in your own portal. Only tools, never people.</div>`}
            </div>
            ${office ? `<div class="card">
              <div class="card-head"><h3>${icon("users")}Hiring & screening · Tool Delivery Drivers</h3><div class="right">${badge(`${appsForMe.length} application${appsForMe.length === 1 ? "" : "s"}`, "viking")}</div></div>
              <div class="small muted mb12">Every driver is an independent subcontractor with their own vehicle. Before activation the office checks the criminal record check, driver's abstract, licence, Class 1 commercial plate, insurance, cargo insurance, WCB-Alberta and city licence. All screening checks must pass and both parties must e-sign before the driver sees jobs.</div>
              ${appsForMe.length ? `<div class="col gap12">${appsForMe.map((a) => tdDriverApplicationCard(a, s2)).join("")}</div>` : `<div class="empty"><b>No driver applications yet</b>Applicants use the screening form on this portal.</div>`}
            </div>` : ""}
            ${office ? `<div class="card">
              <div class="card-head"><h3>${icon("file")}Contracts & e-signatures on file</h3><div class="right">${badge(`${tl.documents.length} document${tl.documents.length === 1 ? "" : "s"}`, "muted")}</div></div>
              ${tl.documents.length ? `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Document</th><th>Party</th><th>Status</th><th>Signed / dated</th><th></th></tr></thead><tbody>${tl.documents.slice(0, 60).map((d) => `<tr><td><b>${esc(d.name)}</b><div class="tiny dim">${esc(d.fileName || "")} · ${esc(d.size || "")}</div></td><td class="small">${esc(d.by || "—")}</td><td>${badge(d.status || "On file", d.status && /Signed|recorded/.test(d.status) ? "ok" : "warn")}</td><td class="small">${esc(fmtDate(d.at))}</td><td class="right"><div class="btn-row" style="justify-content:flex-end">${tdDocButtons(d)}</div></td></tr>`).join("")}</tbody></table></div>` : `<div class="empty"><b>No contracts yet</b>Driver agreements, buyer acceptance terms and job pickup/drop-off contracts appear here as they are signed.</div>`}
            </div>` : ""}
          </div>
          <div class="col gap16">
            <div class="card td-rate-card">
              <div class="card-head"><h3>${icon("card")}Maximum per-km rates · Alberta</h3><div class="right">${badge("Legal ceiling", "tiger")}</div></div>
              <div class="small muted mb10">Per-km ceiling + $35 pickup labour + $35 drop-off labour + Tiger Striped fee. Every request uses the city ceiling.</div>
              <div class="td-rate-list">
                ${TD_CITY_KEYS.map((k) => { const c = TD_CITIES[k]; return `<div class="td-rate-row" data-city="${esc(k)}"><div><b>${esc(c.name)}</b><div class="tiny dim">${esc(c.capType)}</div></div><div class="td-rate-num">${money(c.ratePerKm)}<span>/km</span></div></div>`; }).join("")}
              </div>
              <div class="note mt12">${icon("shield")} <b>Formula.</b> Distance charge = km x rate. Driver payout = distance + $70 labour. Tiger Striped fee = 25% of distance + 15% of the $70 labour ($10.50). Customer total = driver payout + Tiger Striped fee.</div>
              <details class="mt10"><summary class="small" style="cursor:pointer">City laws, licences and sources</summary><div class="mt10">${tdLawTableHtml()}</div></details>
            </div>
            ${!myApp && !activeDriver ? tdDriverApplyCardHtml(myEmail) : ""}
            ${myApp || activeDriver ? `<div class="card" id="td-my-application-card">
              <div class="card-head"><h3>${icon("user")}Your driver application & contracts</h3><div class="right">${badge(myApp.status, tdDriverTone(myApp.status))}</div></div>
              ${myDriverCard}
              ${myApp.status === "Active" ? `<div class="note mt12">${icon("check")} Your driver account is active. Use the Driver desk above to accept a job and sign pickup.</div>` : myApp.status === "Declined" ? `<div class="note mt10">${icon("alert")} Your application was declined.${myApp.declineNote ? ` Office note: ${esc(myApp.declineNote)}` : ""}</div>` : `<div class="note mt12">${icon("clock")} Next: ${!myApp.agreement?.driverSignedAt ? "sign the driver agreement below." : "Tiger Striped reviews the screening checks and signs for the office."}</div>`}
              <div class="tiny dim mt10">Application reference ${esc(myApp.id)} · submitted ${myApp.at ? fmtDate(myApp.at) : "today"}.</div>
            </div>` : ""}
          </div>
        </div>
      </div>`,
    };
  }
  var handlersToolDelivery = {
    "td-request-open": (portal) => {
      const s2 = get();
      if (s2.role === "worker") return toast("Office, partner or customer only", "Ask your partner or the office to request a tool delivery.", "warn");
      const p = tdParty(s2, portal || "");
      const prefill = s2.role === "customer" ? p.address : "";
      const whenDefault = `${todayISO()}T10:00`;
      const contractPreview = tdRequestContractText({ portal: p.portal, name: p.name, party: p.company || "", email: p.email, phone: p.phone || "", city: "calgary", km: 10, pickup: prefill, dropoff: "", when: whenDefault, count: 1, tools: "", notes: "" });
      openModal({
        title: "Request a tool delivery",
        subtitle: "Tools only · no people or animals · driver pickup and drop-off signatures required",
        action: "td-request-save",
        submitLabel: "Sign & send tool delivery request",
        wide: true,
        body: `<input type="hidden" id="td-req-portal" value="${esc(p.portal)}">
          <div class="terms-box td-modal-summary">
            <p><b>How the charge works.</b> Distance is km × the city's maximum per-km ceiling. Driver pickup labour is $35. Driver drop-off labour is $35. Tiger Striped fee is 25% of the distance charge plus 15% of the $70 labour fees ($10.50). The total is the driver payout plus the Tiger Striped fee.</p>
            <p><b>Distance check.</b> Type the km you measured. Tiger Striped office or an approved driver confirms the km you typed before a job is taken. Tiger Striped office can change the km. The charges use the confirmed km.</p>
            ${tdPremium(s2) ? `<p><b>Tiger Premium discount.</b> Your membership takes 15% off the Tiger Striped fee on this request. The driver payout stays the same.</p>` : `<p><b>Tiger Premium members</b> save 15% on the Tiger Striped fee on every tool delivery request. <a href="#/premium">See Tiger Premium</a></p>`}
            <p><b>Partner bookings.</b> If you book as a Tiger Striped partner, the full delivery total is taken off what Tiger Striped owes you on your next partner payout, with a receipt to you. If you use it twice, both charges are added up and deducted together. Tiger Striped pays the driver and posts the charge to Tool Delivery on its books.</p>
            <p><b>Driver payout.</b> A per-km job pays the driver the distance charge plus the $35 pickup and $35 drop-off labour. A flat same-city job pays the driver $80 from the $105 total. The driver is paid on completion with all four signatures and no damage or shortage note.</p>
            <p><b>New job move.</b> When the tools are moving to a new job site, the driver payout is released when the job is completed. If you record damage or a shortage at drop-off, the payout is held for the note.</p>
            <p><b>Strict rule:</b> tools and equipment only. Never book a ride for a person, passenger, child or animal.</p>
          </div>
          <div id="td-req-contract">${tdContractTextHtml(contractPreview, "Tool Delivery Acceptance Terms and Conditions")}</div>
          <div class="form-grid">
            ${field({ label: "Your full legal name", id: "td-req-name", value: p.name, placeholder: "Name of person signing" })}
            ${field({ label: "Company / customer / partner", id: "td-req-party", value: p.company || "", placeholder: "Business or customer name" })}
            ${field({ label: "Email", id: "td-req-email", type: "email", value: p.email, placeholder: "you@example.com" })}
            ${field({ label: "Phone", id: "td-req-phone", type: "tel", value: p.phone || "", placeholder: "403-555-0100" })}
            ${field({ label: "Service city", id: "td-req-city", type: "select", options: tdCityOptions("calgary") })}
            ${field({ label: "Distance you measured (km)", id: "td-req-distance", type: "number", min: 0.1, max: 500, step: 0.1, value: "10", placeholder: "10", hint: "Type the distance you measured for the trip. Tiger Striped checks it and can accept it or change it before a driver takes the job." })}
            ${field({ label: "Pickup address", id: "td-req-pickup", value: prefill, placeholder: "Street, city, postal code" })}
            ${field({ label: "Drop-off job address", id: "td-req-dropoff", placeholder: "Job site or shop address" })}
            ${field({ label: "Requested pickup time", id: "td-req-when", type: "datetime-local", value: whenDefault })}
            ${field({ label: "Number of tools / items", id: "td-req-count", type: "number", min: 1, max: 500, step: 1, value: "1" })}
          </div>
          <div id="td-route-preview" class="td-route-preview" data-td-route-status="idle"></div>
          ${field({ label: "What tools are being moved?", id: "td-req-tools", type: "textarea", rows: 3, placeholder: "e.g. 2 cordless drills, 1 miter saw, 1 toolbox, 3 levels" })}
          ${field({ label: "Access, parking or handling notes (optional)", id: "td-req-notes", type: "textarea", rows: 2, required: false, placeholder: "e.g. Ring the shop bell; tools are in the back bay; 2 people needed to lift the table saw." })}
          <div class="mt10" id="td-estimate">${tdEstimateHtml("calgary", 10)}</div>
          <div class="field"><span>Acceptance terms and conditions</span>
            <label class="checkline mt6"><input type="checkbox" id="td-req-newjob" checked> These tools are moving to a new job site — release the driver payout when the job is complete.</label>
            <label class="checkline mt6"><input type="checkbox" id="td-req-no-humans"> I confirm this is tools only. No person, passenger, child or animal will be carried.</label>
            <label class="checkline mt6"><input type="checkbox" id="td-req-agree"> I have read and accept the Tool Delivery Acceptance Terms and Conditions, including the per-km ceiling, $35 pickup labour, $35 drop-off labour and the Tiger Striped fee (25% distance + 15% labour).</label>
          </div>
          ${field({ label: "Signature - type your full legal name", id: "td-req-sign", value: p.name, placeholder: "e.g. Alex Morgan", attrs: 'class="sig-input" autocomplete="off"', hint: "Typing your name here is your electronic signature under the Electronic Transactions Act (Alberta)." })}
          <div class="tiny dim">Signing creates the buyer acceptance contract PDF. Both the delivery driver and the partner/buyer sign the pickup release and drop-off acceptance on the job.</div>`
      });
      tdRouteFormSchedule(0);
    },
    "td-request-save": async (id, el, ev) => {
      const s2 = get();
      const tl = tdState();
      const name = val("td-req-name");
      const party = val("td-req-party");
      const email = val("td-req-email").toLowerCase();
      const phone = val("td-req-phone");
      const city = tdCity(val("td-req-city")).key;
      const km = Number(val("td-req-distance"));
      const pickupAddress = val("td-req-pickup");
      const dropoffAddress = val("td-req-dropoff");
      const when = val("td-req-when");
      const count = Math.round(Number(val("td-req-count")) || 0);
      const tools = val("td-req-tools");
      const notes = val("td-req-notes");
      const moveToNewJob = checked("td-req-newjob");
      const sign = val("td-req-sign");
      if (name.length < 3) return toast("Enter your full name", "Type the legal name of the person signing for the delivery.", "warn");
      if (!party) return toast("Add the buyer or partner name", "Say who is booking the tool delivery.", "warn");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast("Add a valid email", "The confirmation and contract copy go to this email.", "warn");
      if (phone.length < 7) return toast("Add a phone number", "The driver may need to call at the pickup door.", "warn");
      if (!pickupAddress || !dropoffAddress) return toast("Add both addresses", "A pickup address and a drop-off job address are required.", "warn");
      if (!Number.isFinite(km) || km <= 0 || km > 500) return toast("Check the distance", "Enter a distance between 0.1 km and 500 km.", "warn");
      if (!tools) return toast("List the tools", "Describe the tools or equipment being moved.", "warn");
      if (count < 1) return toast("Add the item count", "Say how many tools or items are being moved.", "warn");
      if (!checked("td-req-no-humans")) return toast("Tools only", "Confirm that no person, passenger, child or animal is being carried.", "warn");
      if (!checked("td-req-agree")) return toast("Acceptance required", "Tick the box to accept the Tool Delivery Acceptance Terms and Conditions.", "warn");
      if (sign.length < 3) return toast("Type your signature", "Type your full legal name to sign the acceptance terms.", "warn");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast("Check the email", "Add a valid buyer email address.", "warn");
      const humanWord = /\b(passenger|passengers|person|persons|people|human|humans|child|children|kid|kids|dog|dogs|cat|cats|pet|pets|animal|animals|ride|rides)\b/i;
      if (humanWord.test(tools) || humanWord.test(notes)) return toast("Only tools can be delivered", "Do not book a person, passenger, child or animal. Remove those words and describe tools only.", "warn");
      const route = await tdRouteForFormSave({ pickup: pickupAddress, dropoff: dropoffAddress, city, when });
      const routeKm = route && Number(route.distanceKm) > 0 ? Number(route.distanceKm) : null;
      const pricedKm = routeKm || km;
      const q = tdQuote(city, pricedKm, tdPremium(s2));
      const now = new Date().toISOString();
      const reqId = tdId(s2, "TD", tl.requests);
      const req = {
        id: reqId, at: now, portal: val("td-req-portal") || "portal",
        requestedByRole: s2.role === "admin" ? "Administrator" : s2.role === "sales" ? "Sales associate" : s2.role === "contractor" ? "Partner" : "Customer",
        requestedByEmail: tdProfileEmail(s2) || email,
        requestedByName: name, party, contactEmail: email, email, phone, contractorId: String(tdParty(s2).contractorId || ""),
        city: q.cityKey, pickupAddress, dropoffAddress, distanceKm: q.distanceKm, kmRequested: q.distanceKm, kmTypedByRequester: km, kmSource: routeKm ? "route" : "typed", kmRoute: routeKm, kmStatus: "pending", kmChanged: false, kmApprovedBy: "", kmApprovedAt: "", when, tools, toolCount: count, notes, moveToNewJob,
        rate: q, driverId: null,
        buyerTerms: { signedName: sign, signedAt: now, accepted: true, version: TD_VERSION, role: s2.role },
        pickup: { buyerSignedAt: "", buyerSignedName: "", driverSignedAt: "", driverSignedName: "" },
        dropoff: { buyerSignedAt: "", buyerSignedName: "", driverSignedAt: "", driverSignedName: "", driverNote: "", buyerCondition: "", buyerNote: "" },
        route: route ? { ...route, savedAt: now } : null, routeStatus: route ? "saved" : "unavailable",
        status: "Open", payoutStatus: "Pending"
      };
      tl.requests.unshift(req);
      tdRefreshBuyerDoc(s2, req);
      tdRefreshJobDoc(s2, req);
      const customer = tdCustomerLabel(req);
      const kmSourceText = routeKm ? `route distance ${q.distanceKm.toFixed(1)} km${route.routingProvider ? ` (${route.routingProvider})` : ""} used for pricing` : `${q.distanceKm.toFixed(1)} km from the typed distance`;
      addAudit({ action: "Tool delivery requested", subject: req.id, outcome: `${customer} · ${q.cityName} · ${kmSourceText} (Tiger Striped to accept or change) · customer total ${money(q.customerTotal)}${Number(q.premiumDiscount) > 0 ? ` · Tiger Premium discount ${money(q.premiumDiscount)}` : ""} · tools only` });
      addAlert({ tone: "tiger", title: `Tool delivery requested · ${customer}`, body: `${req.id}: ${customer} needs ${tools} moved from ${pickupAddress} to ${dropoffAddress} in ${q.cityName}. ${kmSourceText[0].toUpperCase()}${kmSourceText.slice(1)}. Tools only. Customer total ${money(q.customerTotal)}.`, icon: "truck", link: "#/tool-delivery" });
      if (!save()) return toast("Browser storage is full", "Remove an old saved contract and try again.", "warn");
      closeModal();
      toast("Tool delivery requested", `${req.id} signed · tools only · ${q.cityName} · ${money(q.customerTotal)}`, "ok");
      if (location.hash !== "#/tool-delivery") location.hash = "#/tool-delivery";
    },
    "td-km-accept": (id) => {
      const s2 = get();
      const admin = tdIsAdmin(s2);
      const driver = tdActiveDriverForView(s2);
      if (!admin && !driver) return toast("Office or driver only", "Only Tiger Striped office or an approved driver can confirm the km.", "warn");
      const req = tdState().requests.find((r) => r && r.id === id);
      if (!req) return;
      if (req.driverId) return toast("Already assigned", "A driver has the job. The km can no longer change.", "warn");
      if (!tdKmPending(req)) return toast("km already confirmed", "Tiger Striped has already accepted or changed the km.", "info");
      const q = req.rate || tdQuote(req.city, req.distanceKm, false);
      const name = String(admin ? (s2.profile?.name || currentPersona()?.name || "Tiger Striped office") : driver.name).trim();
      const roleLabel = admin ? "Tiger Striped office" : "Driver";
      const customer = tdCustomerLabel(req);
      const now = new Date().toISOString();
      req.kmStatus = "accepted";
      req.kmChanged = Number(req.distanceKm) !== Number(req.kmRequested ?? req.distanceKm);
      req.kmApprovedBy = name;
      req.kmApprovedAt = now;
      req.kmAcceptedBy = name;
      req.kmAcceptedAt = now;
      req.kmConfirmedByRole = roleLabel;
      tdRefreshBuyerDoc(s2, req);
      tdRefreshJobDoc(s2, req);
      addAudit({ action: admin ? "Tool delivery distance accepted" : "Tool delivery distance confirmed by driver", subject: req.id, outcome: `${name} (${roleLabel}) · ${Number(q.distanceKm).toFixed(1)} km confirmed for ${customer} · customer total ${money(q.customerTotal)}` });
      addAlert({ tone: "ok", title: `${admin ? "Tool delivery distance accepted" : "Tool delivery distance confirmed by driver"} · ${customer}`, body: `${req.id}: ${name} (${roleLabel}) confirmed ${Number(q.distanceKm).toFixed(1)} km for ${customer}. Customer total ${money(q.customerTotal)}.`, icon: "truck", link: "#/tool-delivery" });
      save(); render();
      toast(admin ? "Distance accepted" : "Distance confirmed", `${req.id} · ${Number(q.distanceKm).toFixed(1)} km · ${customer} · drivers can now take the job`, "ok");
    },
    "td-km-edit-open": (id) => {
      const s2 = get();
      if (!tdIsAdmin(s2)) return toast("Admin only", "Only Tiger Striped office can change the km.", "warn");
      const req = tdState().requests.find((r) => r && r.id === id);
      if (!req) return;
      if (req.driverId) return toast("Already assigned", "A driver has the job. The km can no longer change.", "warn");
      const q = req.rate || tdQuote(req.city, req.distanceKm, false);
      const requested = Number(req.kmRequested ?? req.distanceKm);
      openModal({
        title: "Change the delivery distance",
        subtitle: `${req.id} · ${tdCustomerLabel(req)} · ${q.cityName}`,
        action: "td-km-save",
        submitLabel: "Save km & accept distance",
        wide: true,
        body: `<input type="hidden" id="td-km-id" value="${esc(req.id)}">
          <div class="terms-box td-modal-summary">
            <p><b>Requester typed ${requested.toFixed(1)} km.</b> ${tdKmPending(req) ? "Tiger Striped has not checked it yet." : "Tiger Striped has already checked it."} Type the km Tiger Striped accepts. The per-km charge, $35 pickup labour, $35 drop-off labour, Tiger Striped fee and customer total all recalculate from the new km.</p>
            <p>Changing the km updates the buyer acceptance terms PDF and the job contract PDF. The requester sees the new km and the reason on this request.</p>
          </div>
          ${field({ label: "Distance Tiger Striped accepts (km)", id: "td-km-new", type: "number", min: 0.1, max: 500, step: 0.1, value: Number(q.distanceKm).toFixed(1), placeholder: "10", hint: "Enter a distance between 0.1 km and 500 km. The city ceiling stays the same." })}
          <div class="mt10" id="td-km-estimate">${tdQuoteReceipt(tdQuote(req.city, q.distanceKm, Boolean(q.premium)))}</div>`
      });
    },
    "td-km-save": () => {
      const s2 = get();
      if (!tdIsAdmin(s2)) return toast("Admin only", "Only Tiger Striped office can change the km.", "warn");
      const req = tdState().requests.find((r) => r && r.id === val("td-km-id"));
      if (!req) return;
      if (req.driverId) return toast("Already assigned", "A driver has the job. The km can no longer change.", "warn");
      const raw = Number(val("td-km-new"));
      if (!Number.isFinite(raw) || raw < 0.1 || raw > 500) return toast("Check the distance", "Enter a distance between 0.1 km and 500 km.", "warn");
      const newKm = Math.round(raw * 10) / 10;
      const prevKm = Number(req.distanceKm) || 0;
      if (req.kmRequested === undefined) req.kmRequested = prevKm;
      const q = tdQuote(req.city, newKm, Boolean(req.rate?.premium));
      const name = String(s2.profile?.name || currentPersona()?.name || "Tiger Striped office").trim();
      const now = new Date().toISOString();
      req.distanceKm = newKm;
      req.rate = q;
      req.kmStatus = "accepted";
      req.kmChanged = newKm !== Number(req.kmRequested);
      req.kmApprovedBy = name;
      req.kmApprovedAt = now;
      req.kmAcceptedBy = name;
      req.kmAcceptedAt = now;
      tdRefreshBuyerDoc(s2, req);
      tdRefreshJobDoc(s2, req);
      addAudit({ action: "Tool delivery distance changed", subject: req.id, outcome: `${name} · ${prevKm.toFixed(1)} km -> ${newKm.toFixed(1)} km (requester typed ${Number(req.kmRequested).toFixed(1)} km) · customer total ${money(q.customerTotal)}` });
      addAlert({ tone: "tiger", title: `Tool delivery distance changed · ${tdCustomerLabel(req)}`, body: `${req.id}: Tiger Striped changed the distance for ${tdCustomerLabel(req)} from ${prevKm.toFixed(1)} km to ${newKm.toFixed(1)} km. New customer total ${money(q.customerTotal)}.`, icon: "truck", link: "#/tool-delivery" });
      if (!save()) return toast("Could not save", "Browser storage refused the distance change.", "warn");
      closeModal();
      toast("Distance changed", `${req.id} · ${prevKm.toFixed(1)} km to ${newKm.toFixed(1)} km · customer total ${money(q.customerTotal)}`, "ok");
    },
    "td-driver-application-save": (id, el, ev) => {
      const s2 = get();
      const tl = tdState();
      const form = el || document;
      const fileOf = (sel) => {
        const f = form.querySelector ? form.querySelector(sel)?.files?.[0] : null;
        return f ? `${f.name} (${Math.max(1, Math.round(f.size / 1024))} KB)` : "";
      };
      const name = val("td-driver-name");
      const email = val("td-driver-email").toLowerCase();
      const phone = val("td-driver-phone");
      const city = tdCity(val("td-driver-city")).key;
      const licenceClass = val("td-driver-class");
      const licenceNumber = val("td-driver-licence");
      const licenceExpiry = val("td-driver-licence-exp");
      const vehicle = val("td-driver-vehicle");
      const plate = val("td-driver-plate");
      const plateClass = val("td-driver-plate-class");
      const cityLicence = val("td-driver-city-licence");
      const insurer = val("td-driver-insurer");
      const liability = Number(val("td-driver-liability"));
      const autoExpiry = val("td-driver-auto-exp");
      const cargoPolicy = val("td-driver-cargo-policy");
      const cargoAmount = Number(val("td-driver-cargo-amount"));
      const cargoExpiry = val("td-driver-cargo-exp");
      const wcbClearance = val("td-driver-wcb");
      const wcbDate = val("td-driver-wcb-date");
      const crcDate = val("td-driver-crc-date");
      const crcResult = val("td-driver-crc-result");
      const crcRef = val("td-driver-crc-ref");
      const abstractDate = val("td-driver-abstract-date");
      const abstractDemerits = Number(val("td-driver-abstract-demerits"));
      const abstractSuspensions = val("td-driver-abstract-suspensions");
      const abstractConvictions = val("td-driver-abstract-convictions");
      const abstractRef = val("td-driver-abstract-ref");
      if (name.length < 3) return toast("Enter your full legal name", "Use the name on your driver's licence.", "warn");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast("Add a valid email", "Your application updates and contract copy go to this email.", "warn");
      if (phone.replace(/\D/g, "").length < 7) return toast("Add a phone number", "The office may call you about screening.", "warn");
      if (!licenceNumber || !licenceExpiry) return toast("Add your driver's licence", "Enter the licence number and expiry date.", "warn");
      if (!vehicle || !plate) return toast("Add your vehicle", "Enter the year, make, model and plate number of your own vehicle.", "warn");
      if (!insurer || !autoExpiry || !Number.isFinite(liability)) return toast("Add your auto insurance", "Enter the insurer, liability amount and expiry date.", "warn");
      if (!cargoPolicy || !cargoExpiry || !Number.isFinite(cargoAmount)) return toast("Add your cargo insurance", "Cargo insurance is required to carry another person's tools in Alberta.", "warn");
      if (!wcbClearance || !wcbDate) return toast("Add your WCB-Alberta coverage", "Enter your WCB clearance/account number and date.", "warn");
      if (!crcDate || !crcRef) return toast("Add your criminal record check", "Enter the check date and reference number.", "warn");
      if (!abstractDate || !abstractRef) return toast("Add your driver's abstract", "Enter the abstract date and reference number.", "warn");
      if (!checked("td-driver-lift")) return toast("Lifting requirement", "Confirm you can safely lift and carry 75 to 100 pounds (34 to 45 kg) on every job.", "warn");
      if (!checked("td-driver-consent") || !checked("td-driver-own-vehicle") || !checked("td-driver-no-humans") || !checked("td-driver-truth")) return toast("Confirm all declarations", "Tick the lifting, consent, own-vehicle, tools-only and truth declarations.", "warn");
      const existing = tl.applications.find((a) => a && String(a.email || "").toLowerCase() === email && a.status !== "Declined");
      if (existing) return toast("Application already on file", `${existing.id} is already in the hiring process for ${email}.`, "info");
      const appId = tdId(s2, "TDD", tl.applications);
      const app = {
        id: appId, at: new Date().toISOString(), email, name, company: val("td-driver-company"), phone, city,
        licenceClass, licenceNumber, licenceExpiry, vehicle, plate, plateClass, cityLicence,
        insurer, liability, autoExpiry, cargoPolicy, cargoAmount, cargoExpiry,
        wcbClearance, wcbDate, crcDate, crcResult, crcRef, crcFile: fileOf("#td-driver-crc-file"),
        abstractDate, abstractDemerits, abstractSuspensions, abstractConvictions, abstractRef, abstractFile: fileOf("#td-driver-abstract-file"),
        lift75: true, liftCapacity: "75-100 lb (34-45 kg)", consent: true, ownVehicle: true, noHumans: true, truth: true,
        status: "Screening", agreement: null, officeSignature: null, declineNote: ""
      };
      tl.applications.unshift(app);
      addAudit({ action: "Tool delivery driver application received", subject: app.id, outcome: `${name} · ${tdCity(city).name} · screening required` });
      addAlert({ tone: "viking", title: "Tool delivery driver application", body: `${name} applied to drive tools in ${tdCity(city).name}. Criminal record check, driver's abstract, insurance, WCB and agreement need review.`, icon: "user", link: "#/tool-delivery" });
      if (!save()) { tl.applications = tl.applications.filter((a) => a.id !== appId); return toast("Browser storage is full", "The application could not be saved. Try again.", "warn"); }
      toast("Application saved", `${appId} · next: sign the driver agreement in your application card.`, "ok");
      render();
    },
    "td-driver-agreement-open": (id) => {
      const s2 = get();
      const app = tdState().applications.find((a) => a && a.id === id);
      if (!app) return;
      if (app.status === "Declined") return toast("Application declined", "This application is closed.", "warn");
      if (app.agreement?.driverSignedAt) return toast("Already signed", `${app.name} signed the driver agreement.`, "info");
      tdOpenSign({
        title: "Sign the Tool Delivery Driver agreement",
        subtitle: `${app.id} · ${app.name} · independent contractor · tools only`,
        terms: tdTermsSummary("driver"),
        contract: tdBuildDriverDoc(app, { textOnly: true }),
        contractLabel: "Tool Delivery Driver Independent Contractor Agreement",
        action: "td-driver-agreement-sign",
        id: app.id,
        submitLabel: "Sign driver agreement",
        checkboxLabel: "I have read and accept the Tool Delivery Driver Independent Contractor Agreement, the tools-only rule, the insurance/WCB requirements, the screening rules and the Tiger Striped fee.",
        defaultName: app.name,
        hint: "Typing your legal name is your electronic signature. Tiger Striped signs after the screening checks are approved."
      });
    },
    "td-driver-agreement-sign": () => {
      const s2 = get();
      const tl = tdState();
      const app = tl.applications.find((a) => a && a.id === val("td-sign-id"));
      if (!app) return;
      if (!tdProfileEmail(s2) || (s2.role !== "admin" && tdProfileEmail(s2) !== String(app.email || "").toLowerCase()) && s2.role !== "sales") {
        if (s2.role !== "admin" && s2.role !== "sales" && tdProfileEmail(s2) !== String(app.email || "").toLowerCase()) return toast("Driver only", "The driver signs this agreement. Sign in with the driver's email.", "warn");
      }
      const name = val("td-sign-name");
      if (name.length < 3) return toast("Type your full legal name", "The typed name is the driver's electronic signature.", "warn");
      if (!checked("td-sign-agree")) return toast("Agreement required", "Tick the box to accept the driver agreement.", "warn");
      const at = new Date().toISOString();
      app.agreement = { driverSignedName: name, driverSignedAt: at, version: TD_VERSION, role: s2.role === "admin" ? "admin" : "driver" };
      app.status = "Awaiting office";
      tdRefreshDriverDoc(s2, app);
      addAudit({ action: "Tool delivery driver agreement signed", subject: app.id, outcome: `${name} · awaiting Tiger Striped review and counter-signature` });
      if (!save()) return toast("Could not save", "Browser storage refused the signature.", "warn");
      closeModal();
      toast("Driver agreement signed", `${name} · ${app.id} · Tiger Striped reviews screening next.`, "ok");
    },
    "td-driver-approve-open": (id) => {
      const s2 = get();
      if (!tdIsAdmin(s2)) return toast("Admin only", "An administrator signs for Tiger Striped and approves drivers.", "warn");
      const app = tdState().applications.find((a) => a && a.id === id);
      if (!app) return;
      if (app.status === "Active") return toast("Already active", `${app.name} is already approved.`, "info");
      if (!app.agreement?.driverSignedAt) return toast("Driver signature first", "The driver must e-sign the independent contractor agreement before the office approves.", "warn");
      const checks = tdDriverChecks(app);
      const failed = checks.filter((c) => !c.ok);
      if (failed.length) return toast("Screening not complete", `Cannot approve yet: ${failed.map((c) => c.label).join("; ")}.`, "warn");
      tdOpenSign({
        title: "Approve driver & sign for Tiger Striped",
        subtitle: `${app.id} · ${app.name} · ${tdCity(app.city).name} · all screening checks met`,
        terms: `<div class="terms-box"><p><b>All screening checks are met:</b> can safely lift and carry 75 to 100 lb (34 to 45 kg) confirmed, valid licence, abstract dated within 30 days with 3 or fewer demerits and no suspensions/impaired convictions, clear criminal record check dated within 90 days, Class 1 commercial plate, auto liability $1,000,000+, cargo insurance $15,000+, WCB-Alberta clearance, city licence where required, tools-only declaration and driver agreement signed.</p><p>By signing below you approve this independent contractor driver and counter-sign the Tool Delivery Driver Agreement for Tiger Striped.</p></div>`,
        contract: tdBuildDriverDoc(app, { textOnly: true }),
        contractLabel: "Tool Delivery Driver Independent Contractor Agreement",
        action: "td-driver-approve",
        id: app.id,
        submitLabel: "Approve & counter-sign",
        checkboxLabel: "I confirm I reviewed the screening record and approve this driver as an independent contractor. Tools only - no people.",
        defaultName: s2.profile?.name || currentPersona()?.name || "Tiger Striped office",
        hint: "Typing your name here is Tiger Striped's electronic signature under the Electronic Transactions Act (Alberta)."
      });
    },
    "td-driver-approve": () => {
      const s2 = get();
      if (!tdIsAdmin(s2)) return toast("Admin only", "An administrator approves drivers.", "warn");
      const tl = tdState();
      const app = tl.applications.find((a) => a && a.id === val("td-sign-id"));
      if (!app) return;
      const name = val("td-sign-name");
      if (name.length < 3) return toast("Type the Tiger Striped signer's name", "The typed name is the office electronic signature.", "warn");
      if (!checked("td-sign-agree")) return toast("Confirmation required", "Tick the box to approve and counter-sign.", "warn");
      const failed = tdDriverChecks(app).filter((c) => !c.ok);
      if (failed.length) return toast("Screening not complete", `Cannot approve: ${failed.map((c) => c.label).join("; ")}.`, "warn");
      const at = new Date().toISOString();
      app.officeSignature = { signedName: name, signedAt: at, title: "Authorized representative", role: s2.role };
      app.status = "Active";
      app.approvedAt = at;
      tdRefreshDriverDoc(s2, app);
      addAudit({ action: "Tool delivery driver approved", subject: app.id, outcome: `${app.name} · screening passed · both parties signed · ${tdCity(app.city).name}` });
      addAlert({ tone: "ok", title: "Tool delivery driver approved", body: `${app.name} is active as an independent tool delivery driver in ${tdCity(app.city).name}. Tools only.`, icon: "truck", link: "#/tool-delivery" });
      if (!save()) return toast("Could not save", "Browser storage refused the approval.", "warn");
      closeModal();
      toast("Driver approved", `${app.name} · active · agreement signed by both parties`, "ok");
    },
    "td-driver-decline-open": (id) => {
      const s2 = get();
      if (!tdIsAdmin(s2)) return toast("Admin only", "An administrator reviews driver applications.", "warn");
      const app = tdState().applications.find((a) => a && a.id === id);
      if (!app) return;
      openModal({
        title: "Decline driver application",
        subtitle: `${app.id} · ${app.name}`,
        action: "td-driver-decline-save",
        submitLabel: "Decline application",
        danger: true,
        body: `<input type="hidden" id="td-sign-id" value="${esc(app.id)}">
          ${field({ label: "Reason for the applicant", id: "td-decline-note", type: "textarea", rows: 3, placeholder: "e.g. Abstract is older than 30 days or shows a suspension." })}
          <div class="tiny dim">The applicant sees this note on their application card. They may apply again with fresh documents.</div>`
      });
    },
    "td-driver-decline-save": () => {
      const s2 = get();
      if (!tdIsAdmin(s2)) return toast("Admin only", "An administrator declines applications.", "warn");
      const tl = tdState();
      const app = tl.applications.find((a) => a && a.id === val("td-sign-id"));
      if (!app) return;
      app.status = "Declined";
      app.declineNote = val("td-decline-note") || "Application did not meet the screening requirements.";
      app.declinedAt = new Date().toISOString();
      addAudit({ action: "Tool delivery driver application declined", subject: app.id, outcome: `${app.name} · ${app.declineNote}` });
      save(); closeModal();
      toast("Application declined", `${app.name} · ${app.declineNote}`, "info");
    },
    "td-driver-view": (id) => {
      const s2 = get();
      if (!tdIsAdmin(s2)) return toast("Admin only", "Office admin can open a driver desk.", "warn");
      const tl = tdState();
      const app = tl.applications.find((a) => a && a.id === id && a.status === "Active");
      if (!app) return toast("Not active", "Approve the driver before opening the desk.", "warn");
      tl.driverViewId = app.id;
      save(); render();
      toast("Driver desk open", `Viewing as ${app.name}`, "info");
    },
    "td-driver-exit": () => {
      const tl = tdState();
      tl.driverViewId = "";
      save(); render();
    },
    "td-scroll-desk": () => { document.getElementById("td-driver-desk")?.scrollIntoView({ behavior: "smooth", block: "start" }); },
    "td-scroll-apply": () => { document.getElementById("td-apply-card")?.scrollIntoView({ behavior: "smooth", block: "start" }); },
    "td-driver-pickup-open": (id) => {
      const s2 = get();
      const tl = tdState();
      const driver = tdActiveDriverForView(s2);
      if (!driver) return toast("Approved driver only", "Only an approved Tool Delivery Driver can accept a job.", "warn");
      const req = tl.requests.find((r) => r && r.id === id);
      if (!req) return;
      if (tdKmPending(req)) return toast("Distance not confirmed", "Confirm the km on the driver desk or ask Tiger Striped office before you accept the job.", "warn");
      if (req.driverId) return toast("Already assigned", "Another driver has this job.", "info");
      if (driverBusy(driver, tl)) return toast("Finish your active job first", "Complete the current job before accepting another.", "warn");
      const q = req.rate || tdQuote(req.city, req.distanceKm);
      tdOpenSign({
        title: "Accept tool job & sign pickup",
        subtitle: `${req.id} · ${q.cityName} · ${q.flat ? "flat same-city" : `${Number(q.distanceKm).toFixed(1)} km`} · payout ${money(q.driverPay)}`,
        terms: `<div class="terms-box">
          <p><b>Pickup:</b> ${esc(req.pickupAddress)}</p><p><b>Drop-off:</b> ${esc(req.dropoffAddress)}</p><p><b>Tools:</b> ${esc(req.tools)}${req.toolCount ? ` (${esc(String(req.toolCount))} items)` : ""}</p>
          ${q.flat ? `<p><b>Flat pay:</b> Tool Delivery Driver same-city flat rate = <b>${money(q.driverPay || 80)}</b>. Flat ${money(q.baseFare || 100)} + GST ${money(q.gst || 5)} = ${money(q.customerTotal || 105)}. Tiger Striped keeps ${money(q.tigerFee || 20)}.</p>` : `<p><b>Pay:</b> per-km ${money(q.distanceCharge)} + pickup ${money(q.pickupFee)} + drop-off ${money(q.dropoffFee)} = <b>${money(q.driverPay)}</b>. Tiger Striped fee ${money(q.tigerFee)} is paid by the customer on top of your payout.</p>`}
          <p><b>Tools only:</b> no person, passenger, child or animal. No illegal, dangerous, too-heavy or prohibited items.</p>
        </div>${tdTermsSummary("driverPickup")}`,
        contract: tdBuildJobDoc(req, { textOnly: true }),
        contractLabel: "Tool Pickup and Drop-off Service Contract",
        action: "td-driver-pickup-sign",
        id: req.id,
        submitLabel: "Accept & sign pickup",
        checkboxLabel: "I accept this tools-only job, will use my own insured commercial vehicle, and will not carry any person or animal.",
        defaultName: driver.name,
        hint: "Typing your name is the driver's electronic signature for pickup."
      });
    },
    "td-driver-pickup-sign": () => {
      const s2 = get();
      const tl = tdState();
      const driver = tdActiveDriverForView(s2);
      if (!driver) return toast("Approved driver only", "Only an approved driver can sign pickup.", "warn");
      const req = tl.requests.find((r) => r && r.id === val("td-sign-id"));
      if (!req) return;
      if (tdKmPending(req)) return toast("Distance not confirmed", "Confirm the km on the driver desk or ask Tiger Striped office before you accept the job.", "warn");
      if (req.driverId) return toast("Already assigned", "Another driver has this job.", "info");
      const name = val("td-sign-name");
      if (name.length < 3) return toast("Type your full legal name", "The typed name is your pickup signature.", "warn");
      if (!checked("td-sign-agree")) return toast("Acceptance required", "Tick the box to accept the tools-only pickup terms.", "warn");
      const now = new Date().toISOString();
      if (req.driverId && req.driverId !== driver.id && typeof tdRouteOfflineRemove === "function") tdRouteOfflineRemove(req.id, { purgeTiles: true });
      req.driverId = driver.id;
      req.driverName = driver.name;
      req.pickup = { ...(req.pickup || {}), driverSignedName: name, driverSignedAt: now };
      tdRefreshJobDoc(s2, req);
      addAudit({ action: "Tool delivery driver accepted pickup", subject: req.id, outcome: `${driver.name} · ${req.pickupAddress} → ${req.dropoffAddress} · tools only` });
      addAlert({ tone: "viking", title: "Driver accepted tool pickup", body: `${req.id}: ${driver.name} signed pickup for ${req.tools}. Partner/buyer pickup release is still needed.`, icon: "truck", link: "#/tool-delivery" });
      if (!save()) return toast("Could not save", "Browser storage refused the signature.", "warn");
      closeModal();
      toast("Pickup accepted", `${req.id} · ${driver.name} · partner/buyer pickup release is next`, "ok");
    },
    "td-buyer-pickup-open": (id) => {
      const s2 = get();
      const req = tdState().requests.find((r) => r && r.id === id);
      if (!req) return;
      if (!tdCanBuyerSign(s2, req)) return toast("Requester only", "Only the partner or buyer who booked this delivery signs the pickup release.", "warn");
      if (!req.driverId || !req.pickup?.driverSignedAt) return toast("No driver yet", "A driver signs pickup before you release the tools.", "warn");
      if (req.pickup?.buyerSignedAt) return toast("Pickup release signed", "The pickup release is already on file.", "info");
      const pickupGate = typeof tdCheckinGate === "function" ? tdCheckinGate(req, "pickup", s2) : { ok: false, reason: "Check-in rules unavailable", message: "Reload the page and try again before signing the pickup release." };
      if (!pickupGate.ok) return toast(pickupGate.reason, pickupGate.message, "warn");
      const q = req.rate || tdQuote(req.city, req.distanceKm);
      const driver = tdState().applications.find((a) => a && a.id === req.driverId) || {};
      tdOpenSign({
        title: "Sign partner/buyer pickup release",
        subtitle: `${req.id} · ${q.cityName} · customer total ${money(q.customerTotal)}`,
        terms: `<div class="terms-box">
          <p><b>Pickup:</b> ${esc(req.pickupAddress)}</p><p><b>Drop-off:</b> ${esc(req.dropoffAddress)}</p><p><b>Tools:</b> ${esc(req.tools)}</p>
          <p><b>Driver:</b> ${esc(driver.name || req.driverName || "Approved driver")} · plate ${esc(driver.plate || "on file")} · ${esc(driver.vehicle || "commercial vehicle")}</p>
          ${q.flat ? `<p><b>Charges:</b> flat ${money(q.baseFare || 100)} + GST ${money(q.gst || 5)} = <b>${money(q.customerTotal || 105)}</b>. Tiger Striped keeps ${money(q.tigerFee || 20)}; driver gets ${money(q.driverPay || 80)}.</p>` : `<p><b>Charges:</b> distance ${money(q.distanceCharge)} + pickup ${money(q.pickupFee)} + drop-off ${money(q.dropoffFee)} + Tiger Striped fee ${money(q.tigerFee)} = <b>${money(q.customerTotal)}</b>.</p>`}
        </div>${tdTermsSummary("buyerPickup")}`,
        contract: tdBuildJobDoc(req, { textOnly: true }),
        contractLabel: "Tool Pickup and Drop-off Service Contract",
        action: "td-buyer-pickup-sign",
        id: req.id,
        submitLabel: "Sign pickup release",
        checkboxLabel: "I release these tools only to the named driver and accept the charges and acceptance terms.",
        defaultName: req.requestedByName || "",
        hint: "Typing your name is the partner/buyer electronic signature for the pickup release."
      });
    },
    "td-buyer-pickup-sign": () => {
      const s2 = get();
      const req = tdState().requests.find((r) => r && r.id === val("td-sign-id"));
      if (!req) return;
      if (!tdCanBuyerSign(s2, req)) return toast("Requester only", "Only the partner or buyer who booked this delivery signs the pickup release.", "warn");
      if (!req.driverId || !req.pickup?.driverSignedAt) return toast("No driver yet", "A driver signs pickup before you release the tools.", "warn");
      if (req.pickup?.buyerSignedAt) return toast("Pickup release signed", "The pickup release is already on file.", "info");
      const pickupGate = typeof tdCheckinGate === "function" ? tdCheckinGate(req, "pickup", s2) : { ok: false, reason: "Check-in rules unavailable", message: "Reload the page and try again before signing the pickup release." };
      if (!pickupGate.ok) return toast(pickupGate.reason, pickupGate.message, "warn");
      const name = val("td-sign-name");
      if (name.length < 3) return toast("Type your full legal name", "The typed name is your pickup release signature.", "warn");
      if (!checked("td-sign-agree")) return toast("Release terms required", "Tick the box to release the tools to the driver.", "warn");
      req.pickup = { ...(req.pickup || {}), buyerSignedName: name, buyerSignedAt: new Date().toISOString() };
      tdRefreshJobDoc(s2, req);
      const pickupOffice = pickupGate.override && typeof tdOfficeSignedIn === "function" && tdOfficeSignedIn(s2)
        ? (typeof tdOfficeAccountName === "function" ? tdOfficeAccountName(s2) : String(s2.profile?.name || s2.ownerName || s2.auth?.email || s2.ownerEmail || "Tiger Striped office"))
        : "";
      const pickupOverride = pickupGate.override && typeof tdCheckinRecordOverride === "function" ? tdCheckinRecordOverride(req, "pickup", name, pickupGate, "Pickup release signed", name, pickupOffice) : null;
      addAudit({ action: "Tool delivery pickup release signed", subject: req.id, outcome: `${name} · tools released to ${req.driverName || req.driverId} · tools only` });
      if (pickupGate.override) {
        const overrideBy = pickupOverride?.by || pickupOffice || name;
        const signedNote = pickupOverride?.signedName && pickupOverride.signedName !== overrideBy ? ` · signed as ${pickupOverride.signedName}` : "";
        addAudit({
          action: "Tool delivery office pickup check-in override",
          subject: req.id,
          outcome: `${overrideBy} · office released pickup with ${pickupOverride ? pickupOverride.note : (typeof tdCheckinOverrideNote === "function" ? tdCheckinOverrideNote(pickupGate) : "check-in detail unavailable")} · override ${pickupOverride ? pickupOverride.at : new Date().toISOString()}${signedNote}`
        });
      }
      save(); closeModal();
      toast(req.dropoff?.driverSignedAt ? "Pickup release signed" : "Pickup release signed", `${req.id} · ${req.pickup.driverSignedAt ? "job is in transit" : "driver pickup signature pending"}`, "ok");
    },
    "td-driver-dropoff-open": (id) => {
      const s2 = get();
      const driver = tdActiveDriverForView(s2);
      if (!driver) return toast("Approved driver only", "Only the assigned driver signs drop-off.", "warn");
      const req = tdState().requests.find((r) => r && r.id === id);
      if (!req || req.driverId !== driver.id) return toast("Not your job", "Only the assigned driver can sign this drop-off.", "warn");
      if (!req.pickup?.driverSignedAt || !req.pickup?.buyerSignedAt) return toast("Pickup signatures needed", "Both pickup signatures are needed before drop-off.", "warn");
      if (req.dropoff?.driverSignedAt) return toast("Drop-off already signed", "The driver drop-off confirmation is on file.", "info");
      const dropGate = typeof tdCheckinGate === "function" ? tdCheckinGate(req, "dropoff", s2) : { ok: false, reason: "Check-in rules unavailable", message: "Reload the page and try again before signing drop-off." };
      if (!dropGate.ok) return toast(dropGate.reason, dropGate.message, "warn");
      openModal({
        title: "Sign drop-off complete",
        subtitle: `${req.id} · ${req.dropoffAddress}`,
        action: "td-driver-dropoff-sign",
        wide: true,
        submitLabel: "Sign drop-off complete",
        body: `<input type="hidden" id="td-sign-id" value="${esc(req.id)}">
          ${tdTermsSummary("driverDrop")}
          ${tdContractTextHtml(tdBuildJobDoc(req, { textOnly: true }), "Tool Pickup and Drop-off Service Contract")}
          ${field({ label: "Delivery note (shortage, damage or where tools were left)", id: "td-dropoff-note", type: "textarea", rows: 2, required: false, placeholder: "e.g. Handed all 7 items to the site foreman in good condition." })}
          <div class="field"><span>Confirmation</span><label class="checkline mt6"><input type="checkbox" id="td-sign-agree"> I confirm the tools were delivered, no person or animal was carried, and this is my drop-off signature.</label></div>
          ${field({ label: "Signature - type your full legal name", id: "td-sign-name", value: driver.name, placeholder: "e.g. Alex Morgan", attrs: 'class="sig-input" autocomplete="off"' })}`
      });
    },
    "td-driver-dropoff-sign": () => {
      const s2 = get();
      const driver = tdActiveDriverForView(s2);
      if (!driver) return toast("Approved driver only", "Only the assigned driver signs drop-off.", "warn");
      const req = tdState().requests.find((r) => r && r.id === val("td-sign-id"));
      if (!req || req.driverId !== driver.id) return toast("Not your job", "Only the assigned driver signs this drop-off.", "warn");
      if (!req.pickup?.driverSignedAt || !req.pickup?.buyerSignedAt) return toast("Pickup signatures needed", "Both pickup signatures are needed before drop-off.", "warn");
      if (req.dropoff?.driverSignedAt) return toast("Drop-off already signed", "The driver drop-off confirmation is on file.", "info");
      const dropGate = typeof tdCheckinGate === "function" ? tdCheckinGate(req, "dropoff", s2) : { ok: false, reason: "Check-in rules unavailable", message: "Reload the page and try again before signing drop-off." };
      if (!dropGate.ok) return toast(dropGate.reason, dropGate.message, "warn");
      const name = val("td-sign-name");
      if (name.length < 3) return toast("Type your full legal name", "The typed name is your drop-off signature.", "warn");
      if (!checked("td-sign-agree")) return toast("Confirmation required", "Tick the box to confirm delivery.", "warn");
      req.dropoff = { ...(req.dropoff || {}), driverSignedName: name, driverSignedAt: new Date().toISOString(), driverNote: val("td-dropoff-note") };
      tdRefreshJobDoc(s2, req);
      const dropOffice = dropGate.override && typeof tdOfficeSignedIn === "function" && tdOfficeSignedIn(s2)
        ? (typeof tdOfficeAccountName === "function" ? tdOfficeAccountName(s2) : String(s2.profile?.name || s2.ownerName || s2.auth?.email || s2.ownerEmail || "Tiger Striped office"))
        : "";
      const dropOverride = dropGate.override && typeof tdCheckinRecordOverride === "function" ? tdCheckinRecordOverride(req, "dropoff", name, dropGate, "Drop-off signed", name, dropOffice) : null;
      addAudit({ action: "Tool delivery drop-off signed by driver", subject: req.id, outcome: `${driver.name} · ${req.dropoffAddress} · tools only` });
      if (dropGate.override) {
        const overrideBy = dropOverride?.by || dropOffice || driver.name;
        const driverNote = overrideBy !== driver.name ? ` · driver ${driver.name}` : "";
        const signedNote = dropOverride?.signedName && dropOverride.signedName !== overrideBy ? ` · signed as ${dropOverride.signedName}` : "";
        addAudit({
          action: "Tool delivery office drop-off check-in override",
          subject: req.id,
          outcome: `${overrideBy} · office accepted drop-off${driverNote} with ${dropOverride ? dropOverride.note : (typeof tdCheckinOverrideNote === "function" ? tdCheckinOverrideNote(dropGate) : "check-in detail unavailable")} · override ${dropOverride ? dropOverride.at : new Date().toISOString()}${signedNote}`
        });
      }
      save(); closeModal();
      toast("Drop-off signed", `${req.id} · partner/buyer drop-off acceptance is next`, "ok");
    },
    "td-buyer-dropoff-open": (id) => {
      const s2 = get();
      const req = tdState().requests.find((r) => r && r.id === id);
      if (!req) return;
      if (!tdCanBuyerSign(s2, req)) return toast("Requester only", "Only the partner or buyer who booked this delivery signs drop-off acceptance.", "warn");
      if (!req.dropoff?.driverSignedAt) return toast("Driver drop-off first", "The driver signs drop-off before you accept the tools.", "warn");
      if (req.dropoff?.buyerSignedAt) return toast("Drop-off accepted", "The drop-off acceptance is already on file.", "info");
      openModal({
        title: "Sign partner/buyer drop-off acceptance",
        subtitle: `${req.id} · ${req.dropoffAddress}`,
        action: "td-buyer-dropoff-sign",
        wide: true,
        submitLabel: "Sign drop-off acceptance",
        body: `<input type="hidden" id="td-sign-id" value="${esc(req.id)}">
          ${tdTermsSummary("buyerDrop")}
          ${tdContractTextHtml(tdBuildJobDoc(req, { textOnly: true }), "Tool Pickup and Drop-off Service Contract")}
          <div class="form-grid">
            ${field({ label: "Tool condition", id: "td-dropoff-condition", type: "select", options: ["All tools received in good condition", "Damage or shortage noted"] })}
            ${field({ label: "Note (optional unless damage/shortage)", id: "td-dropoff-buyer-note", required: false, placeholder: "e.g. All 7 items present and dry." })}
          </div>
          <div class="field"><span>Acceptance</span><label class="checkline mt6"><input type="checkbox" id="td-sign-agree"> I confirm receipt, or I recorded my damage/shortage note, and this is my drop-off electronic signature.</label></div>
          ${field({ label: "Signature - type your full legal name", id: "td-sign-name", value: req.requestedByName || "", placeholder: "e.g. Alex Morgan", attrs: 'class="sig-input" autocomplete="off"' })}`
      });
    },
    "td-buyer-dropoff-sign": () => {
      const s2 = get();
      const req = tdState().requests.find((r) => r && r.id === val("td-sign-id"));
      if (!req) return;
      if (!tdCanBuyerSign(s2, req)) return toast("Requester only", "Only the partner or buyer signs drop-off acceptance.", "warn");
      if (!req.dropoff?.driverSignedAt) return toast("Driver drop-off first", "The driver signs drop-off before you accept the tools.", "warn");
      if (req.dropoff?.buyerSignedAt) return toast("Drop-off accepted", "The drop-off acceptance is already on file.", "info");
      const name = val("td-sign-name");
      if (name.length < 3) return toast("Type your full legal name", "The typed name is your drop-off signature.", "warn");
      if (!checked("td-sign-agree")) return toast("Acceptance required", "Tick the box to accept the drop-off terms.", "warn");
      const condition = val("td-dropoff-condition");
      const note = val("td-dropoff-buyer-note");
      if (condition.includes("Damage") && !note) return toast("Add a note", "Describe the damage or shortage you are recording.", "warn");
      const doneAt = new Date().toISOString();
      req.dropoff = { ...(req.dropoff || {}), buyerSignedName: name, buyerSignedAt: doneAt, buyerCondition: condition, buyerNote: note };
      req.status = "Completed";
      req.completedAt = doneAt;
      if (typeof tdRouteOfflineRemove === "function") tdRouteOfflineRemove(req.id, { purgeTiles: true });
      if (req.trip && req.trip.status === "active" && typeof tdTrackEnd === "function") {
        tdTrackEnd(req);
        if (typeof tdTrackWatchReq !== "undefined" && tdTrackWatchReq === req.id && typeof tdTrackStopWatch === "function") tdTrackStopWatch();
      }
      const clean = !condition.includes("Damage");
      const newJobMove = req.moveToNewJob !== false;
      const driverPay = round2(Number(req.rate?.driverPay) || 0);
      const driver = tdState().applications.find((a) => a && a.id === req.driverId) || null;
      const driverName = driver?.name || req.driverName || "driver";
      /* A clean delivery that moves tools to a new job releases the driver payout
         at completion, so the driver does not wait for a second office step. */
      if (clean && newJobMove && req.driverId && driverPay > 0) {
        req.payoutStatus = "Paid";
        req.paidAt = doneAt;
        req.autoPaidAtCompletion = true;
        addTransaction({
          accountId: "acc-chequing",
          merchant: `Tool delivery driver \u2014 ${driverName}`,
          category: "Contractors",
          amount: -driverPay,
          channel: "etransfer",
          status: "posted",
          note: `${req.id} \xB7 tools moved to a new job \xB7 ${req.pickupAddress || ""} \u2192 ${req.dropoffAddress || ""} \xB7 released on job completion`
        });
        addAudit({ action: "Tool delivery driver payout released on completion", subject: req.id, outcome: `${driverName} \xB7 ${money(driverPay)} \xB7 tools moved to a new job \xB7 ${condition}` });
      } else {
        req.payoutStatus = clean ? "Payable" : "Payable - held for note";
      }
      tdRefreshJobDoc(s2, req);
      const partnerBooked = Boolean(req.contractorId) || /partner/i.test(String(req.requestedByRole || ""));
      addAudit({ action: "Tool delivery completed", subject: req.id, outcome: `${name} \xB7 ${condition} \xB7 driver payout ${money(driverPay)} \xB7 fee ${money(req.rate?.tigerFee || 0)}${req.payoutStatus === "Paid" ? " \xB7 paid on completion" : ""}` });
      addAlert({ tone: "ok", title: "Tool delivery accepted", body: `${req.id}: ${driverName} delivered ${req.tools} to ${req.dropoffAddress}. Both signatures are complete. ${req.payoutStatus === "Paid" ? `Driver payout ${money(driverPay)} was released on completion${newJobMove ? " for the move to a new job" : ""}.` : `Driver payout ${money(driverPay)} is payable${req.payoutStatus.includes("held") ? " but held for the damage/shortage note" : ""}.`}${partnerBooked ? " The tool delivery charge comes off the partner's next payout with a receipt." : ""}`, icon: "check", link: "#/tool-delivery" });
      save(); closeModal();
      toast("Tool delivery complete", `${req.id} \xB7 all four signatures on file \xB7 driver payout ${money(driverPay)} ${req.payoutStatus === "Paid" ? "released" : "payable"}`, "ok");
    },
    "td-payout-paid": (id) => {
      const s2 = get();
      if (!tdIsAdmin(s2)) return toast("Admin only", "Only an administrator marks a driver payout paid.", "warn");
      const req = tdState().requests.find((r) => r && r.id === id);
      if (!req) return;
      if (tdReqStatus(req) !== "Completed") return toast("Job not complete", "Wait for all four signatures before paying.", "warn");
      req.payoutStatus = "Paid";
      req.paidAt = new Date().toISOString();
      addAudit({ action: "Tool delivery driver payout marked paid", subject: req.id, outcome: `${req.driverName || req.driverId} · ${money(req.rate?.driverPay || 0)}` });
      save(); render();
      toast("Driver payout paid", `${req.id} · ${money(req.rate?.driverPay || 0)} to ${req.driverName || "driver"}`, "ok");
    },
    "td-track-start": (id) => {
      const s2 = get();
      const driver = tdActiveDriverForView(s2);
      if (!driver) return toast("Approved driver only", "Only the assigned approved driver can start trip tracking.", "warn");
      const req = tdState().requests.find((r) => r && r.id === id);
      if (!req) return;
      if (req.driverId !== driver.id) return toast("Not your run", "Trip tracking belongs to the driver on this active run.", "warn");
      if (!tdTrackRunActive(req)) return toast("Run is not active", "Trip tracking is for active driver runs only.", "warn");
      if (req.trip && req.trip.status === "active") {
        const resumed = tdTrackStartWatch(req.id);
        return toast("Tracking already on", `${req.id} · ${tdTrackKmText(req.trip.kmDriven)} driven${resumed ? "" : " · location not available in this browser"}`, resumed ? "info" : "warn");
      }
      const trip = tdTrackBegin(req, driver);
      save();
      const watching = tdTrackStartWatch(req.id);
      render();
      toast("Trip tracking on", `${req.id} · saving vehicle location points on this device${tdTrackOffline() ? " · offline: points sync when service returns" : ""}${watching ? "" : " · location not available in this browser"}`, watching ? "ok" : "warn");
    },
    "td-track-stop": (id) => {
      const s2 = get();
      const driver = tdActiveDriverForView(s2);
      if (!driver) return toast("Approved driver only", "Only the assigned approved driver can end trip tracking.", "warn");
      const req = tdState().requests.find((r) => r && r.id === id);
      if (!req || req.driverId !== driver.id) return toast("Not your run", "Trip tracking belongs to the driver on this run.", "warn");
      if (!tdTrackEnd(req)) return toast("Tracking is off", "This run has no active trip tracking.", "info");
      if (tdTrackWatchReq === req.id) tdTrackStopWatch();
      save(); render();
      const pts = Array.isArray(req.trip.points) ? req.trip.points.length : 0;
      toast("Trip tracking ended", `${req.id} · ${tdTrackKmText(req.trip.kmDriven)} driven · ${pts} location point${pts === 1 ? "" : "s"} saved`, "ok");
    },
    "td-track-point": (id) => {
      const s2 = get();
      const driver = tdActiveDriverForView(s2);
      if (!driver) return toast("Approved driver only", "Only the assigned approved driver shares a location point.", "warn");
      const req = tdState().requests.find((r) => r && r.id === id);
      if (!req || req.driverId !== driver.id) return toast("Not your run", "Trip tracking belongs to the driver on this run.", "warn");
      if (!req.trip || req.trip.status !== "active") return toast("Start tracking first", "Tap Start trip tracking before sharing a location point.", "warn");
      tdTrackRequestPoint(req.id);
    },
    "td-route-open": (id) => {
      const s2 = get();
      const req = tdState().requests.find((r) => r && r.id === id);
      if (!req) return toast("No saved route", "This request has no saved route preview.", "info");
      const route = req.route || (typeof tdRouteOfflineGet === "function" ? tdRouteOfflineGet(id) : null);
      if (!route) return toast("No saved route", "This request has no saved route preview.", "info");
      if (typeof tdCanOpenRoute !== "function") return toast("Route access unavailable", "Reload the page and try again before opening a saved route.", "warn");
      if (!tdCanOpenRoute(req.route ? req : { ...req, route }, s2)) return toast("Not your route", "Only Tiger Striped office, the requester or the assigned driver can open this saved route.", "warn");
      openModal({
        title: `Saved route · ${req.id}`,
        subtitle: `${req.pickupAddress || "Pickup"} → ${req.dropoffAddress || "Drop-off"}`,
        wide: true,
        body: tdRouteModalHtml(route, req.id)
      });
      setTimeout(() => {
        if (typeof tdRoutePaintSoon === "function") tdRoutePaintSoon();
        if (typeof tdRoutePrepareOffline === "function") setTimeout(() => tdRoutePrepareOffline(req.id, route), 180);
      }, 60);
    },
    "td-route-offline-save": (id) => {
      const s2 = get();
      const req = tdState().requests.find((r) => r && r.id === id);
      if (!req) return;
      const route = req.route || (typeof tdRouteOfflineGet === "function" ? tdRouteOfflineGet(id) : null);
      if (!route) return toast("No saved route", "This request has no saved route preview.", "info");
      if (typeof tdCanOpenRoute !== "function") return toast("Route access unavailable", "Reload the page and try again before saving a route.", "warn");
      if (!tdCanOpenRoute(req.route ? req : { ...req, route }, s2)) return toast("Not your route", "Only Tiger Striped office, the requester or the assigned driver can save this route.", "warn");
      if (typeof tdRoutePrepareOffline !== "function") return toast("Offline map unavailable", "Reload the page and try again before saving the map.", "warn");
      tdRoutePrepareOffline(id, route, { force: true, toast: true });
    },
    "td-trip-open": (id, el) => {
      const s2 = get();
      const req = tdState().requests.find((r) => r && r.id === id);
      if (!req) return toast("Request not found", "This Tool Delivery request is not on file.", "warn");
      if (typeof tdCanSeePreciseTrip !== "function") return toast("Trip access unavailable", "Reload the page and try again before opening trip history.", "warn");
      if (!tdCanSeePreciseTrip(req, s2)) return toast("Office or assigned driver only", "Saved trip points and maps are private to Tiger Striped office and the assigned driver.", "warn");
      const trips = typeof tdTrackTrips === "function" ? tdTrackTrips(req) : [];
      if (!trips.length) return toast("No saved trips", "Trip history appears after a driver saves a trip on this request.", "info");
      const tripId = el && el.dataset ? String(el.dataset.trip || "") : "";
      openModal({
        title: `Trip history · ${req.id}`,
        subtitle: `${trips.length} saved trip${trips.length === 1 ? "" : "s"} · saved points, km driven and route map`,
        wide: true,
        body: tdTripModalHtml(req, tripId)
      });
      setTimeout(() => {
        if (typeof tdRoutePaintSoon === "function") tdRoutePaintSoon();
        if (tripId) {
          const block = document.querySelector(`[data-trip-block="${tripId}"]`);
          if (block && block.scrollIntoView) block.scrollIntoView({ block: "start" });
        }
      }, 80);
    },
    "td-checkin": (id, el) => {
      const s2 = get();
      const driver = tdActiveDriverForView(s2);
      if (!driver) return toast("Approved driver only", "Only the assigned approved driver can check in on a run.", "warn");
      const kind = el && el.dataset ? String(el.dataset.kind || "") : "";
      return tdCheckinRun(id, kind, driver);
    },
    "td-doc-open": (id) => {
      const doc = tdState().documents.find((d) => d && d.id === id);
      if (!doc) return;
      const dataUrl = String(doc.dataUrl || "");
      if (!dataUrl.startsWith("data:")) return toast("No file stored", "This contract has no stored PDF.", "info");
      try {
        const comma = dataUrl.indexOf(",");
        const meta = dataUrl.slice(5, comma);
        const base = meta.split(";")[0] || "application/pdf";
        const body = /;base64/i.test(meta) ? atob(dataUrl.slice(comma + 1)) : decodeURIComponent(dataUrl.slice(comma + 1));
        const bytes = new Uint8Array(body.length);
        for (let i = 0; i < body.length; i += 1) bytes[i] = body.charCodeAt(i);
        const url = URL.createObjectURL(new Blob([bytes], { type: base }));
        if (!window.open(url, "_blank", "noopener")) downloadDataUrl(doc.fileName || doc.name, dataUrl);
        setTimeout(() => URL.revokeObjectURL(url), 6e4);
      } catch (err) {
        downloadDataUrl(doc.fileName || doc.name, dataUrl);
      }
    },
    "td-doc-download": (id) => {
      const doc = tdState().documents.find((d) => d && d.id === id);
      if (!doc || !doc.dataUrl) return;
      downloadDataUrl(doc.fileName || doc.name || "tool-delivery-contract.pdf", doc.dataUrl);
      addAudit({ action: "Tool delivery document downloaded", subject: doc.id, outcome: doc.name });
      toast("Contract downloaded", doc.name || doc.id);
    }
  };
  document.addEventListener("input", (e) => {
    const t = e.target;
    if (!t || !t.id) return;
    if (t.id === "td-km-new") {
      const kmBox = document.getElementById("td-km-estimate");
      const req = tdState().requests.find((r) => r && r.id === val("td-km-id"));
      if (kmBox && req) kmBox.innerHTML = tdQuoteReceipt(tdQuote(req.city, val("td-km-new"), Boolean(req.rate?.premium)));
      return;
    }
    if (["td-req-pickup", "td-req-dropoff", "td-req-city", "td-req-when"].includes(t.id)) tdRouteFormSchedule(t.id === "td-req-city" ? 120 : t.id === "td-req-when" ? 200 : 600);
    if (!["td-req-city", "td-req-distance"].includes(t.id)) return;
    const box = document.getElementById("td-estimate");
    const estKm = typeof tdRouteFormKm === "function" ? tdRouteFormKm(val("td-req-distance")) : val("td-req-distance");
    if (box) box.innerHTML = tdEstimateHtml(val("td-req-city"), estKm);
    tdRefreshRequestContract();
  });
  document.addEventListener("change", (e) => {
    const t = e.target;
    if (!t || !t.id) return;
    if (t.id === "td-km-new") {
      const kmBox = document.getElementById("td-km-estimate");
      const req = tdState().requests.find((r) => r && r.id === val("td-km-id"));
      if (kmBox && req) kmBox.innerHTML = tdQuoteReceipt(tdQuote(req.city, val("td-km-new"), Boolean(req.rate?.premium)));
      return;
    }
    if (t.id === "td-req-city" || t.id === "td-req-distance") {
      const box = document.getElementById("td-estimate");
      const estKm = typeof tdRouteFormKm === "function" ? tdRouteFormKm(val("td-req-distance")) : val("td-req-distance");
      if (box) box.innerHTML = tdEstimateHtml(val("td-req-city"), estKm);
    }
    if (["td-req-pickup", "td-req-dropoff", "td-req-city", "td-req-when"].includes(t.id)) tdRouteFormSchedule(t.id === "td-req-city" ? 120 : t.id === "td-req-when" ? 200 : 600);
    if (/^td-req-/.test(t.id)) tdRefreshRequestContract();
  });
