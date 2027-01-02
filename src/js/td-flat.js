  // files/js/td-flat.js
  /* Same-city flat Tool Delivery option shared by Tiger Market, TIGERS PAW-N
     and Material Buy Back. The buyer and seller must be in the same city.
     Flat rate: $100 base + 5% GST ($5) = $105. Tiger Striped keeps $20 and the
     driver gets $80. The driver saves the route snapshot and map tiles on the
     device so the pickup and drop-off still open with no service. */
  var TD_FLAT_BASE = 100;
  var TD_FLAT_GST_RATE = 0.05;
  var TD_FLAT_GST = 5;
  var TD_FLAT_TOTAL = 105;
  var TD_FLAT_TIGER_KEEP = 20;
  var TD_FLAT_DRIVER_PAY = 80;
  var TD_FLAT_RECEIVING_CITY = "Calgary";
  var TD_FLAT_RECEIVING_ADDRESS = "Bay 4, 4720 14 Street NE, Calgary, AB";
  var TD_FLAT_OFFLINE_TEXT = "The driver saves the route and its map tiles on the device before the run. The active route, route line, pins and map tiles still open with no service. The route snapshot stays for up to 8 routes and the map tile cache holds up to 320 tiles. The saved map is removed when the device is reset.";
  var tdFlatCity = (v) => String(v || "").trim().toLowerCase().replace(/[.,]/g, " ").replace(/\s+/g, " ");
  var tdFlatSameCity = (a, b) => {
    const x = tdFlatCity(a);
    const y = tdFlatCity(b);
    return Boolean(x && y && x === y);
  };
  var tdFlatCityKey = (city) => {
    const c = tdFlatCity(city);
    const map = { calgary: "calgary", edmonton: "edmonton", "red deer": "red-deer", reddeer: "red-deer", lethbridge: "lethbridge" };
    if (map[c]) return map[c];
    if (c === "red-deer") return "red-deer";
    return c.replace(/\s+/g, "-") || "calgary";
  };
  var tdFlatQuote = () => ({
    flat: true,
    baseFare: TD_FLAT_BASE,
    gstRate: TD_FLAT_GST_RATE,
    gst: TD_FLAT_GST,
    customerTotal: TD_FLAT_TOTAL,
    tigerFee: TD_FLAT_TIGER_KEEP,
    tigerKeeps: TD_FLAT_TIGER_KEEP,
    driverPay: TD_FLAT_DRIVER_PAY,
    driverGets: TD_FLAT_DRIVER_PAY
  });
  var tdFlatBreakdownHtml = () => `<div class="note" data-td-flat-breakdown="1">${icon("truck")} <b>Tool Delivery Driver · same city only.</b> Flat rate ${money(TD_FLAT_BASE)} + GST ${money(TD_FLAT_GST)} (5%) = <b>${money(TD_FLAT_TOTAL)}</b>. Tiger Striped keeps ${money(TD_FLAT_TIGER_KEEP)}. The driver gets ${money(TD_FLAT_DRIVER_PAY)}. <span data-td-flat-offline="1">${esc(TD_FLAT_OFFLINE_TEXT)}</span></div>`;
  var tdFlatCreateRequest = (opts = {}) => {
    const s2 = get();
    const sellerCity = opts.sellerCity || opts.pickupCity || "";
    const buyerCity = opts.buyerCity || opts.dropoffCity || "";
    if (!tdFlatSameCity(sellerCity, buyerCity)) return null;
    if (!opts.pickupAddress || !opts.dropoffAddress) return null;
    if (typeof tdState !== "function") return null;
    const tl = tdState();
    const email = String(opts.email || opts.requestedByEmail || tdProfileEmail(s2) || "").trim().toLowerCase();
    const now = new Date().toISOString();
    const id = typeof tdId === "function" ? tdId(s2, "TD", tl.requests) : `TD-${Date.now().toString(36).toUpperCase()}`;
    const q = tdFlatQuote();
    const cityKey = tdFlatCityKey(sellerCity);
    const cityName = tdCity(cityKey).name || sellerCity;
    const rate = {
      ...q,
      cityKey,
      cityName,
      ratePerKm: 0,
      distanceKm: 0,
      distanceCharge: 0,
      pickupFee: 0,
      dropoffFee: 0,
      driverFees: 0,
      tigerDistanceFee: 0,
      tigerLabourFee: 0,
      tigerFeeFull: TD_FLAT_TIGER_KEEP,
      premiumDiscount: 0,
      premium: false,
      authority: "Same-city flat Tool Delivery rate",
      capType: "Flat rate $100 + GST $5 = $105"
    };
    const req = {
      id,
      at: now,
      portal: opts.portal || "portal",
      flat: true,
      source: opts.source || "",
      sourceLabel: opts.sourceLabel || opts.source || "",
      sourceRef: opts.sourceRef || "",
      requestedByRole: opts.requestedByRole || (s2.role === "admin" ? "Administrator" : s2.role === "sales" ? "Sales associate" : s2.role === "contractor" ? "Partner" : "Customer"),
      requestedByEmail: tdProfileEmail(s2) || email,
      requestedByName: opts.requestedByName || opts.signedName || opts.party || "Account",
      party: opts.party || opts.requestedByName || "Account",
      contactEmail: email,
      email,
      phone: String(opts.phone || ""),
      contractorId: String(opts.contractorId || ""),
      city: cityKey,
      pickupAddress: String(opts.pickupAddress || ""),
      pickupCity: String(sellerCity || ""),
      dropoffAddress: String(opts.dropoffAddress || ""),
      dropoffCity: String(buyerCity || ""),
      sameCity: true,
      distanceKm: 0,
      kmRequested: 0,
      kmTypedByRequester: 0,
      kmSource: "flat",
      kmRoute: null,
      kmStatus: "accepted",
      kmChanged: false,
      kmApprovedBy: "Same-city flat rate",
      kmApprovedAt: now,
      when: opts.when || now.slice(0, 16),
      tools: String(opts.tools || opts.title || "Tools and equipment").slice(0, 300),
      toolCount: Math.max(1, Math.round(Number(opts.toolCount) || 1)),
      notes: String(opts.notes || "").slice(0, 500),
      moveToNewJob: true,
      rate,
      flatRate: { base: TD_FLAT_BASE, gstRate: TD_FLAT_GST_RATE, gst: TD_FLAT_GST, total: TD_FLAT_TOTAL, tigerStripedKeeps: TD_FLAT_TIGER_KEEP, driverGets: TD_FLAT_DRIVER_PAY },
      driverId: null,
      buyerTerms: { signedName: String(opts.signedName || opts.party || "Account"), signedAt: now, accepted: true, version: typeof TD_VERSION === "string" ? TD_VERSION : "TD-2026-12-31-A", role: s2.role },
      pickup: { buyerSignedAt: "", buyerSignedName: "", driverSignedAt: "", driverSignedName: "" },
      dropoff: { buyerSignedAt: "", buyerSignedName: "", driverSignedAt: "", driverSignedName: "", driverNote: "", buyerCondition: "", buyerNote: "" },
      route: null,
      routeStatus: "pending",
      status: "Open",
      payoutStatus: "Pending"
    };
    tl.requests.unshift(req);
    if (typeof addAudit === "function") {
      addAudit({
        action: "Tool delivery flat same-city request created",
        subject: req.id,
        outcome: `${req.sourceLabel || req.source || "Tool Delivery"} · ${req.sourceRef || "no ref"} · ${req.party} · ${sellerCity} to ${buyerCity} · flat $${TD_FLAT_BASE} + GST $${TD_FLAT_GST} = $${TD_FLAT_TOTAL} · Tiger Striped keeps $${TD_FLAT_TIGER_KEEP} · driver gets $${TD_FLAT_DRIVER_PAY}`
      });
    }
    if (typeof addAlert === "function") {
      addAlert({
        tone: "tiger",
        title: `Tool delivery flat same-city job · ${req.sourceLabel || "Tool Delivery"}`,
        body: `${req.id}: ${req.party} needs ${req.tools} moved from ${req.pickupAddress} to ${req.dropoffAddress}. Flat $${TD_FLAT_BASE} + GST $${TD_FLAT_GST} = $${TD_FLAT_TOTAL}. Tiger Striped keeps $${TD_FLAT_TIGER_KEEP}; driver gets $${TD_FLAT_DRIVER_PAY}.`,
        icon: "truck",
        link: "#/tool-delivery"
      });
    }
    if (typeof tdFlatAttachRoute === "function" && typeof setTimeout === "function") setTimeout(() => tdFlatAttachRoute(req.id), 120);
    return req;
  };
  var tdFlatAttachRoute = async (reqId) => {
    try {
      if (!reqId || typeof tdRouteForFormSave !== "function") return null;
      const req = tdState().requests.find((r) => r && r.id === reqId);
      if (!req || req.route) return req || null;
      const route = await tdRouteForFormSave({ pickup: req.pickupAddress, dropoff: req.dropoffAddress, city: req.city, when: req.when });
      if (!route) return req;
      req.route = { ...route, savedAt: new Date().toISOString() };
      req.routeStatus = "saved";
      if (typeof save === "function") save();
      if (typeof tdRoutePrepareOffline === "function") tdRoutePrepareOffline(req.id, req.route);
      return req;
    } catch (err) { return null; }
  };
  var tdFlatDeliveryLabel = (req) => {
    const q = req && req.rate ? req.rate : {};
    if (!req || req.flat !== true) return "";
    return `Tool Delivery Driver · flat ${money(q.baseFare || TD_FLAT_BASE)} + GST ${money(q.gst || TD_FLAT_GST)} = ${money(q.customerTotal || TD_FLAT_TOTAL)} · Tiger Striped keeps ${money(q.tigerFee || TD_FLAT_TIGER_KEEP)} · driver gets ${money(q.driverPay || TD_FLAT_DRIVER_PAY)}`;
  };
  var tdFlatSourceText = (req) => req && req.sourceLabel ? `${req.sourceLabel}${req.sourceRef ? ` ${req.sourceRef}` : ""}` : "Tool Delivery";
