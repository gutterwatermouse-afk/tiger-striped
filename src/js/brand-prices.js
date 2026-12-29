  // files/js/brand-prices.js
  var parse = (rows) => rows;
  var SHELVES = {
    roofing: parse([
      [/^BP\b/i, 0.94, "Value"],
      [/^IKO\b/i, 0.98, "Value"],
      [/^GAF\b/i, 1.02, "Standard"],
      [/^CertainTeed\b/i, 1.05, "Standard"],
      [/^Owens Corning\b/i, 1.09, "Premium"],
      [/^Malarkey\b/i, 1.16, "Premium"]
    ]),
    siding: parse([
      [/^Gentek\b/i, 0.94, "Builder"],
      [/^Royal\b/i, 1.02, "Standard"],
      [/^Kaycan\b/i, 1.05, "Standard"],
      [/^CertainTeed\b/i, 1.14, "Premium"],
      [/^Ply Gem\b/i, 1.24, "Insulated"],
      [/^Vinylbilt\b/i, 1.28, "Insulated"],
      [/^Mitten\b/i, 1.34, "Insulated"]
    ]),
    stone: parse([
      [/^Ledgestone\b/i, 0.95, "Value"],
      [/^Country ledge\b/i, 0.97, "Standard"],
      [/^Dressed fieldstone\b/i, 1.04, "Standard"],
      [/^Stacked stone\b/i, 1.07, "Premium"],
      [/^Cobble\b/i, 1, "Standard"],
      [/^Dressed ashlar\b/i, 1.1, "Premium"],
      [/^Cut stone panels\b/i, 0.92, "Value"],
      [/^Thin granite\b/i, 1.18, "Premium"],
      [/^Thin limestone\b/i, 1.22, "Premium"],
      [/^Thin quartzite\b/i, 1.28, "Premium"]
    ]),
    solar: parse([
      [/^Thornova\b/i, 0.95, "Value"],
      [/^Canadian Solar\b/i, 0.98, "Value"],
      [/^Jinko\b/i, 1.02, "Standard"],
      [/^LONGi\b/i, 1.05, "Standard"],
      [/^Q CELLS\b/i, 1.12, "Premium"],
      [/^REC\b/i, 1.2, "Premium"]
    ]),
    hvac: parse([
      [/^Goodman\b/i, 0.92, "Value"],
      [/^Napoleon\b/i, 0.95, "Value"],
      [/^Daikin\b/i, 1, "Standard"],
      [/^Lennox\b/i, 1, "Standard"],
      [/^Carrier\b/i, 1.08, "Premium"],
      [/^Trane\b/i, 1.12, "Premium"],
      [/^Bosch\b/i, 1.15, "Premium"],
      [/^Mitsubishi\b/i, 1.22, "Premium"]
    ]),
    electrical: parse([
      [/^100 A service · Square D\b/i, 0.92, "Value"],
      [/Square D\b/i, 1, "Standard"],
      [/^200 A service · Siemens\b/i, 1, "Standard"],
      [/Eaton\b/i, 1.02, "Standard"],
      [/Schneider/i, 1.05, "Premium"],
      [/Leviton/i, 1.08, "Premium"]
    ]),
    plumbing: parse([
      [/existing heater reconnected/i, 0.96, "Value"],
      [/Uponor/i, 1, "Standard"],
      [/Copper/i, 1.22, "Premium"],
      [/Rheem/i, 1.14, "Premium"],
      [/Navien/i, 1.18, "Premium"]
    ]),
    steam: parse([
      [/^High-efficiency boiler replacement/i, 0.94, "Value"],
      [/^IBC\b/i, 1, "Standard"],
      [/^Weil-McLain\b/i, 1.02, "Standard"],
      [/^Viessmann\b/i, 1.12, "Premium"],
      [/^Lochinvar\b/i, 1.08, "Premium"],
      [/^Navien\b/i, 1.05, "Premium"],
      [/^Victaulic\b/i, 0.96, "Commercial"]
    ]),
    carpentry: parse([
      [/Steel stud/i, 0.94, "Value"],
      [/^SPF stud\b/i, 0.96, "Value"],
      [/SPF #2 & Btr/i, 1, "Standard"],
      [/Trex/i, 1.24, "Premium"],
      [/Glulam/i, 1.3, "Premium"]
    ]),
    drywall: parse([
      [/^Standard 1\/2/i, 1, "Standard"],
      [/^Basement development/i, 0.97, "Value"],
      [/^Patch and repair/i, 1.02, "Value"],
      [/^5\/8.*Type X|^CGC Type X/i, 1.06, "Premium"],
      [/M2Tech/i, 1.03, "Standard"],
      [/^Level 5/i, 1.08, "Premium"],
      [/^Ceiling-heavy/i, 1.06, "Premium"],
      [/QuietRock/i, 1.9, "Premium"]
    ]),
    welding: parse([
      [/^Mobile repair/i, 0.95, "Value"],
      [/^Custom fabrication/i, 1, "Value"],
      [/CSA W59/i, 1, "Standard"],
      [/^Ornamental/i, 1.02, "Standard"],
      [/CSA W47\.2/i, 1.1, "Premium"],
      [/ASME IX/i, 1.12, "Premium"],
      [/^316L|Stainless/i, 1.35, "Premium"]
    ]),
    windows: parse([
      [/^Gentek\b/i, 0.94, "Builder"],
      [/^Ply Gem\b/i, 0.98, "Builder"],
      [/^All Weather Windows\b/i, 1.02, "Standard"],
      [/^Lux Windows\b/i, 1.06, "Standard"],
      [/^Masonite\b/i, 1, "Standard"],
      [/^Durabuilt\b/i, 1.1, "Premium"],
      [/^JELD-WEN\b/i, 1.14, "Premium"],
      [/^Therma-Tru\b/i, 1.18, "Premium"],
      [/^Pella\b/i, 1.24, "Premium"],
      [/^Marvin\b/i, 1.34, "Premium"]
    ]),
    eavestrough: parse([
      [/^5" vinyl/i, 0.88, "Builder"],
      [/^5" seamless aluminum · \.027/i, 0.95, "Builder"],
      [/^5" seamless aluminum/i, 1, "Standard"],
      [/^6" seamless aluminum/i, 1.05, "Standard"],
      [/^5" half-round/i, 1.03, "Standard"],
      [/^5" pre-painted steel/i, 1.08, "Premium"],
      [/^6" pre-painted steel/i, 1.12, "Premium"],
      [/^6" copper/i, 1.45, "Premium"]
    ]),
    painting: parse([
      [/^Basement/i, 0.9, "Builder"],
      [/^Interior ceilings/i, 0.94, "Value"],
      [/^Interior walls/i, 1, "Standard"],
      [/^New drywall/i, 1.04, "Standard"],
      [/^Exterior siding/i, 1.08, "Standard"],
      [/^Interior trim/i, 1.14, "Premium"],
      [/^Exterior stucco/i, 1.16, "Premium"]
    ]),
    insulation: parse([
      [/^Blown fibreglass/i, 0.95, "Value"],
      [/^Blown cellulose/i, 1, "Standard"],
      [/^Dense-pack/i, 1.04, "Standard"],
      [/^Garage ceiling/i, 0.96, "Builder"],
      [/^Removal/i, 1.08, "Standard"],
      [/^Closed-cell/i, 1.15, "Premium"]
    ]),
    concrete: parse([
      [/^Garage pad/i, 0.94, "Builder"],
      [/^Broom-finish/i, 1, "Standard"],
      [/^Sidewalk/i, 1.04, "Standard"],
      [/^Footings/i, 1.06, "Standard"],
      [/^Exposed aggregate/i, 1.1, "Premium"],
      [/^Stamped/i, 1.18, "Premium"]
    ])
  };
  var PRIME_LINES = {
    roofing: ["shingle"],
    siding: ["sidingPanel"],
    stone: ["stoneVeneer"],
    solar: ["solarPanel"],
    hvac: ["hvacFurnace", "hvacAirHandler", "hvacCoil", "hvacCondenser", "hvacHeatPump"],
    electrical: ["elecPanel", "elecBreakers"],
    plumbing: ["plumbHeater", "plumbHeaterElectric", "plumbTankless", "plumbHeatPump"],
    steam: ["steamBoiler", "steamSteamBoiler", "steamIndirect"],
    carpentry: ["carpStud26", "carpStud24", "carpSteelStud", "carpLvl", "carpPsl", "carpGlulam", "carpClt", "carpDeckBoard"],
    drywall: ["dryBoard12", "dryBoard58", "dryBoardMR", "dryBoardSound"],
    welding: ["weldSteel", "weldPipe", "weldAlu", "weldStainless"],
    windows: ["windowUnit"],
    eavestrough: ["eavCoil"],
    painting: ["paintFinish", "paintPrimer"],
    insulation: ["insMaterial"],
    concrete: ["conMix"]
  };
  var tierFor = (trade, product) => {
    const rows = SHELVES[trade] || [];
    const hit = rows.find(([match]) => match.test(String(product || "")));
    return hit || null;
  };
  var CLASS_4_FACTOR = 1.15;
  var shingleClassOf = (product) => Number(/Class\s*(\d)/i.exec(String(product || ""))?.[1] || 3);
  var roofFinishBrandTier = (product) => {
    if (typeof ROOF_FINISH_BRANDS === "undefined") return null;
    for (const list of Object.values(ROOF_FINISH_BRANDS)) {
      const hit = list.find((b) => b.value === String(product || ""));
      if (hit) return hit.tier;
    }
    return null;
  };
  var brandFactor = (trade, product) => {
    if (trade === "roofing" && typeof roofFinishBrandFactor === "function") {
      const finishFactor = roofFinishBrandFactor(product);
      if (finishFactor != null) return finishFactor;
    }
    const hit = tierFor(trade, product);
    const base = hit ? hit[1] : 1;
    if (trade !== "roofing") return base;
    return /Class\s*\d/i.test(String(product || "")) && shingleClassOf(product) >= 4 ? base * CLASS_4_FACTOR : base;
  };
  var brandTier = (trade, product) => {
    if (trade === "roofing") {
      const named = roofFinishBrandTier(product);
      if (named) return named;
    }
    return tierFor(trade, product) ? tierFor(trade, product)[2] : "Standard";
  };
  var brandNote = (trade, product) => {
    const f = brandFactor(trade, product);
    const pct3 = Math.round((f - 1) * 100);
    const hasClass = /Class\s*\d/i.test(String(product || ""));
    const tier = trade === "roofing" && hasClass ? `Class ${shingleClassOf(product)} ${brandTier(trade, product)}` : brandTier(trade, product);
    if (Math.abs(pct3) < 1) return `${tier} \xB7 base material price`;
    return `${tier} \xB7 ${pct3 > 0 ? "+" : "\u2212"}${Math.abs(pct3)}% material`;
  };
  var applyBrandPricing = (trade, product, lines = []) => {
    const ids = PRIME_LINES[trade] || [];
    const factor = brandFactor(trade, product);
    if (factor === 1) return lines;
    return lines.map((line2) => ids.includes(line2.id) ? { ...line2, cost: Math.round(Number(line2.cost) * factor * 100) / 100 } : line2);
  };

