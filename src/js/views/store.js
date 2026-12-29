  // files/js/views/store.js
  var API_SOURCES = [
    { name: "MarketCheck", url: "https://www.marketcheck.com/automotive/api/", note: "Dealer inventory search across Canada and the U.S. Paid per API call." },
    { name: "Auto.dev", url: "https://www.auto.dev/", note: "Vehicle listings API with dealer inventory and pricing. API key required." },
    { name: "VinAudit", url: "https://data.vinaudit.com/car-inventory-api", note: "Car inventory API for dealer listings, pricing and VIN data." },
    { name: "Hermes Data", url: "https://hermesdata.io/listings-data", note: "North American dealer listings, including Canada, through a REST API." },
    { name: "NHTSA vPIC", url: "https://vpic.nhtsa.dot.gov/api/", note: "Free VIN decoder for year, make, model and specs. No live inventory." }
  ];
  var CATALOGUE = [
    {
      id: "truck-f150",
      group: "Vehicles",
      category: "Pickups",
      kind: "Pickup",
      icon: "hammer",
      name: "2026 Ford F-150 XL",
      blurb: "Half-ton work truck with the 2.7L EcoBoost and vinyl floors. Crew cab and 4x4 are available; the estimator and material-run truck.",
      base: 55485,
      dealer: "Advantage Ford",
      dealerCity: "Calgary",
      dealerUrl: "https://www.advantageford.ca/inventory/commercial-calgary-alberta-b1vlp",
      priceLabel: "Advertised from"
    },
    {
      id: "truck-f250",
      group: "Vehicles",
      category: "Pickups",
      kind: "Heavy pickup",
      icon: "hammer",
      name: "2026 Ford F-250 Super Duty XL",
      blurb: "Super Duty with the 6.8L gas V8. Crew cab, 4x4 and an 8-ft box are available; the foreman truck for trailers and material.",
      base: 64034,
      dealer: "Woodridge Ford Fleet",
      dealerCity: "Calgary",
      dealerUrl: "https://www.woodridgefordfleet.com/",
      priceLabel: "Advertised from"
    },
    {
      id: "truck-f350",
      group: "Vehicles",
      category: "Pickups",
      kind: "Heavy pickup",
      icon: "hammer",
      name: "2026 Ford F-350 Super Duty XL",
      blurb: "Single-rear-wheel F-350 work truck. 4x4, gooseneck prep and upfit switches are available for the crew that tows every day.",
      base: 66534,
      dealer: "Metro Ford",
      dealerCity: "Calgary",
      dealerUrl: "https://www.metroford.ca/ford-pro-commercial-vehicles-metro-ford-calgary/",
      priceLabel: "Advertised from"
    },
    {
      id: "truck-f450",
      group: "Vehicles",
      category: "Chassis cab & box trucks",
      kind: "Chassis cab",
      icon: "hammer",
      name: "2026 Ford F-450 Chassis Cab",
      blurb: "Dual-rear-wheel chassis ready for a flat deck, service body or 12-ft dump. The base for a dedicated tear-off truck.",
      base: 71210,
      dealer: "Woodridge Ford Fleet",
      dealerCity: "Calgary",
      dealerUrl: "https://www.woodridgefordfleet.com/",
      priceLabel: "Advertised from"
    },
    {
      id: "truck-transit",
      group: "Vehicles",
      category: "Vans",
      kind: "Cargo van",
      icon: "card",
      name: "2026 Ford Transit Cargo Van T-250",
      blurb: "High-roof cargo van with shelving, a ladder rack and the service crew\u2019s tools. Gas, all-wheel drive available.",
      base: 62995,
      dealer: "Advantage Ford",
      dealerCity: "Calgary",
      dealerUrl: "https://www.advantageford.ca/inventory/commercial-calgary-alberta-b1vlp",
      priceLabel: "Advertised from"
    },
    {
      id: "truck-etransit",
      group: "Vehicles",
      category: "Vans",
      kind: "Electric cargo van",
      icon: "bolt",
      name: "2026 Ford E-Transit Cargo Van",
      blurb: "Battery-electric cargo van for in-town service calls, with a low floor and site-power export.",
      base: 77095,
      dealer: "Woodridge Ford Fleet",
      dealerCity: "Calgary",
      dealerUrl: "https://www.woodridgefordfleet.com/",
      priceLabel: "Advertised from"
    },
    {
      id: "truck-ram1500",
      group: "Vehicles",
      category: "Pickups",
      kind: "Pickup",
      icon: "hammer",
      name: "2026 Ram 1500 Tradesman",
      blurb: "Half-ton Tradesman with the 3.0L Hurricane and vinyl seats. Crew cab and 4x4 are available for sales calls and small material runs.",
      base: 59495,
      dealer: "Big 4 Motors",
      dealerCity: "Calgary",
      dealerUrl: "https://www.big4motors.com/big-4-motors-calgarys-ram-fleet-commercial-vehicle",
      priceLabel: "MSRP from"
    },
    {
      id: "truck-ram2500",
      group: "Vehicles",
      category: "Pickups",
      kind: "Heavy pickup",
      icon: "hammer",
      name: "2026 Ram 2500 Tradesman",
      blurb: "Heavy-duty Tradesman with the 6.4L HEMI and coil rear suspension. Crew cab and 4x4 are available; comfortable on the highway, still a work truck.",
      base: 65945,
      dealer: "Tower Chrysler Dodge Jeep Ram",
      dealerCity: "Calgary",
      dealerUrl: "https://www.towerchrysler.com/new/commercial.html",
      priceLabel: "MSRP from"
    },
    {
      id: "truck-ram3500",
      group: "Vehicles",
      category: "Pickups",
      kind: "Heavy pickup",
      icon: "hammer",
      name: "2026 Ram 3500 Tradesman",
      blurb: "One-ton Tradesman work truck. Dual rear wheels and a factory gooseneck hitch are available for the loaded trailer and the long haul.",
      base: 66945,
      dealer: "Big 4 Motors",
      dealerCity: "Calgary",
      dealerUrl: "https://www.big4motors.com/big-4-motors-calgarys-ram-fleet-commercial-vehicle",
      priceLabel: "MSRP from"
    },
    {
      id: "truck-ram4500",
      group: "Vehicles",
      category: "Chassis cab & box trucks",
      kind: "Chassis cab",
      icon: "hammer",
      name: "2026 Ram 4500 Chassis Cab",
      blurb: "Commercial chassis cab with a 60-in cab-to-axle. Upfit it as a flatbed, dump or service body for the roofing crew.",
      base: 69790,
      dealer: "Tower Chrysler Dodge Jeep Ram",
      dealerCity: "Calgary",
      dealerUrl: "https://www.towerchrysler.com/new/commercial.html",
      priceLabel: "Advertised from"
    },
    {
      id: "truck-promaster",
      group: "Vehicles",
      category: "Vans",
      kind: "Cargo van",
      icon: "card",
      name: "2026 Ram ProMaster 2500 Cargo Van",
      blurb: "Front-wheel-drive high-roof van with a low load floor and wide rear doors. Easy to shelve for service work.",
      base: 58520,
      dealer: "Tower Chrysler Dodge Jeep Ram",
      dealerCity: "Calgary",
      dealerUrl: "https://www.towerchrysler.com/new/commercial.html",
      priceLabel: "MSRP from"
    },
    {
      id: "truck-silverado1500",
      group: "Vehicles",
      category: "Pickups",
      kind: "Pickup",
      icon: "hammer",
      name: "2026 Chevrolet Silverado 1500 WT",
      blurb: "Work Truck with the 2.7L turbo and rubber floors. Crew cab, 4x4 and the trailering package are available for a straightforward crew truck.",
      base: 51799,
      dealer: "Wolfe Chevrolet Buick GMC",
      dealerCity: "Calgary",
      dealerUrl: "https://www.wolfecalgary.com/fleet",
      priceLabel: "MSRP from"
    },
    {
      id: "truck-silverado2500",
      group: "Vehicles",
      category: "Pickups",
      kind: "Heavy pickup",
      icon: "hammer",
      name: "2026 Chevrolet Silverado 2500HD WT",
      blurb: "Heavy-duty Work Truck with the 6.6L gas V8. Crew cab, 4x4, integrated trailer brake and a spray-in bed liner are available.",
      base: 67299,
      dealer: "Lakewood Chevrolet",
      dealerCity: "Edmonton",
      dealerUrl: "https://www.lakewoodchev.com/fleet-commercial/",
      priceLabel: "MSRP from"
    },
    {
      id: "truck-silverado3500",
      group: "Vehicles",
      category: "Pickups",
      kind: "Heavy pickup",
      icon: "hammer",
      name: "2026 Chevrolet Silverado 3500HD WT",
      blurb: "One-ton Work Truck. Dual rear wheels, 4x4 and a gooseneck prep are available, with the payload for a loaded material trailer.",
      base: 66499,
      dealer: "Jack Carter Chevrolet Buick GMC",
      dealerCity: "Calgary",
      dealerUrl: "https://www.jackcarterchev.ca/fleet/",
      priceLabel: "MSRP from"
    },
    {
      id: "truck-sierra1500",
      group: "Vehicles",
      category: "Pickups",
      kind: "Pickup",
      icon: "hammer",
      name: "2026 GMC Sierra 1500 Pro",
      blurb: "Pro trim with the 2.7L turbo. Crew cab and 4x4 are available, with a more comfortable cab for estimators.",
      base: 52799,
      dealer: "Shaw Fleet",
      dealerCity: "Calgary",
      dealerUrl: "https://shawfleet.com/inventory",
      priceLabel: "MSRP from"
    },
    {
      id: "truck-tundra",
      group: "Vehicles",
      category: "Pickups",
      kind: "Pickup",
      icon: "hammer",
      name: "2026 Toyota Tundra",
      blurb: "Full-size Tundra with the twin-turbo V6 and composite bed. SR5 CrewMax 4x4 is available; the low-maintenance option.",
      base: 57469,
      dealer: "Country Hills Toyota",
      dealerCity: "Calgary",
      dealerUrl: "https://www.chtoyota.com/new/inventory/Toyota-Tundra.html",
      priceLabel: "Advertised from"
    },
    {
      id: "truck-sprinter",
      group: "Vehicles",
      category: "Vans",
      kind: "Cargo van",
      icon: "card",
      name: "2026 Mercedes-Benz Sprinter 2500 Cargo Van",
      blurb: "High-roof Sprinter with a 144-in wheelbase and diesel torque. The premium van for a two-person service crew.",
      base: 68165,
      dealer: "Mercedes-Benz Downtown Calgary",
      dealerCity: "Calgary",
      dealerUrl: "https://www.mercedes-benz-downtowncalgary.ca/new/commercial.html",
      priceLabel: "MSRP from"
    },
    {
      id: "truck-npr",
      group: "Vehicles",
      category: "Chassis cab & box trucks",
      kind: "Box truck",
      icon: "pin",
      name: "2024 Isuzu NPR-HD Box Truck",
      blurb: "Low-cab-forward truck with a 14\u201316 ft box, automatic and a tight turning circle. Built for city deliveries.",
      base: 82382,
      condition: "New \xB7 1 km",
      dealer: "Shaw Isuzu",
      dealerCity: "Calgary",
      dealerUrl: "https://shawisuzu.com/inventory",
      priceLabel: "Cash sale price"
    },
    {
      id: "truck-ftr",
      group: "Vehicles",
      category: "Chassis cab & box trucks",
      kind: "Box truck",
      icon: "pin",
      name: "2020 Isuzu FTR 24-ft Cube Van",
      blurb: "Used FTR with a 24-ft refrigerated cube, air-ride seat and 134,525 km. A ready-to-work delivery truck.",
      base: 76995,
      condition: "Used \xB7 134,525 km",
      dealer: "Shaw Isuzu",
      dealerCity: "Calgary",
      dealerUrl: "https://shawisuzu.com/inventory",
      priceLabel: "Cash sale price"
    },
    {
      id: "truck-m2",
      group: "Vehicles",
      category: "Chassis cab & box trucks",
      kind: "Box truck",
      icon: "pin",
      name: "2022 Freightliner M2 106 26-ft Box Truck",
      blurb: "Used M2 106 with a 26-ft freight van, liftgate and 183,902 km. For shingles, siding and large deliveries.",
      base: 69900,
      condition: "Used \xB7 183,902 km",
      dealer: "Calmont Leasing",
      dealerCity: "Edmonton",
      dealerUrl: "https://www.calmontleasing.ca/inventory",
      priceLabel: "Advertised price"
    }
  ];
  var priceFor = (item, qty = 1) => round2(item.base * Math.max(1, Number(qty) || 1));
  var itemById = (id) => CATALOGUE.find((i) => i.id === id);
  var unitOf = (item) => item.unit || "unit";
  var companyFunds = () => Number(get().store?.funds || 0);
  var moneyTile = (label, value, note, tone = "tiger") => `
  <div class="card">
    <div class="eyebrow">${esc(label)}</div>
    <div class="ts-num" style="font-size:36.6px;margin:6px 0 2px;color:${tone === "ok" ? "var(--ok)" : "var(--tiger)"}">${value}</div>
    <div class="tiny dim">${note}</div>
  </div>`;
  function index16() {
    const s2 = get();
    const store = s2.store || { funds: 0, owned: [] };
    const owned = Array.isArray(store.owned) ? store.owned : [];
    const invested = round2(owned.reduce((n4, o) => n4 + (Number(o.price) || 0), 0));
    const dealers = new Set(CATALOGUE.map((i) => i.dealer)).size;
    const shelves = [...new Set(CATALOGUE.map((i) => i.category || "Work vehicles"))];
    const onShelf = (shelf) => CATALOGUE.filter((i) => (i.category || "Work vehicles") === shelf);
    const card = (item) => {
      const unitPrice = priceFor(item, 1);
      return `<div class="card">
      <div class="between">
        <div class="flex gap10" style="align-items:center">
          <span style="display:grid;place-items:center;width:34px;height:34px;border-radius:10px;background:var(--panel-3);color:var(--tiger)">${icon(item.icon || "hammer")}</span>
          <div><div style="font-weight:700">${esc(item.name)}</div><div class="tiny dim">${esc(item.dealer)} \xB7 ${esc(item.dealerCity)}</div></div>
        </div>
        ${badge(item.kind || "Vehicle", "muted")}
      </div>
      <div class="small muted mt10">${esc(item.blurb)}</div>
      <div class="between mt14" style="align-items:flex-end">
        <div><div class="tiny dim">${esc(item.priceLabel || "Advertised from")} \xB7 before GST</div>
          <div class="num" style="font-size:27px;font-weight:700;color:var(--tiger)">${money(unitPrice)}</div></div>
        ${item.condition ? `<div class="tiny dim" style="text-align:right">${esc(item.condition)}</div>` : ""}
      </div>
      <div class="btn-row mt12">
        <button class="btn primary sm" data-action="store-buy" data-id="${item.id}">${icon("card")}Buy</button>
        <a class="btn ghost sm" href="${esc(item.dealerUrl)}" target="_blank" rel="noopener">${icon("pin")}Dealer inventory</a>
      </div>
      <div class="tiny dim mt8">Confirm availability, upfit and final price with the dealer.</div>
    </div>`;
    };
    return {
      title: "Vehicle catalogue",
      eyebrow: "Tiger Striped",
      html: `
      <div class="page-head">
        <div><h1>Vehicle catalogue</h1><div class="lede">Real work vehicles from Alberta dealerships: pickups, cargo vans, chassis cabs and box trucks. Prices are dealer-advertised starting prices before GST, and each card opens the dealer\u2019s live commercial inventory.</div></div>
        <div class="actions"><a class="btn ghost" href="#/assets">${icon("chart")}Assets</a></div>
      </div>

      <div class="grid g3 mb18">
        ${moneyTile("Tiger Striped money", money(companyFunds()), "Grows with bid fees, subscriptions and job profit \xB7 spend it here")}
        ${moneyTile("Invested in assets", money(invested), `${owned.length} purchase${owned.length === 1 ? "" : "s"} on file`, "ok")}
        ${moneyTile("Dealers listed", numFmt(dealers), `${CATALOGUE.length} vehicles \xB7 Alberta`)}
      </div>

      ${phoneDeck(CATALOGUE.map((item) => ({
        tags: `${badge(item.kind || "Vehicle", "muted")}${badge(item.category || "Work vehicles", "tiger")}`,
        title: esc(item.name),
        sub: `${esc(item.dealer)} \xB7 ${esc(item.dealerCity)}`,
        value: money(priceFor(item, 1)),
        valueKey: item.priceLabel || "Advertised from",
        meta: item.condition ? esc(item.condition) : "Before GST",
        metaKey: "Condition",
        cta: "Buy",
        action: "store-buy",
        id: item.id
      })), "Swipe for the next vehicle")}

      <div class="note mb18">${icon("alert")} <b>Real dealers, real prices.</b> The models, prices and dealer links are real. The buy button records the vehicle in Tiger Striped\u2019s asset register and takes the price out of company money; it does not place an order. Dealer inventory and prices change, so confirm before buying.</div>

      ${shelves.map((shelf) => `
        <div class="between mt18 mb10">
          <h2 style="margin:0">${esc(shelf)}</h2>
          <span class="tiny dim">${onShelf(shelf).length} listed \xB7 Alberta dealers</span>
        </div>
        <div class="grid g3">${onShelf(shelf).map(card).join("")}</div>
      `).join("")}

      <div class="card mt18">
        <div class="card-head"><h3>Dealer inventory APIs</h3><div class="right">${badge("For live prices", "muted")}</div></div>
        <div class="small muted">Dealer websites do not publish open inventory APIs. If you want this catalogue to pull live listings and prices automatically, these services provide dealer inventory data and API keys.</div>
        <div class="mt12">
          ${API_SOURCES.map((source) => `<div class="between" style="padding:11px 0;border-top:1px solid rgba(255,255,255,.08);gap:14px;align-items:flex-start">
            <div><b>${esc(source.name)}</b><div class="tiny dim">${esc(source.note)}</div></div>
            <a class="btn ghost sm" href="${esc(source.url)}" target="_blank" rel="noopener">${icon("send")}Open API</a>
          </div>`).join("")}
        </div>
        <div class="tiny dim mt10">The dealer links above are the real places to check stock. The API services are optional and require your own account and key.</div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Purchases</h3><div class="right">${badge(`${owned.length} owned`, owned.length ? "viking" : "muted")}</div></div>
        ${owned.length ? `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Vehicle</th><th>Dealer</th><th class="r">Price</th><th class="r">Date</th></tr></thead><tbody>
          ${owned.slice(0, 20).map((o) => `<tr><td class="small">${esc(o.name)}<div class="tiny dim">${esc(o.group || "Vehicles")}</div></td><td class="small">${esc(o.dealer || o.city || "\u2014")}</td><td class="r num">${money(o.price)}</td><td class="r small dim">${fmtDate(o.at)}</td></tr>`).join("")}
        </tbody></table></div>` : `<div class="small muted">Nothing bought yet. Pick a vehicle above and it will be listed here with the dealer and what Tiger Striped paid.</div>`}
        <div class="tiny dim mt10">Purchases post to the books: the amount leaves company money, appears in the audit trail and is recorded as a business transaction.</div>
      </div>
    `
    };
  }
  function assets() {
    const s2 = get();
    const store = s2.store || { funds: 0, owned: [] };
    const owned = Array.isArray(store.owned) ? store.owned : [];
    const total = round2(owned.reduce((n4, o) => n4 + (Number(o.price) || 0), 0));
    const byGroup = (g) => owned.filter((o) => (o.group || "Equipment") === g);
    const valueOf = (rows) => round2(rows.reduce((n4, o) => n4 + (Number(o.price) || 0), 0));
    const acres = owned.filter((o) => o.unit === "acre").reduce((n4, o) => n4 + (Number(o.qty) || 0), 0);
    const equipment = [...byGroup("Vehicles"), ...byGroup("Equipment")];
    const land = byGroup("Land");
    const facilities = [...byGroup("Facilities"), ...byGroup("Residential"), ...byGroup("Commercial")];
    reconcile();
    const bs = balanceSheet();
    const depTotal = round2(owned.reduce((n4, o) => n4 + depreciationOf(o), 0));
    const bookTotal = round2(total - depTotal);
    const tied = Math.abs(bs.bookValue - bookTotal) < 0.01;
    const cityTotals = Object.entries(owned.reduce((m, o) => {
      const city = o.city || "Alberta";
      m[city] = m[city] || { value: 0, items: 0 };
      m[city].value += Number(o.price) || 0;
      m[city].items += 1;
      return m;
    }, {})).sort((a, b) => b[1].value - a[1].value);
    const rowsFor = (list2) => `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Asset</th><th>Where it sits</th><th class="r">Qty</th><th class="r">Paid</th><th class="r">Depreciation / mo</th><th class="r">Book value</th><th class="r">Acquired</th></tr></thead><tbody>
    ${list2.map((o) => `<tr>
      <td class="small"><b>${esc(o.name)}</b><div class="tiny dim">${esc(o.group || "Vehicles")}${o.dealer ? ` \xB7 ${esc(o.dealer)}` : o.itemId ? ` \xB7 ${esc(o.itemId)}` : ""}</div></td>
      <td class="small">${esc(o.city)}, AB</td>
      <td class="r num">${numFmt(o.qty)} ${esc(o.unit === "acre" ? o.qty === 1 ? "acre" : "acres" : o.qty === 1 ? "unit" : "units")}</td>
      <td class="r num">${money(o.price)}</td>
      <td class="r num">${assetKind(o) === "land" ? '<span class="tiny dim">Land \u2014 none</span>' : money(monthlyDep(o))}</td>
      <td class="r num">${money(bookValueOf(o))}</td>
      <td class="r small dim">${fmtDate(o.at)}</td>
    </tr>`).join("")}
  </tbody></table></div>`;
    return {
      title: "Assets",
      eyebrow: "Tiger Striped",
      html: `
      <div class="page-head">
        <div><h1>Assets</h1><div class="lede">Everything Tiger Striped owns \u2014 the work trucks, vans and equipment in the fleet, plus any legacy property still on the books \u2014 at cost, less the depreciation booked so far, with the net book value and where each one sits.</div></div>
        <div class="actions"><a class="btn primary" href="#/catalogue">${icon("card")}Vehicle catalogue</a></div>
      </div>

      <div class="grid g3 mb18">
        ${moneyTile("Asset cost", money(total), `${owned.length} purchase${owned.length === 1 ? "" : "s"} on the books`, "ok")}
        ${moneyTile("Depreciation to date", money(depTotal), "charged monthly through the P&L")}
        ${moneyTile("Net book value", money(bookTotal), `${equipment.length} vehicle or machine \xB7 ${numFmt(acres)} acre${acres === 1 ? "" : "s"} \xB7 ${facilities.length} propert${facilities.length === 1 ? "y" : "ies"}`, "ok")}
      </div>

      ${owned.length ? `
      <div class="grid g-2-1 mb18">
        <div class="card">
          <div class="card-head"><h3>Where the assets sit</h3><div class="right">${badge(`${cityTotals.length} ${cityTotals.length === 1 ? "city" : "cities"}`, "viking")}</div></div>
          ${cityTotals.map(([city, v]) => `<div class="between" style="padding:9px 0;border-top:1px solid rgba(255,255,255,.08)"><div class="flex gap8" style="align-items:center">${icon("pin")}<b>${esc(city)}</b><span class="tiny dim">${v.items} item${v.items === 1 ? "" : "s"}</span></div><div class="num" style="font-weight:700">${money(v.value)}</div></div>`).join("")}
        </div>
        <div class="card">
          <div class="card-head"><h3>At a glance</h3></div>
          <div class="receipt">
            ${kv("Vehicles & equipment", `${equipment.length} \xB7 ${money(valueOf(equipment))}`)}
            ${kv("Land", `${numFmt(acres)} acre${acres === 1 ? "" : "s"} \xB7 ${money(valueOf(land))}`)}
            ${kv("Houses, condos & buildings", `${facilities.length} \xB7 ${money(valueOf(facilities))}`)}
            ${kv("Cost", money(total))}
            ${kv("Depreciation", `\u2212${money(depTotal)}`)}
            ${kv("Net book value", `<b style="color:var(--tiger)">${money(bookTotal)}</b>`)}
            ${kv("On the books", `${money(bs.bookValue)} ${tied ? "\xB7 ties" : "\xB7 check the ledger"}`)}
            ${kv("Company money left", money(Number(store.funds) || 0))}
            ${kv("Money in", "Bid fees \xB7 subscriptions \xB7 job profit")}
          </div>
          <div class="tiny dim mt10">Straight-line to the month: land is never depreciated, trucks and vans run seven years, other equipment five and buildings twenty-five. Each month's charge posts to 6350 Depreciation against accumulated depreciation (1490 buildings, 1590 equipment), so the balance sheet shows cost less depreciation while the P&amp;L carries the expense.</div>
        </div>
      </div>

      <div class="card mb18">
        <div class="card-head"><h3>Vehicles &amp; equipment</h3><div class="right">${badge(`${equipment.length} owned`, equipment.length ? "viking" : "muted")}</div></div>
        ${equipment.length ? rowsFor(equipment) : '<div class="small muted">No vehicles bought yet. The catalogue has real pickups, cargo vans, chassis cabs and box trucks from Alberta dealers.</div>'}
      </div>

      <div class="card mb18">
        <div class="card-head"><h3>Land</h3><div class="right">${badge(`${numFmt(acres)} acres`, land.length ? "viking" : "muted")}</div></div>
        ${land.length ? rowsFor(land) : '<div class="small muted">No land owned yet. Legacy land purchases would appear here.</div>'}
      </div>

      <div class="card">
        <div class="card-head"><h3>Houses, condos &amp; buildings</h3><div class="right">${badge(`${facilities.length} owned`, facilities.length ? "viking" : "muted")}</div></div>
        ${facilities.length ? rowsFor(facilities) : '<div class="small muted">No property owned yet. Legacy property purchases would appear here.</div>'}
      </div>` : `<div class="card">${`<h3>Nothing on the books yet</h3><p class="small muted mt6">Tiger Striped has not bought any vehicles or equipment. Everything bought in the vehicle catalogue appears here with its dealer and what was paid.</p><a class="btn primary sm mt12" href="#/catalogue">${icon("card")}Open the vehicle catalogue</a>`}</div>`}

      <div class="note mt18">Asset purchases are recorded in the office books and come out of Tiger Striped's company money. Titles and registrations are handled with the dealer.</div>
    `
    };
  }
  var handlers12 = {
    "store-buy": (id) => {
      const item = itemById(id);
      if (!item) return;
      const city = item.dealerCity || "Calgary";
      const qty = 1;
      const base = priceFor(item, qty);
      const gst = round2(base * 0.05);
      const total = round2(base + gst);
      const funds = companyFunds();
      const after = round2(funds - total);
      openModal({
        title: `Buy ${item.name}`,
        subtitle: `${item.dealer} \xB7 ${city}, Alberta`,
        submitLabel: `Buy now \xB7 ${money(total)}`,
        action: "store-buy-submit",
        body: `<div class="between"><div><div class="eyebrow">${esc(item.group)}</div><div style="font-weight:700;font-size:21.9px">${esc(item.name)}</div><div class="tiny dim">${esc(item.dealer)} \xB7 ${esc(city)}, Alberta</div></div><div class="right">${badge(item.kind || "Vehicle", "viking")}</div></div>
        <div class="receipt mt14">
          ${kv("Vehicle", esc(item.name))}
          ${kv("Dealer", `${esc(item.dealer)} \xB7 ${esc(city)}`)}
          ${kv("Advertised price", `${money(base)}${item.priceLabel ? ` \xB7 ${esc(item.priceLabel.toLowerCase())}` : ""} \xB7 before GST`)}
          ${kv("GST (5%)", money(gst))}
          ${kv("Total including GST", `<b style="color:var(--tiger)">${money(total)}</b>`)}
          ${kv("Tiger Striped money", money(funds))}
          ${kv("After purchase", `<span style="color:${after < 0 ? "var(--bad)" : "var(--ok)"}">${money(after)}</span>`)}
        </div>
        <div class="note">${after < 0 ? `Tiger Striped does not have ${money(total)} available (including GST). Pick a less expensive vehicle.` : `This comes out of Tiger Striped's company money immediately, including ${money(gst)} GST, and is recorded in the audit trail as a vehicle purchase. It does not place an order with the dealer.`}</div>
        <input type="hidden" id="store-item-id" value="${esc(item.id)}">`
      });
    },
    "store-buy-submit": () => {
      const s2 = get();
      s2.store = s2.store || { funds: 0, owned: [] };
      const item = itemById(val("store-item-id"));
      if (!item) return closeModal();
      const city = item.dealerCity || "Calgary";
      const base = priceFor(item, 1);
      const gst = round2(base * 0.05);
      const total = round2(base + gst);
      if (total > Number(s2.store.funds || 0)) {
        closeModal();
        return toast("Not enough funds", `${item.name} from ${item.dealer} costs ${money(total)} including GST \xB7 Tiger Striped has ${money(s2.store.funds || 0)}.`, "warn");
      }
      s2.store.funds = round2(Number(s2.store.funds || 0) - total);
      s2.store.owned = Array.isArray(s2.store.owned) ? s2.store.owned : [];
      s2.store.owned.unshift({
        id: uid("AST"),
        itemId: item.id,
        name: item.name,
        group: item.group,
        icon: item.icon,
        city,
        qty: 1,
        unit: unitOf(item),
        price: total,
        base,
        gst,
        at: (/* @__PURE__ */ new Date()).toISOString(),
        dealer: item.dealer,
        dealerUrl: item.dealerUrl
      });
      addTransaction({
        accountId: "acc-chequing",
        merchant: `Tiger Striped \u2014 ${item.name}`,
        category: "Vehicles",
        amount: -total,
        channel: "transfer",
        status: "posted",
        note: `${item.dealer} \xB7 ${city}, AB \xB7 vehicle purchase \xB7 ${money(base)} + ${money(gst)} GST`
      });
      addAudit({ action: "Vehicle purchased", subject: item.name, outcome: `${item.dealer} \xB7 ${city} \xB7 ${money(base)} + ${money(gst)} GST = ${money(total)} from company funds` });
      addAlert({ tone: "ok", title: "Vehicle purchase recorded", body: `${item.name} from ${item.dealer} for ${money(total)} including ${money(gst)} GST. ${money(s2.store.funds)} left in Tiger Striped money.`, icon: "card", link: "#/catalogue" });
      save();
      closeModal();
      toast("Purchase recorded", `${item.name} \xB7 ${item.dealer} \xB7 ${money(total)}`, "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    }
  };

