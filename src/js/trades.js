  // files/js/trades.js
  var SIDING_PRODUCTS = [
    { label: 'Gentek \xB7 Canadian Select \xB7 double 4" \xB7 0.040"', brand: "Gentek", profile: 'double 4"', mil: '0.040"', rate: 620, tier: "Builder" },
    { label: 'Gentek \xB7 Canadian Select \xB7 double 5" \xB7 0.040"', brand: "Gentek", profile: 'double 5"', mil: '0.040"', rate: 640, tier: "Builder" },
    { label: 'Royal Building Products \xB7 double 4" \xB7 0.042"', brand: "Royal", profile: 'double 4"', mil: '0.042"', rate: 690, tier: "Standard" },
    { label: 'Kaycan \xB7 double 5" \xB7 0.044"', brand: "Kaycan", profile: 'double 5"', mil: '0.044"', rate: 745, tier: "Standard" },
    { label: 'CertainTeed \xB7 Monogram 46 \xB7 double 5" \xB7 0.046"', brand: "CertainTeed", profile: 'double 5"', mil: '0.046"', rate: 840, tier: "Premium" },
    { label: 'CertainTeed \xB7 Cedar Impressions \xB7 shake \xB7 0.044"', brand: "CertainTeed", profile: "shake", mil: '0.044"', rate: 960, tier: "Premium" },
    { label: 'Royal \xB7 Board & Batten \xB7 0.044"', brand: "Royal", profile: "board & batten", mil: '0.044"', rate: 905, tier: "Premium" },
    { label: 'Vinylbilt \xB7 insulated \xB7 double 5" \xB7 R-2.5', brand: "Vinylbilt", profile: 'double 5" insulated', mil: '0.044"', rate: 1180, tier: "Insulated" },
    { label: 'Ply Gem \xB7 insulated \xB7 double 4" \xB7 R-3.0', brand: "Ply Gem", profile: 'double 4" insulated', mil: '0.046"', rate: 1240, tier: "Insulated" },
    { label: "Mitten \xB7 insulated \xB7 board & batten \xB7 R-4.0", brand: "Mitten", profile: "board & batten insulated", mil: '0.046"', rate: 1350, tier: "Insulated" }
  ];
  var SIDING_STYLES = [
    { id: "lap", label: "Horizontal lap", waste: 0.1 },
    { id: "batt", label: "Board & batten", waste: 0.12 },
    { id: "shake", label: "Shake / scallop", waste: 0.15 }
  ];
  var STONE_PRODUCTS = [
    { label: "Ledgestone \xB7 manufactured \xB7 flat", kind: "manufactured", rate: 37 },
    { label: "Country ledge \xB7 manufactured \xB7 textured", kind: "manufactured", rate: 39 },
    { label: "Dressed fieldstone \xB7 manufactured", kind: "manufactured", rate: 41 },
    { label: "Stacked stone \xB7 manufactured \xB7 dry-stack", kind: "manufactured", rate: 43 },
    { label: "Cobble / tumbled \xB7 manufactured", kind: "manufactured", rate: 40 },
    { label: "Dressed ashlar / limestone look \xB7 cast", kind: "cast", rate: 44 },
    { label: "Cut stone panels \xB7 pre-mortared system", kind: "panel", rate: 39 },
    { label: "Thin granite \xB7 natural veneer", kind: "natural", rate: 63 },
    { label: "Thin limestone \xB7 natural veneer", kind: "natural", rate: 64 },
    { label: "Thin quartzite \xB7 natural veneer", kind: "natural", rate: 66 }
  ];
  var SIDING_PANEL_COST = { Builder: 168, Standard: 205, Premium: 252, Insulated: 332 };
  var SIDING_MATERIALS = [
    { id: "sidingPanel", label: "Vinyl siding panels", unit: "carton (2 squares)", cost: 205, basis: "2 squares per carton \xB7 1 carton per 200 sq ft, cost follows the product line" },
    { id: "sidingStarter", label: "Starter strip", unit: `12'6" piece`, cost: 14.5, basis: "1 LF per 10 sq ft of wall \xB7 12.5 LF per piece" },
    { id: "sidingJ", label: "J-channel", unit: `12'6" piece`, cost: 12.5, basis: "Openings, roof line and soffit returns \xB7 1 LF per 20 sq ft" },
    { id: "sidingCorner", label: "Outside corner post", unit: "10 ft piece", cost: 38, basis: "One per outside corner \xB7 1 per 400 sq ft of wall" },
    { id: "sidingCornerIn", label: "Inside corner post", unit: "10 ft piece", cost: 34, basis: "One per inside corner \xB7 1 per 900 sq ft" },
    { id: "sidingSoffit", label: "Soffit panels (vented)", unit: "16 sq ft panel", cost: 26, basis: "Eaves, 60% of the soffit area \xB7 soffit \u2248 12% of wall area" },
    { id: "sidingSoffitSolid", label: "Soffit panels (solid)", unit: "16 sq ft panel", cost: 24, basis: "Porches and gable overhangs, 40% of the soffit area" },
    { id: "sidingFascia", label: "Fascia cover", unit: `12'6" piece`, cost: 24, basis: "Eave length \xB7 1 LF per 10 sq ft of wall" },
    { id: "sidingFtrim", label: "F-trim / fascia receiver", unit: `12'6" piece`, cost: 18, basis: "One piece per two fascia pieces" },
    { id: "sidingWrap", label: "House wrap", unit: "roll (1,350 sq ft)", cost: 148, basis: "1 roll per 10 squares with laps" },
    { id: "sidingNails", label: 'Siding nails (1-1/4" galv.)', unit: "box (1,600)", cost: 39, basis: "1 box per 4 squares \xB7 1,600 nails" },
    { id: "sidingCaulk", label: "Sealant / touch-up", unit: "tube", cost: 11.5, basis: "1 tube per 3 squares" },
    { id: "sidingTrim", label: "Utility trim / under-sill", unit: `12'6" piece`, cost: 16, basis: "One piece per two J-channel pieces" },
    { id: "sidingDrip", label: "Drip cap / head flashing", unit: "10 ft piece", cost: 15, basis: "Every window head, door head and wall top \xB7 1 LF per 25 sq ft" },
    { id: "sidingSurround", label: "Window & door surround trim", unit: `12'6" piece`, cost: 21, basis: "One surround per opening \xB7 1 per 250 sq ft of wall" },
    { id: "sidingBlock", label: "Mounting blocks (lights, taps, vents)", unit: "each", cost: 9.5, basis: "1 per 900 sq ft, plus outdoor lights and taps" },
    { id: "sidingBacker", label: "Foam backer board (optional)", unit: "4\xD78 sheet (32 sq ft)", cost: 27, basis: "Add for an insulated backup \u2014 1 sheet per 32 sq ft" },
    { id: "sidingCrown", label: "Wide crown / sill trim", unit: `12'6" piece`, cost: 29, basis: "Top of wall and window sills \xB7 1 per 600 sq ft" },
    { id: "sidingAdhesive", label: "Panel adhesive", unit: "tube", cost: 9, basis: "1 tube per 4 squares" }
  ];
  var STONE_VENEER_COST = { manufactured: 11.5, cast: 14, panel: 13, natural: 24 };
  var STONE_MATERIALS = [
    { id: "stoneVeneer", label: "Stone veneer", unit: "sq ft", cost: 11.5, basis: "Wall area + waste, ordered by the square foot; cost follows the stone type" },
    { id: "stoneLath", label: "Metal lath (2.5 lb)", unit: "sheet (18 sq ft)", cost: 15, basis: "1 sheet per 18 sq ft of wall" },
    { id: "stoneLathFasteners", label: "Lath fasteners", unit: "box (1,000)", cost: 42, basis: "1 box per 600 sq ft, through the wrap into framing" },
    { id: "stoneScratch", label: "Scratch coat mortar", unit: "bag (40 sq ft)", cost: 17, basis: '1 bag per 40 sq ft, 3/8" thick' },
    { id: "stoneMortar", label: "Pointing / setting mortar", unit: "bag (30 sq ft)", cost: 19, basis: "1 bag per 30 sq ft of stone" },
    { id: "stoneCorner", label: "Corner pieces", unit: "linear ft", cost: 23, basis: "One run per outside corner, proper returns" },
    { id: "stoneScreed", label: "Weep screed", unit: "10 ft piece", cost: 13, basis: "Base of every wall \xB7 drainage plane" },
    { id: "stoneFlashing", label: "Flashing / WRB", unit: "roll (200 sq ft)", cost: 96, basis: "1 roll per 200 sq ft, lapped" },
    { id: "stoneMembrane", label: "Drainage membrane", unit: "roll (150 sq ft)", cost: 88, basis: "1 roll per 150 sq ft where the wall is exposed" },
    { id: "stoneTies", label: "Masonry ties", unit: "each", cost: 0.55, basis: "1 tie per 2 sq ft of stone" },
    { id: "stoneCasing", label: "Casing bead / trim", unit: "10 ft piece", cost: 11, basis: "Openings and wall ends \xB7 1 per 300 sq ft" },
    { id: "stoneJoint", label: "Control joint", unit: "10 ft piece", cost: 24, basis: "1 per 400 sq ft where the substrate moves" },
    { id: "stoneSealant", label: "Sealant", unit: "tube", cost: 12.5, basis: "1 tube per 100 sq ft" },
    { id: "stoneCleaner", label: "Efflorescence cleaner", unit: "bottle", cost: 18, basis: "1 bottle per 800 sq ft for the first-year wash" },
    { id: "stoneSealer", label: "Stone sealer (optional)", unit: "5 gal (500 sq ft)", cost: 165, basis: "Add for exposed low walls and planters \u2014 1 per 500 sq ft" }
  ];
  var sum5 = (rows) => round2(rows.reduce((n4, r) => n4 + (Number(r.qty) || 0) * (Number(r.cost) || 0), 0));
  var buildMats5 = (templates, qty, costOverrides = {}) => templates.map((m) => ({ ...m, cost: costOverrides[m.id] ?? m.cost, qty: Math.max(0, Math.round((qty[m.id] || 0) * 100) / 100) }));
  function sidingTakeoff({ areaSqft, product, style = "lap", seed: seed2 = "" }) {
    const area = Math.max(100, Math.round(Number(areaSqft) || 1800));
    const waste = SIDING_STYLES.find((x) => x.id === style)?.waste ?? 0.1;
    const squares = round2(area / 100 * (1 + waste));
    const tier = SIDING_PRODUCTS.find((p) => p.label === product)?.tier || "Standard";
    const soffit = area * 0.12 / 16;
    const qty = {
      sidingPanel: Math.ceil(squares / 2),
      sidingStarter: Math.ceil(area / 10 / 12.5),
      sidingJ: Math.ceil(area / 20 / 12.5),
      sidingCorner: Math.max(2, Math.ceil(area / 400)),
      sidingCornerIn: Math.max(1, Math.ceil(area / 900)),
      sidingSoffit: Math.max(1, Math.ceil(soffit * 0.6)),
      sidingSoffitSolid: Math.ceil(soffit * 0.4),
      sidingFascia: Math.ceil(area / 10 / 12.5),
      sidingWrap: Math.ceil(area * 1.1 / 1350),
      sidingNails: Math.ceil(squares / 4),
      sidingCaulk: Math.ceil(squares / 3),
      sidingDrip: Math.ceil(area / 25 / 10),
      sidingSurround: Math.max(4, Math.ceil(area / 250)),
      sidingBlock: Math.max(2, Math.ceil(area / 900)),
      sidingBacker: 0,
      sidingCrown: Math.max(1, Math.ceil(area / 600)),
      sidingAdhesive: Math.ceil(squares / 4)
    };
    const orderSeed = seed2 || `${area}-${product || ""}-${style}`;
    const ordered = { ...qty };
    Object.keys(qty).forEach((id) => {
      if (id === "sidingPanel") return;
      ordered[id] = varyQty(qty[id], orderSeed, id);
    });
    ordered.sidingTrim = Math.ceil(ordered.sidingJ / 2);
    ordered.sidingFtrim = Math.ceil(ordered.sidingFascia / 2);
    const materials = buildMats5(SIDING_MATERIALS, ordered, { sidingPanel: SIDING_PANEL_COST[tier] || 205 });
    return { units: Math.ceil(squares), squares, areaSqft: area, wastePct: Math.round(waste * 100), tier, materials, materialsTotal: sum5(materials) };
  }
  function stoneTakeoff({ areaSqft, product, seed: seed2 = "" }) {
    const area = Math.max(50, Math.round(Number(areaSqft) || 600));
    const waste = 0.12;
    const sqft = Math.ceil(area * (1 + waste));
    const wallPerimeter = 4 * Math.sqrt(area);
    const cornerLf = Math.ceil(Math.sqrt(area) * 0.8);
    const kind = STONE_PRODUCTS.find((p) => p.label === product)?.kind || "manufactured";
    const qty = {
      stoneVeneer: sqft,
      stoneLath: Math.ceil(area / 18),
      stoneLathFasteners: Math.max(1, Math.ceil(area / 600)),
      stoneScratch: Math.ceil(area / 40),
      stoneMortar: Math.ceil(area / 30),
      stoneCorner: cornerLf,
      stoneScreed: Math.max(1, Math.ceil(wallPerimeter / 10)),
      stoneFlashing: Math.ceil(area / 200),
      stoneMembrane: Math.ceil(area / 150),
      stoneTies: Math.ceil(area / 2),
      stoneCasing: Math.max(1, Math.ceil(area / 300)),
      stoneJoint: Math.max(1, Math.ceil(area / 400)),
      stoneSealant: Math.ceil(area / 100),
      stoneCleaner: Math.max(1, Math.ceil(area / 800)),
      stoneSealer: 0
    };
    const orderSeed = seed2 || `${area}-${product || ""}`;
    const ordered = { ...qty };
    Object.keys(qty).forEach((id) => {
      if (id === "stoneVeneer") return;
      ordered[id] = varyQty(qty[id], orderSeed, id);
    });
    const materials = buildMats5(STONE_MATERIALS, ordered, { stoneVeneer: STONE_VENEER_COST[kind] || 11.5 });
    return { units: sqft, squares: round2(sqft / 100), areaSqft: area, wastePct: Math.round(waste * 100), kind, materials, materialsTotal: sum5(materials) };
  }
  var SOLAR_PRODUCTS = [
    { label: "Thornova \xB7 500 W \xB7 mono PERC \xB7 black frame", brand: "Thornova", watts: 500, areaSqft: 22.6, rate: 2450, tier: "Value" },
    { label: "Canadian Solar \xB7 HiKu6 \xB7 555 W", brand: "Canadian Solar", watts: 555, areaSqft: 25.1, rate: 2600, tier: "Value" },
    { label: "Jinko \xB7 Tiger Neo \xB7 440 W", brand: "Jinko", watts: 440, areaSqft: 21.7, rate: 2700, tier: "Standard" },
    { label: "LONGi \xB7 Hi-MO 6 \xB7 435 W", brand: "LONGi", watts: 435, areaSqft: 21.5, rate: 2750, tier: "Standard" },
    { label: "Q CELLS \xB7 Q.TRON \xB7 425 W", brand: "Q CELLS", watts: 425, areaSqft: 20.5, rate: 2950, tier: "Premium" },
    { label: "REC \xB7 Alpha Pure-R \xB7 430 W", brand: "REC", watts: 430, areaSqft: 20.4, rate: 3250, tier: "Premium" }
  ];
  var SOLAR_MATERIALS = [
    { id: "solarPanel", label: "Solar panels", unit: "panel", cost: 178, basis: "Panel count from the array area \xB7 425\u2013555 W per panel" },
    { id: "solarInverter", label: "String inverter", unit: "inverter", cost: 2350, basis: "One per 11.4 kW of array capacity" },
    { id: "solarOptimizer", label: "DC optimizers", unit: "each", cost: 78, basis: "One per panel \xB7 module-level shutdown and monitoring" },
    { id: "solarRail", label: "Mounting rails", unit: "14 ft rail", cost: 108, basis: "About 6 LF of rail per panel \xB7 14 ft rails" },
    { id: "solarMidClamp", label: "Mid clamps", unit: "each", cost: 4.6, basis: "One per panel between modules" },
    { id: "solarEndClamp", label: "End clamps", unit: "each", cost: 5.2, basis: "Two per row end" },
    { id: "solarMount", label: "Roof mounts & flashing", unit: "each", cost: 28, basis: "One mount per two panels, flashed into the deck" },
    { id: "solarFlashKit", label: "Flashing sealant kits", unit: "each", cost: 18, basis: "One kit per four panels" },
    { id: "solarDc", label: "DC solar wire (PV wire)", unit: "roll (500 ft)", cost: 210, basis: "One roll per 12 panels, home runs included" },
    { id: "solarConduit", label: "Conduit & fittings", unit: "10 ft length", cost: 24, basis: "One length per six panels plus the inverter run" },
    { id: "solarRsd", label: "Rapid shutdown devices", unit: "unit", cost: 430, basis: "One per eight panels \xB7 code requirement at the array" },
    { id: "solarDisconnect", label: "AC disconnect", unit: "unit", cost: 190, basis: "One per system, next to the meter" },
    { id: "solarMonitoring", label: "Monitoring gateway", unit: "unit", cost: 165, basis: "One per system \xB7 production reporting for the homeowner" },
    { id: "solarAc", label: "AC wiring & breaker kit", unit: "kit", cost: 240, basis: "One per system \xB7 inverter to the main panel, breaker and conductors" },
    { id: "solarJunction", label: "Junction box & roof pass-through", unit: "each", cost: 42, basis: "One per array \xB7 weatherproof transition from PV wire to conduit" },
    { id: "solarSealant", label: "Roof sealant & touch-up", unit: "tube", cost: 16, basis: "Two tubes per array \xB7 sealing every flashed penetration" },
    { id: "solarPermit", label: "Permit & engineering allowance", unit: "allowance", cost: 750, basis: "Building and electrical permits, stamped drawings, utility application" },
    { id: "solarLabels", label: "Labels, signage & placards", unit: "kit", cost: 55, basis: "One kit per system \xB7 code-required labelling" },
    { id: "solarBattery", label: "Battery storage (optional)", unit: "unit", cost: 0, basis: "Optional add-on, priced separately" }
  ];
  function solarTakeoff({ areaSqft, product, seed: seed2 = "" }) {
    const p = SOLAR_PRODUCTS.find((x) => x.label === product) || SOLAR_PRODUCTS[2];
    const area = Math.max(120, Math.round(Number(areaSqft) || 900));
    const panels = Math.max(6, Math.floor(area / p.areaSqft));
    const kw = round2(panels * p.watts / 1e3);
    const rows = Math.max(1, Math.ceil(panels / 10));
    const inverters = Math.max(1, Math.ceil(kw / 11.4));
    const qty = {
      solarPanel: panels,
      solarInverter: inverters,
      solarOptimizer: panels,
      solarRail: Math.ceil(panels * 6 / 14),
      solarMidClamp: panels,
      solarEndClamp: rows * 2,
      solarMount: Math.ceil(panels / 2),
      solarFlashKit: Math.ceil(panels / 4),
      solarDc: Math.max(1, Math.ceil(panels / 12)),
      solarConduit: Math.max(2, Math.ceil(panels / 6) + 1),
      solarRsd: Math.max(1, Math.ceil(panels / 8)),
      solarDisconnect: inverters,
      solarMonitoring: 1,
      solarAc: inverters,
      solarJunction: 1,
      solarSealant: 2,
      solarPermit: 1,
      solarLabels: 1,
      solarBattery: 0
    };
    const orderSeed = seed2 || `${area}-${p.label}`;
    const fixed = ["solarPanel", "solarOptimizer", "solarInverter", "solarDisconnect", "solarMonitoring", "solarAc", "solarJunction", "solarPermit", "solarLabels", "solarBattery"];
    const ordered = { ...qty };
    Object.keys(qty).forEach((id) => {
      if (fixed.includes(id)) return;
      ordered[id] = varyQty(qty[id], orderSeed, id);
    });
    const materials = buildMats5(SOLAR_MATERIALS, ordered, { solarPanel: Math.round(p.watts * 0.4) });
    return {
      units: kw,
      squares: kw,
      panels,
      watts: panels * p.watts,
      areaSqft: area,
      wastePct: 8,
      product: p.label,
      materials,
      materialsTotal: sum5(materials)
    };
  }
  var HVAC_PRODUCTS = [
    { label: "Goodman \xB7 GMVC96 + GSX14 \xB7 96% AFUE \xB7 14.3 SEER2", brand: "Goodman", tier: "Value", afue: 96, seer: 14.3, kind: "gas-ac", rate: 3850 },
    { label: "Napoleon \xB7 9600E + 14 SEER2 AC \xB7 96% AFUE", brand: "Napoleon", tier: "Value", afue: 96, seer: 14.3, kind: "gas-ac", rate: 3900 },
    { label: "Daikin \xB7 DM96VE + DX14SA \xB7 96% AFUE \xB7 14.3 SEER2", brand: "Daikin", tier: "Standard", afue: 96, seer: 14.3, kind: "gas-ac", rate: 3950 },
    { label: "Lennox \xB7 EL296V + Merit 14AC \xB7 96% AFUE \xB7 14.3 SEER2", brand: "Lennox", tier: "Standard", afue: 96, seer: 14.3, kind: "gas-ac", rate: 4e3 },
    { label: "Carrier \xB7 Performance 59TP6 + 24ACC6 \xB7 96.5% AFUE \xB7 16 SEER2", brand: "Carrier", tier: "Premium", afue: 96.5, seer: 16, kind: "gas-ac", rate: 4150 },
    { label: "Trane \xB7 S9V2 + XR14 \xB7 96% AFUE \xB7 14.3 SEER2", brand: "Trane", tier: "Premium", afue: 96, seer: 14.3, kind: "gas-ac", rate: 4250 },
    { label: "Bosch \xB7 IDS 2.0 cold-climate heat pump \xB7 HSPF2 9.0", brand: "Bosch", tier: "Standard", afue: null, seer: 18, kind: "heat-pump", rate: 4350 },
    { label: "Mitsubishi \xB7 Zuba-Central heat pump \xB7 -30 \xB0C rated", brand: "Mitsubishi", tier: "Premium", afue: null, seer: 17.5, kind: "heat-pump", rate: 4500 }
  ];
  var HVAC_MATERIALS = [
    { id: "hvacFurnace", label: "Gas furnace (condensing)", unit: "each", cost: 1350, basis: "Sized to the heat loss \u2014 40,000 to 120,000 BTU at 96% AFUE" },
    { id: "hvacAirHandler", label: "Air handler (heat pump)", unit: "each", cost: 1180, basis: "One per heat pump system, with electric backup heat" },
    { id: "hvacCoil", label: "Evaporator coil", unit: "each", cost: 330, basis: "Matched to the condenser tonnage and the furnace cabinet" },
    { id: "hvacCondenser", label: "Condenser / outdoor unit", unit: "each", cost: 780, basis: "One per system \u2014 14.3 to 16 SEER2, or a cold-climate heat pump" },
    { id: "hvacHeatPump", label: "Cold-climate heat pump", unit: "each", cost: 1650, basis: "Rated to -30 \xB0C, replaces the condenser on a heat pump system" },
    { id: "hvacPlenum", label: "Plenum & transition (24 ga)", unit: "each", cost: 85, basis: "Supply and return plenum, fabricated to the cabinet and the trunk" },
    { id: "hvacTrunk", label: "Trunk duct (24 ga, 5 ft)", unit: "section", cost: 48, basis: "About one section per 450 sq ft of conditioned area" },
    { id: "hvacPipe", label: "Round branch pipe (26 ga, 5 ft)", unit: "length", cost: 14, basis: "1.4 lengths per supply run, cut and crimped on site" },
    { id: "hvacFlex", label: "Insulated flex duct (R-8)", unit: "25 ft bag", cost: 42, basis: "0.8 bags per supply run for the last leg to the boot" },
    { id: "hvacTakeoff", label: "Takeoffs & dampers", unit: "each", cost: 7, basis: "One per supply run, with a balancing damper" },
    { id: "hvacBoot", label: "Boots / stack heads", unit: "each", cost: 12, basis: "One per supply run, sized to the register" },
    { id: "hvacRegister", label: "Supply registers", unit: "each", cost: 20, basis: "One per supply run" },
    { id: "hvacReturn", label: "Return grilles", unit: "each", cost: 34, basis: "One per 5 supply runs, plus the basement return" },
    { id: "hvacFilterRack", label: "Filter rack & filter", unit: "each", cost: 65, basis: 'One per system, 1" or 4" media cabinet' },
    { id: "hvacThermostat", label: "Thermostat", unit: "each", cost: 110, basis: "One per system \u2014 programmable or smart" },
    { id: "hvacCondensate", label: "Condensate pump & trap", unit: "each", cost: 62, basis: "One per condensing appliance, drained to code" },
    { id: "hvacVent", label: 'PVC vent kit (2" / 3")', unit: "kit", cost: 145, basis: "Category IV venting, ULC-S636, terminated to B149.1 clearances" },
    { id: "hvacGas", label: "Black iron gas pipe", unit: "linear ft", cost: 6.5, basis: "About 30 ft from the meter to the valve, plus the drip leg" },
    { id: "hvacGasValve", label: "Gas valve, union & fittings", unit: "set", cost: 45, basis: "One per appliance, with a union and a capped drip leg" },
    { id: "hvacWhip", label: "Electrical whip & disconnect", unit: "each", cost: 85, basis: "One per outdoor unit and one per furnace, to the panel" },
    { id: "hvacLineSet", label: "Refrigerant line set", unit: "set", cost: 145, basis: 'One per system \u2014 3/8" and 3/4" insulated, 25 ft' },
    { id: "hvacPad", label: "Equipment pad & isolators", unit: "each", cost: 35, basis: "One per outdoor unit, level and above grade" },
    { id: "hvacSealant", label: "Mastic, tape & sealant", unit: "tube", cost: 12, basis: "Two tubes per system \u2014 every joint sealed to SMACNA leakage class" },
    { id: "hvacHangers", label: "Hangers, strapping & screws", unit: "set", cost: 28, basis: "One set per system for the trunk and branch runs" },
    { id: "hvacPermit", label: "Permit allowance", unit: "allowance", cost: 250, basis: "Electrical permit only on a heat pump; gas and electrical permits and inspection on a furnace or AC" }
  ];
  var hvacFurnaceBtu = (areaSqft) => {
    const loss = Math.max(2e4, Math.round((Number(areaSqft) || 2e3) * 35));
    const sizes = [4e4, 6e4, 8e4, 1e5, 12e4];
    return sizes.find((b) => b >= loss) || 12e4;
  };
  function hvacTakeoff({ areaSqft, product, seed: seed2 = "" }) {
    const p = HVAC_PRODUCTS.find((x) => x.label === product) || HVAC_PRODUCTS[3];
    const area = Math.max(400, Math.round(Number(areaSqft) || 2e3));
    const tons = Math.min(5, Math.max(2, Math.round(area / 600)));
    const btu = hvacFurnaceBtu(area);
    const supplies = Math.min(24, Math.max(6, Math.round(area / 165)));
    const returns = Math.max(1, Math.round(supplies / 5));
    const heatPump = p.kind === "heat-pump";
    const qty = {
      hvacFurnace: heatPump ? 0 : 1,
      hvacAirHandler: heatPump ? 1 : 0,
      hvacCoil: heatPump ? 1 : 1,
      hvacCondenser: heatPump ? 0 : 1,
      hvacHeatPump: heatPump ? 1 : 0,
      hvacPlenum: 2,
      hvacTrunk: Math.ceil(area / 450),
      hvacPipe: Math.ceil(supplies * 1.4),
      hvacFlex: Math.ceil(supplies * 0.8),
      hvacTakeoff: supplies,
      hvacBoot: supplies,
      hvacRegister: supplies,
      hvacReturn: returns + 1,
      hvacFilterRack: 1,
      hvacThermostat: 1,
      hvacCondensate: 1,
      hvacVent: heatPump ? 0 : 1,
      hvacGas: heatPump ? 0 : 30,
      hvacGasValve: heatPump ? 0 : 1,
      hvacWhip: heatPump ? 2 : 2,
      hvacLineSet: 1,
      hvacPad: 1,
      hvacSealant: 2,
      hvacHangers: 1,
      hvacPermit: 1
    };
    const fixed = ["hvacFurnace", "hvacAirHandler", "hvacCoil", "hvacCondenser", "hvacHeatPump", "hvacFilterRack", "hvacThermostat", "hvacCondensate", "hvacPermit"];
    const orderSeed = seed2 || `${area}-${p.brand}`;
    const ordered = { ...qty };
    Object.keys(qty).forEach((id) => {
      if (fixed.includes(id)) return;
      ordered[id] = varyQty(qty[id], orderSeed, id);
    });
    const materials = buildMats5(HVAC_MATERIALS, ordered, {
      hvacFurnace: round2(1350 + (btu - 8e4) / 1e3 * 9),
      hvacAirHandler: round2(1180 + (btu - 8e4) / 1e3 * 6),
      hvacCondenser: round2(780 + (tons - 2.5) * 120),
      hvacHeatPump: round2(1650 + (tons - 2.5) * 260),
      hvacPermit: heatPump ? 140 : 250
    });
    return {
      units: tons,
      squares: tons,
      tons,
      btu,
      supplies,
      returns,
      areaSqft: area,
      wastePct: 5,
      product: p.label,
      kind: p.kind,
      materials,
      materialsTotal: sum5(materials)
    };
  }
  var ELECTRICAL_PRODUCTS = [
    { label: "200 A service \xB7 Square D Homeline \xB7 copper branch", brand: "Square D", tier: "Standard", service: 200, kind: "standard", rate: 690 },
    { label: "200 A service \xB7 Siemens \xB7 copper branch", brand: "Siemens", tier: "Standard", service: 200, kind: "standard", rate: 690 },
    { label: "200 A service \xB7 Eaton \xB7 copper branch", brand: "Eaton", tier: "Standard", service: 200, kind: "standard", rate: 700 },
    { label: "200 A service \xB7 Schneider Electric \xB7 copper branch", brand: "Schneider", tier: "Premium", service: 200, kind: "standard", rate: 715 },
    { label: "100 A service \xB7 Square D Homeline \xB7 copper branch", brand: "Square D", tier: "Value", service: 100, kind: "standard", rate: 600 },
    { label: "200 A smart panel \xB7 Leviton \xB7 copper branch", brand: "Leviton", tier: "Premium", service: 200, kind: "smart", rate: 730 },
    { label: "200 A service + 48 A EV circuit \xB7 Square D \xB7 copper", brand: "Square D", tier: "Standard", service: 200, kind: "ev", rate: 740 },
    { label: "400 A service \xB7 Eaton \xB7 copper branch", brand: "Eaton", tier: "Premium", service: 400, kind: "heavy", rate: 780 }
  ];
  var ELECTRICAL_MATERIALS = [
    { id: "elecPanel", label: "200 A panel & main breaker", unit: "each", cost: 980, basis: "One per service \u2014 100 A lines use the smaller panel, 400 A lines a twin" },
    { id: "elecBreakers", label: "Branch breakers", unit: "each", cost: 28, basis: "One per circuit, plus four spares" },
    { id: "elecAfci", label: "AFCI breakers", unit: "each", cost: 52, basis: "Required on bedroom and living-area branch circuits by CEC 26-724" },
    { id: "elecGfci", label: "GFCI receptacles", unit: "each", cost: 26, basis: "Kitchen, bath, exterior, garage and laundry" },
    { id: "elecWire14", label: "14/2 NMD90 cable", unit: "150 m roll", cost: 118, basis: "About 0.4 rolls per circuit for lighting and general receptacles" },
    { id: "elecWire12", label: "12/2 NMD90 cable", unit: "150 m roll", cost: 145, basis: "About 0.25 rolls per circuit for kitchen and 20 A circuits" },
    { id: "elecWire143", label: "14/3 NMD90 cable", unit: "150 m roll", cost: 175, basis: "Three-way switching, split receptacles and smoke/CO interconnect" },
    { id: "elecBoxes", label: "Device & ceiling boxes", unit: "each", cost: 3, basis: "Two per circuit for devices, plus the ceiling boxes" },
    { id: "elecReceptacles", label: "Tamper-resistant receptacles", unit: "each", cost: 2.4, basis: "About two per circuit \u2014 TR devices are required in a dwelling" },
    { id: "elecSwitches", label: "Switches & plates", unit: "each", cost: 2.8, basis: "About one per circuit" },
    { id: "elecDimmers", label: "Dimmers", unit: "each", cost: 30, basis: "Five per house in the living areas" },
    { id: "elecPotLights", label: "LED pot lights", unit: "each", cost: 20, basis: "About one per 150 sq ft of finished area" },
    { id: "elecSmoke", label: "Smoke & CO alarms", unit: "each", cost: 34, basis: "One per bedroom and storey, interconnected" },
    { id: "elecBathFan", label: "Bath fans & timers", unit: "each", cost: 82, basis: "One per bathroom, vented outside" },
    { id: "elecDryer", label: "Dryer receptacle & cord", unit: "each", cost: 28, basis: "One 30 A dedicated circuit" },
    { id: "elecRange", label: "Range receptacle & cord", unit: "each", cost: 42, basis: "One 40 A dedicated circuit" },
    { id: "elecEvCharger", label: "Level 2 EV charger (48 A)", unit: "each", cost: 950, basis: "Only on an EV line \u2014 hardwired, on its own 60 A circuit" },
    { id: "elecEvems", label: "EV load management (EVEMS)", unit: "each", cost: 650, basis: "Only on an EV line \u2014 lets the charger share the service load" },
    { id: "elecExterior", label: "Exterior & block-heater receptacles", unit: "each", cost: 30, basis: "Two per house, GFCI protected and in-use covered" },
    { id: "elecConduit", label: "Conduit, fittings & strapping", unit: "lot", cost: 77, basis: "Mechanical protection where cable is exposed" },
    { id: "elecBonding", label: "Bonding, ground rods & clamps", unit: "set", cost: 75, basis: "One set per service \u2014 water, gas and panel bonding to CEC 10-400" },
    { id: "elecPermit", label: "Electrical permit & inspection", unit: "allowance", cost: 300, basis: "Calgary $112 + $9.79 per $1,000 of value + 4% Safety Codes Council fee" },
    { id: "elecLabels", label: "Panel labels & directory", unit: "set", cost: 35, basis: "Every circuit identified at the panel" },
    { id: "elecConnectors", label: "Connectors, wire nuts & staples", unit: "lot", cost: 75, basis: "One lot per house" }
  ];
  var electricalCircuits = (areaSqft) => Math.min(44, Math.max(12, Math.round((Number(areaSqft) || 2e3) / 70)));
  function electricalTakeoff({ areaSqft, product, seed: seed2 = "" }) {
    const p = ELECTRICAL_PRODUCTS.find((x) => x.label === product) || ELECTRICAL_PRODUCTS[1];
    const area = Math.max(500, Math.round(Number(areaSqft) || 2e3));
    const circuits = electricalCircuits(area);
    const isEv = p.kind === "ev";
    const isHeavy = p.kind === "heavy";
    const qty = {
      elecPanel: isHeavy ? 2 : 1,
      elecBreakers: circuits + 4,
      elecAfci: Math.max(4, Math.round(circuits * 0.4)),
      elecGfci: 3,
      elecWire14: Math.max(4, Math.ceil(circuits * 0.42)),
      elecWire12: Math.max(3, Math.ceil(circuits * 0.26)),
      elecWire143: Math.max(2, Math.ceil(circuits * 0.12)),
      elecBoxes: Math.round(circuits * 2.2) + Math.ceil(area / 150),
      elecReceptacles: Math.round(circuits * 2.2),
      elecSwitches: Math.round(circuits * 1),
      elecDimmers: 5,
      elecPotLights: Math.ceil(area / 150),
      elecSmoke: Math.ceil(area / 400) + 3,
      elecBathFan: 2,
      elecDryer: 1,
      elecRange: 1,
      elecEvCharger: isEv ? 1 : 0,
      elecEvems: isEv ? 1 : 0,
      elecExterior: 2,
      elecConduit: 1,
      elecBonding: 1,
      elecPermit: 1,
      elecLabels: 1,
      elecConnectors: 1
    };
    const fixed = ["elecPanel", "elecBreakers", "elecAfci", "elecGfci", "elecDryer", "elecRange", "elecEvCharger", "elecEvems", "elecBathFan", "elecBonding", "elecPermit", "elecConduit"];
    const orderSeed = seed2 || `${area}-${p.brand}`;
    const ordered = { ...qty };
    Object.keys(qty).forEach((id) => {
      if (fixed.includes(id)) return;
      ordered[id] = varyQty(qty[id], orderSeed, id);
    });
    const materials = buildMats5(ELECTRICAL_MATERIALS, ordered, {
      elecPanel: p.service === 100 ? 720 : p.service === 400 ? 1980 : 980,
      elecPermit: round2(116.5 + Math.min(560, area * 0.045))
    });
    return {
      units: circuits,
      squares: circuits,
      circuits,
      areaSqft: area,
      service: p.service,
      wastePct: 5,
      product: p.label,
      kind: p.kind,
      materials,
      materialsTotal: sum5(materials)
    };
  }
  var PLUMBING_PRODUCTS = [
    { label: "PEX-A repipe \xB7 50 gal atmospheric gas tank", brand: "Uponor", tier: "Standard", heater: "gas-tank", kind: "repipe", rate: 880 },
    { label: "PEX-A repipe \xB7 50 gal electric tank", brand: "Uponor", tier: "Standard", heater: "electric-tank", kind: "repipe", rate: 860 },
    { label: "Copper repipe \xB7 50 gal atmospheric gas tank", brand: "Copper", tier: "Premium", heater: "gas-tank", kind: "copper", rate: 1010 },
    { label: "PEX-A repipe \xB7 condensing tankless gas", brand: "Navien", tier: "Premium", heater: "tankless", kind: "repipe", rate: 990 },
    { label: "PEX-A repipe \xB7 heat-pump water heater", brand: "Rheem", tier: "Premium", heater: "heat-pump", kind: "repipe", rate: 970 },
    { label: "Drain replacement + PEX-A \xB7 50 gal gas tank", brand: "Uponor", tier: "Standard", heater: "gas-tank", kind: "drain", rate: 930 },
    { label: "PEX-A repipe \xB7 existing heater reconnected", brand: "Uponor", tier: "Value", heater: "none", kind: "repipe", rate: 790 },
    { label: "Copper repipe \xB7 condensing tankless gas", brand: "Copper", tier: "Premium", heater: "tankless", kind: "copper", rate: 1040 }
  ];
  var PLUMBING_MATERIALS = [
    { id: "plumbHeater", label: "50 gal atmospheric gas water heater", unit: "each", cost: 1250, basis: "One per house on a tank line \u2014 40 gal for a smaller house" },
    { id: "plumbHeaterElectric", label: "50 gal electric water heater", unit: "each", cost: 980, basis: "One per house on the electric tank line" },
    { id: "plumbTankless", label: "Condensing tankless water heater", unit: "each", cost: 1850, basis: "One per house on a tankless line, with stainless venting" },
    { id: "plumbHeatPump", label: "Heat-pump water heater", unit: "each", cost: 2150, basis: "One per house on a heat-pump line, with condensate and ducting" },
    { id: "plumbPex12", label: 'PEX-A 1/2" coil (300 ft)', unit: "coil", cost: 210, basis: "About 0.2 coils per fixture for the branch supplies" },
    { id: "plumbPex34", label: 'PEX-A 3/4" coil (300 ft)', unit: "coil", cost: 260, basis: "About 0.12 coils per fixture for the main runs" },
    { id: "plumbFittings", label: "Expansion fittings & manifolds", unit: "lot", cost: 180, basis: "One lot per house \u2014 tees, elbows, expansion rings, manifold" },
    { id: "plumbStubs", label: "Copper stub-outs & escutcheons", unit: "each", cost: 9, basis: "One per fixture at the finished wall" },
    { id: "plumbStops", label: "Quarter-turn shut-off valves", unit: "each", cost: 16, basis: "One per fixture, plus the main and the hose bibs" },
    { id: "plumbSupplies", label: "Braided supply lines", unit: "each", cost: 12, basis: "Two per fixture \u2014 hot and cold" },
    { id: "plumbTraps", label: "P-trap kits", unit: "each", cost: 14, basis: "One per sink and tub drain" },
    { id: "plumbAbs3", label: 'ABS 3" drain pipe (10 ft)', unit: "length", cost: 65, basis: "About 0.25 lengths per fixture for the soil stack and drains" },
    { id: "plumbAbsFittings", label: "ABS fittings & solvent", unit: "lot", cost: 160, basis: "One lot per house \u2014 wyes, bends, san-tees, cleanouts" },
    { id: "plumbPvc2", label: 'PVC 2" vent pipe (10 ft)', unit: "length", cost: 45, basis: "About 0.2 lengths per fixture for the venting" },
    { id: "plumbFlange", label: "Closet flanges & wax seals", unit: "each", cost: 22, basis: "One per water closet" },
    { id: "plumbTpr", label: "TPR valve & discharge pipe", unit: "each", cost: 85, basis: "One per heater, piped to within 300 mm of the floor" },
    { id: "plumbPan", label: "Heater pan & drain", unit: "each", cost: 35, basis: "One per tank, drained to a floor drain" },
    { id: "plumbExpansion", label: "Thermal expansion tank", unit: "each", cost: 95, basis: "One per closed system \u2014 required on a backflow-protected service" },
    { id: "plumbVenting", label: "Heater venting & fittings", unit: "lot", cost: 120, basis: "One lot per heater \u2014 Category III stainless or B-vent" },
    { id: "plumbValves", label: "Ball valves & main shut-off", unit: "each", cost: 28, basis: "Four per house for isolation" },
    { id: "plumbBackwater", label: "Backwater valve", unit: "each", cost: 180, basis: "One where the basement fixtures are below the street" },
    { id: "plumbPrv", label: "Pressure-reducing valve", unit: "each", cost: 95, basis: "One where street pressure is over 550 kPa" },
    { id: "plumbConsumables", label: "Solder, glue, tape & protection", unit: "lot", cost: 95, basis: "One lot per house, plus floor and cabinet protection" },
    { id: "plumbPermit", label: "Plumbing permit & inspection", unit: "allowance", cost: 280, basis: "Municipal plumbing permit with the Safety Codes Council fee" }
  ];
  var plumbingFixtures = (areaSqft) => Math.min(16, Math.max(6, Math.round((Number(areaSqft) || 2e3) / 190) + 2));
  function plumbingTakeoff({ areaSqft, product, seed: seed2 = "" }) {
    const p = PLUMBING_PRODUCTS.find((x) => x.label === product) || PLUMBING_PRODUCTS[0];
    const area = Math.max(500, Math.round(Number(areaSqft) || 2e3));
    const fixtures = plumbingFixtures(area);
    const wcs = Math.max(1, Math.round(fixtures / 4));
    const heater = p.heater;
    const qty = {
      plumbHeater: heater === "gas-tank" ? 1 : 0,
      plumbHeaterElectric: heater === "electric-tank" ? 1 : 0,
      plumbTankless: heater === "tankless" ? 1 : 0,
      plumbHeatPump: heater === "heat-pump" ? 1 : 0,
      plumbPex12: Math.max(1, Math.ceil(fixtures * 0.2)),
      plumbPex34: Math.max(1, Math.ceil(fixtures * 0.12)),
      plumbFittings: 1,
      plumbStubs: fixtures,
      plumbStops: fixtures + 3,
      plumbSupplies: fixtures * 2,
      plumbTraps: Math.max(2, Math.round(fixtures * 0.7)),
      plumbAbs3: Math.max(2, Math.ceil(fixtures * 0.25)),
      plumbAbsFittings: 1,
      plumbPvc2: Math.max(1, Math.ceil(fixtures * 0.2)),
      plumbFlange: wcs,
      plumbTpr: heater === "none" ? 0 : 1,
      plumbPan: heater === "gas-tank" || heater === "electric-tank" || heater === "heat-pump" ? 1 : 0,
      plumbExpansion: heater === "none" ? 0 : 1,
      plumbVenting: heater === "gas-tank" || heater === "tankless" ? 1 : 0,
      plumbValves: 4,
      plumbBackwater: 1,
      plumbPrv: p.kind === "drain" ? 1 : 0,
      plumbConsumables: 1,
      plumbPermit: 1
    };
    const fixed = ["plumbHeater", "plumbHeaterElectric", "plumbTankless", "plumbHeatPump", "plumbFlange", "plumbTpr", "plumbPan", "plumbExpansion", "plumbVenting", "plumbBackwater", "plumbPrv", "plumbValves", "plumbConsumables", "plumbPermit", "plumbFittings", "plumbAbsFittings"];
    const orderSeed = seed2 || `${area}-${p.brand}`;
    const ordered = { ...qty };
    Object.keys(qty).forEach((id) => {
      if (fixed.includes(id)) return;
      ordered[id] = varyQty(qty[id], orderSeed, id);
    });
    const materials = buildMats5(PLUMBING_MATERIALS, ordered, {
      plumbHeater: area > 2400 ? 1450 : 1250,
      plumbHeaterElectric: area > 2400 ? 1180 : 980,
      plumbPermit: round2(120 + Math.min(400, area * 0.03))
    });
    return {
      units: fixtures,
      squares: fixtures,
      fixtures,
      areaSqft: area,
      heater,
      wastePct: 5,
      product: p.label,
      kind: p.kind,
      materials,
      materialsTotal: sum5(materials)
    };
  }
  var STEAM_PRODUCTS = [
    { label: "Condensing boiler \xB7 4-zone in-floor", brand: "Viessmann", tier: "Premium", kind: "infloor", boiler: "condensing", rate: 6e3 },
    { label: "Condensing boiler \xB7 panel radiators", brand: "IBC", tier: "Standard", kind: "radiator", boiler: "condensing", rate: 6200 },
    { label: "Combi boiler \xB7 indirect domestic hot water", brand: "Navien", tier: "Premium", kind: "combi", boiler: "condensing", rate: 6500 },
    { label: "Steam boiler replacement \xB7 one-pipe steam", brand: "Weil-McLain", tier: "Steam", kind: "steam", boiler: "steam", rate: 6600 },
    { label: "Snow-melt loop \xB7 boiler and glycol", brand: "Lochinvar", tier: "Premium", kind: "snowmelt", boiler: "condensing", rate: 6050 },
    { label: "Glycol shop / garage loop", brand: "Viessmann", tier: "Standard", kind: "glycol", boiler: "condensing", rate: 5750 },
    { label: "High-efficiency boiler replacement \xB7 existing zones", brand: "Lochinvar", tier: "Value", kind: "swap", boiler: "condensing", rate: 5200 },
    { label: "Commercial process piping package", brand: "Victaulic", tier: "Commercial", kind: "process", boiler: "none", rate: 6400 }
  ];
  var STEAM_MATERIALS = [
    { id: "steamBoiler", label: "Condensing hydronic boiler", unit: "each", cost: 5200, basis: "One per house on every condensing line, with low-loss header and outdoor reset" },
    { id: "steamSteamBoiler", label: "Steam boiler (cast iron)", unit: "each", cost: 4900, basis: "One per house on a one-pipe steam replacement" },
    { id: "steamIndirect", label: "Indirect domestic hot water tank", unit: "each", cost: 1350, basis: "One on a combi line \u2014 stainless coil tank piped to the boiler" },
    { id: "steamPex", label: 'PEX-a 1/2" loop tubing (300 ft)', unit: "coil", cost: 210, basis: "About 1.2 ft of tube per sq ft of floor \u2014 8 coils for 2,000 sq ft" },
    { id: "steamManifold", label: "Brass manifold & actuators", unit: "lot", cost: 480, basis: "One per house, one port per zone" },
    { id: "steamActuator", label: "Zone actuator", unit: "each", cost: 85, basis: "One per zone on the manifold" },
    { id: "steamPump", label: "Circulator pump", unit: "each", cost: 420, basis: "Primary and secondary loops \u2014 two per house, more on a large system" },
    { id: "steamExpansion", label: "Expansion tank", unit: "each", cost: 180, basis: "One per system, sized to the water volume" },
    { id: "steamAir", label: "Air separator & dirt filter", unit: "each", cost: 190, basis: "One per system \u2014 air and magnetite are what kill circulators" },
    { id: "steamGlycol", label: "Propylene glycol (20 L)", unit: "jug", cost: 150, basis: "One jug per system, more on a snow-melt or garage loop" },
    { id: "steamVent", label: "Stainless boiler venting", unit: "lot", cost: 520, basis: "One lot per condensing boiler \u2014 ULC-S636, terminated to CSA B149.1" },
    { id: "steamGas", label: "Gas piping & fittings", unit: "lot", cost: 180, basis: "One lot per boiler \u2014 sized for the input, with a sediment trap and union" },
    { id: "steamLwco", label: "Low-water cut-off & relief valve", unit: "each", cost: 240, basis: "One per boiler \u2014 the two devices that keep it from becoming a bomb" },
    { id: "steamControl", label: "Boiler control & outdoor reset", unit: "each", cost: 340, basis: "One per system \u2014 the control that runs the reset curve and the zones" },
    { id: "steamThermostat", label: "Zone thermostat", unit: "each", cost: 120, basis: "One per zone, with outdoor reset at the boiler" },
    { id: "steamZoneValve", label: "Zone valve", unit: "each", cost: 95, basis: "One per zone where the manifold carries actuators" },
    { id: "steamInsulation", label: "Pipe insulation", unit: "lot", cost: 120, basis: "One lot per house on the exposed headers and near-boiler piping" },
    { id: "steamConsumables", label: "Solder, press fittings, welding consumables", unit: "lot", cost: 200, basis: "One lot per house \u2014 press fittings, brazing rod, shielding gas, abrasives" },
    { id: "steamHangers", label: "Hangers, brackets & supports", unit: "lot", cost: 120, basis: "One lot per house, supported at the code spacing" },
    { id: "steamTrap", label: "Steam trap", unit: "each", cost: 180, basis: "One per radiator or runout on a one-pipe steam system" },
    { id: "steamRadiator", label: "Panel radiator", unit: "each", cost: 450, basis: "One per zone on a radiator line, with valves and brackets" },
    { id: "steamSnowSensor", label: "Snow-melt sensor & slab probe", unit: "each", cost: 220, basis: "One per snow-melt system, with an outdoor sensor" },
    { id: "steamCondensate", label: "Condensate pump & neutralizer", unit: "each", cost: 120, basis: "One per condensing boiler \u2014 condensate is acidic and has to be neutralized" },
    { id: "steamFill", label: "Fill valve & backflow preventer", unit: "each", cost: 90, basis: "One per system \u2014 make-up water with a backflow preventer" },
    { id: "steamHeader", label: "Primary / secondary headers", unit: "lot", cost: 260, basis: "One lot per house \u2014 the near-boiler piping that makes the system behave" },
    { id: "steamRelief", label: "Pressure relief & gauges", unit: "lot", cost: 140, basis: "One lot per boiler \u2014 relief piped to a safe discharge, gauge and thermometer" },
    { id: "steamPermit", label: "ABSA registration, gas & mechanical permits", unit: "allowance", cost: 480, basis: "ABSA design registration and certificate of inspection, plus the gas and mechanical permits" }
  ];
  var steamZones = (areaSqft) => Math.min(10, Math.max(3, Math.round((Number(areaSqft) || 2e3) / 750) + 1));
  function steamTakeoff({ areaSqft, product, seed: seed2 = "" }) {
    const p = STEAM_PRODUCTS.find((x) => x.label === product) || STEAM_PRODUCTS[0];
    const area = Math.max(600, Math.round(Number(areaSqft) || 2e3));
    const zones = steamZones(area);
    const kind = p.kind;
    const pexCoils = kind === "radiator" ? 2 : kind === "snowmelt" || kind === "glycol" ? 3 : kind === "swap" ? 0 : Math.max(2, Math.ceil(area / 250));
    const radiators = kind === "radiator" ? zones : 0;
    const traps = kind === "steam" ? Math.max(2, Math.round(zones * 2)) : 0;
    const qty = {
      steamBoiler: p.boiler === "condensing" ? 1 : 0,
      steamSteamBoiler: p.boiler === "steam" ? 1 : 0,
      steamIndirect: kind === "combi" ? 1 : 0,
      steamPex: kind === "process" ? Math.max(2, Math.ceil(area / 600)) : pexCoils,
      steamManifold: kind === "process" || kind === "swap" ? 0 : 1,
      steamActuator: kind === "process" || kind === "swap" ? 0 : zones,
      steamPump: kind === "process" ? 2 : kind === "swap" ? 0 : Math.max(2, Math.ceil(zones / 4) + 1),
      steamExpansion: 1,
      steamAir: 1,
      steamGlycol: kind === "snowmelt" || kind === "glycol" ? 3 : 1,
      steamVent: p.boiler === "condensing" ? 1 : 0,
      steamGas: p.boiler === "condensing" || p.boiler === "steam" ? 1 : 0,
      steamLwco: p.boiler === "none" ? 0 : 1,
      steamControl: kind === "process" ? 0 : 1,
      steamThermostat: kind === "process" || kind === "swap" ? 0 : zones,
      steamZoneValve: kind === "process" || kind === "swap" ? 0 : zones,
      steamInsulation: 1,
      steamConsumables: 1,
      steamHangers: 1,
      steamTrap: traps,
      steamRadiator: radiators,
      steamSnowSensor: kind === "snowmelt" ? 1 : 0,
      steamCondensate: p.boiler === "condensing" ? 1 : 0,
      steamFill: 1,
      steamHeader: kind === "process" || kind === "swap" ? 0 : 1,
      steamRelief: p.boiler === "none" ? 0 : 1,
      steamPermit: 1
    };
    const fixed = ["steamControl", "steamBoiler", "steamSteamBoiler", "steamIndirect", "steamManifold", "steamExpansion", "steamAir", "steamVent", "steamGas", "steamLwco", "steamInsulation", "steamConsumables", "steamHangers", "steamSnowSensor", "steamCondensate", "steamFill", "steamHeader", "steamRelief", "steamPermit", "steamTrap", "steamRadiator"];
    const orderSeed = seed2 || `${area}-${p.brand}`;
    const ordered = { ...qty };
    Object.keys(qty).forEach((id) => {
      if (fixed.includes(id)) return;
      ordered[id] = varyQty(qty[id], orderSeed, id);
    });
    const materials = buildMats5(STEAM_MATERIALS, ordered, {
      steamPermit: round2(380 + Math.min(500, area * 0.05))
    });
    return {
      units: zones,
      squares: zones,
      zones,
      areaSqft: area,
      boiler: p.boiler,
      kind,
      wastePct: 5,
      product: p.label,
      materials,
      materialsTotal: sum5(materials)
    };
  }
  var CARPENTRY_PRODUCTS = [
    { label: "Full house frame \xB7 2x6 walls, roof trusses", brand: "SPF #2 & Btr", tier: "Standard", kind: "house", rate: 40, labour: 11 },
    { label: "Full house frame \xB7 2x4 walls, hand-cut roof", brand: "SPF #2 & Btr", tier: "Standard", kind: "house2", rate: 38, labour: 13 },
    { label: "Basement finish framing \xB7 steel studs", brand: "Steel stud", tier: "Value", kind: "basement", rate: 17, labour: 5 },
    { label: "Deck build \xB7 pressure-treated frame, composite top", brand: "Trex", tier: "Premium", kind: "deck", rate: 32, labour: 10 },
    { label: "Detached garage frame \xB7 2x6, trusses", brand: "SPF #2 & Btr", tier: "Standard", kind: "garage", rate: 36, labour: 10 },
    { label: "Addition / bump-out frame", brand: "SPF #2 & Btr", tier: "Premium", kind: "addition", rate: 50, labour: 12 },
    { label: "Interior renovation framing \xB7 non-load-bearing", brand: "SPF stud", tier: "Value", kind: "reno", rate: 20, labour: 7 },
    { label: "Mass timber & glulam feature frame", brand: "Glulam", tier: "Premium", kind: "timber", rate: 48, labour: 14 }
  ];
  var CARPENTRY_MATERIALS = [
    { id: "carpStud26", label: "2x6 SPF stud, 8 ft", unit: "each", cost: 7.8, basis: "About 0.28 studs per sq ft of floor on a 2x6 exterior wall" },
    { id: "carpStud24", label: "2x4 SPF stud, 8 ft", unit: "each", cost: 4.2, basis: "About 0.35 studs per sq ft on interior and 2x4 walls" },
    { id: "carpSteelStud", label: 'Steel stud, 3-5/8"', unit: "each", cost: 9, basis: "About 0.4 studs per sq ft on a steel-stud basement" },
    { id: "carpTrack", label: "Steel track, 10 ft", unit: "length", cost: 12, basis: "About 0.06 lengths per sq ft \u2014 top and bottom plate" },
    { id: "carpJoist", label: "2x10 SPF floor joist, 16 ft", unit: "each", cost: 28, basis: 'About 0.08 joists per sq ft at 16" on centre' },
    { id: "carpDeckJoist", label: "2x10 pressure-treated joist, 16 ft", unit: "each", cost: 34, basis: "About 0.12 joists per sq ft on a deck" },
    { id: "carpDeckBoard", label: "Composite deck board, 16 ft", unit: "each", cost: 38, basis: "About 1 board per 16 sq ft of deck surface" },
    { id: "carpDeckPost", label: "6x6 pressure-treated post", unit: "each", cost: 45, basis: "One per 65 sq ft of deck, plus the stair posts" },
    { id: "carpRailing", label: "Aluminum railing, 6 ft section", unit: "each", cost: 145, basis: "One section per 6 LF of open deck edge" },
    { id: "carpTruss", label: "Roof truss, engineered", unit: "each", cost: 165, basis: 'About 0.03 trusses per sq ft at 24" on centre' },
    { id: "carpRafter", label: "2x8 SPF rafter, 16 ft", unit: "each", cost: 24, basis: "About 0.07 rafters per sq ft on a hand-cut roof" },
    { id: "carpOsbWall", label: '7/16" OSB wall sheathing, 4x8', unit: "sheet", cost: 22, basis: "About 0.078 sheets per sq ft \u2014 2.5 sq ft of wall per sq ft of floor (5,000 sq ft of wall on 2,000 sq ft of floor)" },
    { id: "carpOsbFloor", label: '3/4" T&G subfloor, 4x8', unit: "sheet", cost: 38, basis: "About 0.032 sheets per sq ft of floor" },
    { id: "carpZip", label: "ZIP System sheathing (upgrade)", unit: "sheet", cost: 46, basis: "One sheet replaces OSB plus housewrap on the walls" },
    { id: "carpWrap", label: "Housewrap roll", unit: "roll", cost: 240, basis: "One roll per 1,000 sq ft of wall" },
    { id: "carpLvl", label: "LVL beam, 1-3/4 x 9-1/2 x 20 ft", unit: "each", cost: 320, basis: "Two per house for the open spans" },
    { id: "carpPsl", label: "PSL post, 5-1/4 x 5-1/4 x 10 ft", unit: "each", cost: 180, basis: "Four per house under the beams" },
    { id: "carpGlulam", label: "Glulam beam, 5-1/8 x 12 x 24 ft", unit: "each", cost: 950, basis: "One per 150 sq ft on a mass timber feature frame" },
    { id: "carpClt", label: "CLT panel, 5-ply (4x8 equivalent)", unit: "each", cost: 260, basis: "About 1 panel per 32 sq ft of mass timber floor or roof" },
    { id: "carpHangers", label: "Joist hangers & structural connectors", unit: "lot", cost: 620, basis: "One lot per house \u2014 hangers, ties, hold-downs, hurricane clips" },
    { id: "carpAnchors", label: "Anchor bolts, sill gasket & flashing", unit: "lot", cost: 280, basis: "One lot per house at the foundation line" },
    { id: "carpFasteners", label: "Nails, screws & structural adhesive", unit: "lot", cost: 540, basis: "One lot per house \u2014 framing nails, subfloor screws, PL adhesive" },
    { id: "carpConcrete", label: "Concrete mix (deck piers)", unit: "bag", cost: 22, basis: "One bag per deck pier, four piers per 100 sq ft" },
    { id: "carpPermit", label: "Building permit & plan review", unit: "allowance", cost: 620, basis: "Municipal building permit with the Safety Codes Council fee" },
    { id: "carpDisposal", label: "Disposal bin & site cleanup", unit: "each", cost: 320, basis: "One bin per house, more on a renovation" }
  ];
  var carpentryArea = (areaSqft) => Math.min(6e3, Math.max(150, Math.round(Number(areaSqft) || 2e3)));
  function carpentryTakeoff({ areaSqft, product, seed: seed2 = "" }) {
    const p = CARPENTRY_PRODUCTS.find((x) => x.label === product) || CARPENTRY_PRODUCTS[0];
    const area = carpentryArea(areaSqft);
    const kind = p.kind;
    const roofed = kind === "house" || kind === "house2" || kind === "garage" || kind === "addition";
    const walls = kind !== "deck";
    const wallArea = ["house", "house2", "garage", "addition"].includes(kind) ? area * 2.5 : 0;
    const qty = {
      carpStud26: walls && kind !== "basement" ? Math.round(area * (kind === "reno" ? 0.25 : 0.28)) : 0,
      carpStud24: walls && kind !== "basement" && kind !== "timber" ? Math.round(area * (kind === "reno" ? 0.4 : 0.35)) : 0,
      carpSteelStud: kind === "basement" ? Math.round(area * 0.4) : 0,
      carpTrack: kind === "basement" ? Math.max(4, Math.round(area * 0.06)) : 0,
      carpJoist: kind === "house" || kind === "house2" || kind === "addition" ? Math.round(area * 0.08) : 0,
      carpDeckJoist: kind === "deck" ? Math.round(area * 0.12) : 0,
      carpDeckBoard: kind === "deck" ? Math.max(4, Math.round(area / 16)) : 0,
      carpDeckPost: kind === "deck" ? Math.max(2, Math.round(area / 65)) : 0,
      carpRailing: kind === "deck" ? Math.max(2, Math.round(Math.sqrt(area) * 0.9 / 6)) : 0,
      carpTruss: kind === "house" || kind === "garage" || kind === "addition" ? Math.max(6, Math.round(area * 0.03)) : 0,
      carpRafter: kind === "house2" ? Math.round(area * 0.07) : 0,
      carpOsbWall: ["house", "house2", "garage", "addition", "timber"].includes(kind) ? Math.max(2, Math.round(area * 0.078)) : 0,
      carpOsbFloor: kind === "house" || kind === "house2" || kind === "addition" ? Math.max(2, Math.round(area * 0.032)) : 0,
      carpZip: 0,
      carpWrap: wallArea > 0 ? Math.max(1, Math.ceil(wallArea / 1e3)) : 0,
      carpLvl: kind === "house" || kind === "house2" || kind === "addition" ? 2 : 0,
      carpPsl: kind === "house" || kind === "house2" || kind === "addition" ? 4 : 0,
      carpGlulam: kind === "timber" ? Math.max(1, Math.round(area / 150)) : 0,
      carpClt: kind === "timber" ? Math.max(2, Math.round(area / 32)) : 0,
      carpHangers: kind === "house" || kind === "house2" || kind === "addition" || kind === "timber" ? 1 : 0,
      carpAnchors: kind === "house" || kind === "house2" || kind === "garage" || kind === "addition" ? 1 : 0,
      carpFasteners: 1,
      carpConcrete: kind === "deck" ? Math.max(4, Math.round(area / 25)) : 0,
      carpPermit: kind === "deck" ? 0 : 1,
      carpDisposal: kind === "reno" ? 2 : 1
    };
    const fixed = ["carpLvl", "carpPsl", "carpGlulam", "carpHangers", "carpAnchors", "carpFasteners", "carpPermit", "carpDisposal", "carpTrack"];
    const orderSeed = seed2 || `${area}-${p.brand}`;
    const ordered = { ...qty };
    Object.keys(qty).forEach((id) => {
      if (fixed.includes(id)) return;
      ordered[id] = varyQty(qty[id], orderSeed, id);
    });
    const materials = buildMats5(CARPENTRY_MATERIALS, ordered, {
      carpPermit: round2(480 + Math.min(900, area * 0.1))
    });
    return {
      units: area,
      squares: area,
      areaSqft: area,
      kind,
      wastePct: 10,
      product: p.label,
      materials,
      materialsTotal: sum5(materials)
    };
  }
  var DRYWALL_PRODUCTS = [
    { label: 'Standard 1/2" board \xB7 Level 4 tape & finish', brand: "CGC Sheetrock", tier: "Standard", kind: "standard", rate: 4.2, labour: 1.55 },
    { label: '5/8" Type X \xB7 fire-rated assemblies \xB7 Level 4', brand: "CGC Type X", tier: "Premium", kind: "fire", rate: 4.6, labour: 1.85 },
    { label: "Moisture-resistant board \xB7 baths & laundry \xB7 Level 4", brand: "CertainTeed M2Tech", tier: "Standard", kind: "moisture", rate: 4.4, labour: 1.85 },
    { label: "Level 5 skim coat \xB7 critical lighting", brand: "CGC Sheetrock", tier: "Premium", kind: "level5", rate: 5.6, labour: 2.6 },
    { label: "Basement development \xB7 bulkheads & soffits", brand: "CGC Sheetrock", tier: "Value", kind: "basement", rate: 4, labour: 1.5 },
    { label: "Ceiling-heavy \xB7 vaulted & knockdown texture", brand: "CGC Sheetrock", tier: "Premium", kind: "ceiling", rate: 5.5, labour: 2.7 },
    { label: "Sound-dampening double layer \xB7 STC walls", brand: "QuietRock", tier: "Premium", kind: "sound", rate: 14, labour: 4.5 },
    { label: "Patch and repair \xB7 small areas", brand: "CGC Sheetrock", tier: "Value", kind: "patch", rate: 9.5, labour: 4 }
  ];
  var DRYWALL_MATERIALS = [
    { id: "dryBoard12", label: '1/2" regular gypsum board, 4x8', unit: "sheet", cost: 22, basis: "One sheet covers 32 sq ft, plus 10% for cuts and breaks" },
    { id: "dryBoard58", label: '5/8" Type X fire-rated board, 4x8', unit: "sheet", cost: 31, basis: "One sheet covers 32 sq ft on a rated assembly" },
    { id: "dryBoardMR", label: '1/2" moisture-resistant board, 4x8', unit: "sheet", cost: 27, basis: "Baths, laundry and kitchens \u2014 not a tile backer" },
    { id: "dryBoardSound", label: '5/8" sound-dampening board, 4x8', unit: "sheet", cost: 95, basis: "One layer of a high-STC wall, used with clips or channel" },
    { id: "dryScrews", label: "Drywall screws, 25 lb box", unit: "box", cost: 58, basis: "One box per 1,000 sq ft of board" },
    { id: "dryMud", label: "All-purpose joint compound, 4.5 gal", unit: "pail", cost: 26, basis: "One pail per 600 sq ft at Level 4, more for a skim" },
    { id: "dryTape", label: "Paper joint tape, 500 ft roll", unit: "roll", cost: 9, basis: "One roll per 500 sq ft of board" },
    { id: "dryBead", label: "Metal corner bead, 10 ft", unit: "each", cost: 4.5, basis: "One length per 50 sq ft of board area" },
    { id: "dryAdhesive", label: "Construction adhesive", unit: "tube", cost: 12, basis: "One tube per 800 sq ft on ceilings and patches" },
    { id: "drySanding", label: "Sanding sheets & sponges", unit: "pack", cost: 18, basis: "One pack per 1,500 sq ft" },
    { id: "dryFireCaulk", label: "Intumescent fire caulk", unit: "tube", cost: 22, basis: "One tube per 8 sheets on a fire-rated job" },
    { id: "dryAcoustic", label: "Acoustical sealant", unit: "tube", cost: 16, basis: "One tube per 500 sq ft on a sound wall" },
    { id: "dryTexture", label: "Knockdown texture mix", unit: "bag", cost: 28, basis: "One bag per 1,200 sq ft of ceiling" },
    { id: "dryLift", label: "Drywall lift rental", unit: "day", cost: 95, basis: "One day per 2,000 sq ft of board" },
    { id: "dryDisposal", label: "Disposal bin & cleanup", unit: "each", cost: 320, basis: "One bin per job, none on a patch" },
  ];
  var drywallArea = (areaSqft) => Math.min(2e4, Math.max(40, Math.round(Number(areaSqft) || 6800)));
  function drywallTakeoff({ areaSqft, product, seed: seed2 = "" }) {
    const p = DRYWALL_PRODUCTS.find((x) => x.label === product) || DRYWALL_PRODUCTS[0];
    const area = drywallArea(areaSqft);
    const kind = p.kind;
    const sheets = Math.max(1, Math.round(area * 1.1 / 32));
    const boardId = kind === "fire" ? "dryBoard58" : kind === "moisture" ? "dryBoardMR" : kind === "sound" ? "dryBoardSound" : "dryBoard12";
    const qty = {
      dryBoard12: boardId === "dryBoard12" ? sheets : 0,
      dryBoard58: boardId === "dryBoard58" ? sheets : 0,
      dryBoardMR: boardId === "dryBoardMR" ? sheets : 0,
      dryBoardSound: boardId === "dryBoardSound" ? sheets : 0,
      dryScrews: Math.max(1, Math.round(area / 1e3)),
      dryMud: Math.max(1, Math.round(area * (kind === "level5" ? 1.7 : 1) / 600)),
      dryTape: Math.max(1, Math.round(area / 500)),
      dryBead: Math.max(2, Math.round(area * 0.02)),
      dryAdhesive: Math.max(1, Math.round(area / 800)),
      drySanding: Math.max(1, Math.round(area / 1500)),
      dryFireCaulk: kind === "fire" ? Math.max(1, Math.round(sheets / 8)) : 0,
      dryAcoustic: kind === "sound" ? Math.max(1, Math.round(area / 500)) : 0,
      dryTexture: kind === "ceiling" ? Math.max(1, Math.round(area / 1200)) : 0,
      dryLift: Math.max(0, Math.round(area / 2e3)),
      dryDisposal: kind === "patch" ? 0 : 1
    };
    const fixed = ["dryBoard12", "dryBoard58", "dryBoardMR", "dryBoardSound", "dryMud", "dryTape", "dryBead", "dryLift", "dryDisposal"];
    const orderSeed = seed2 || `${area}-${p.brand}`;
    const ordered = { ...qty };
    Object.keys(qty).forEach((id) => {
      if (fixed.includes(id)) return;
      ordered[id] = varyQty(qty[id], orderSeed, id);
    });
    const materials = buildMats5(DRYWALL_MATERIALS, ordered);
    return {
      units: area,
      squares: area,
      areaSqft: area,
      kind,
      wastePct: 10,
      product: p.label,
      materials,
      materialsTotal: sum5(materials)
    };
  }
  var WELDING_PRODUCTS = [
    { label: "Structural steel fabrication \xB7 SMAW/FCAW \xB7 CWB", brand: "CSA W59", tier: "Standard", kind: "structural", rate: 12, labour: 4.25 },
    { label: "Pipe spool & pressure welding \xB7 GTAW root \xB7 ASME IX", brand: "ASME IX", tier: "Premium", kind: "pipe", rate: 15.5, labour: 5.5 },
    { label: "Aluminum TIG \xB7 railings & frames \xB7 CSA W47.2", brand: "CSA W47.2", tier: "Premium", kind: "aluminum", rate: 16.5, labour: 5.75 },
    { label: "Stainless TIG \xB7 sanitary & food grade", brand: "316L", tier: "Premium", kind: "stainless", rate: 18, labour: 6.25 },
    { label: "Mobile repair & hardfacing \xB7 on site", brand: "Field service", tier: "Value", kind: "repair", rate: 10.5, labour: 3.75 },
    { label: "Ornamental & architectural \xB7 MIG/TIG", brand: "Mild steel", tier: "Standard", kind: "ornamental", rate: 13.5, labour: 4.75 },
    { label: "Structural erection \xB7 field bolting & welding", brand: "CSA W59", tier: "Standard", kind: "erection", rate: 13, labour: 4.5 },
    { label: "Custom fabrication \xB7 trailer, rack, skid", brand: "Mild steel", tier: "Value", kind: "custom", rate: 11, labour: 3.9 }
  ];
  var WELDING_MATERIALS = [
    { id: "weldSteel", label: "A36 / 350W structural steel", unit: "lb", cost: 1.15, basis: "About 1.6 lb of steel per weld inch on a structural package" },
    { id: "weldPipe", label: "Carbon steel pipe & fittings", unit: "lb", cost: 1.45, basis: "About 1.4 lb per weld inch on a pipe spool" },
    { id: "weldAlu", label: "6061 aluminum stock", unit: "lb", cost: 3.3, basis: "About 0.8 lb per weld inch on railing and frame work" },
    { id: "weldStainless", label: "304 / 316L stainless", unit: "lb", cost: 5.6, basis: "About 0.6 lb per weld inch on sanitary work" },
    { id: "weldElectrode", label: "E7018 electrode, 50 lb", unit: "can", cost: 195, basis: "One can per 500 inches of SMAW weld" },
    { id: "weldWire", label: "ER70S-6 MIG wire, 44 lb spool", unit: "spool", cost: 185, basis: "One spool per 800 inches of GMAW/FCAW weld" },
    { id: "weldTigRod", label: "TIG filler rod, 10 lb", unit: "box", cost: 130, basis: "One box per 200 inches of TIG weld" },
    { id: "weldGas", label: "Shielding gas cylinder (argon / 75-25)", unit: "cylinder", cost: 140, basis: "One cylinder per 350 inches of weld" },
    { id: "weldDisc", label: "Grinding & cutting discs", unit: "each", cost: 7, basis: "One disc per 60 inches of weld" },
    { id: "weldTungsten", label: "Tungsten electrodes & collets", unit: "pack", cost: 85, basis: "One pack per 800 inches of TIG weld" },
    { id: "weldPPE", label: "PPE: helmet, gloves, jacket, sleeves", unit: "set", cost: 650, basis: "One set per job on site or in the shop" },
    { id: "weldCWB", label: "CWB welder qualification test", unit: "test", cost: 600, basis: "Four plate positions on a certified structural job" },
    { id: "weldNDT", label: "NDT: visual, PT and UT allowance", unit: "allowance", cost: 520, basis: "Pressure and sanitary joints, sampled by the inspector" },
    { id: "weldMachine", label: "Machine time, power & wear parts", unit: "allowance", cost: 180, basis: "One allowance per 400 inches of weld" },
    { id: "weldMobilise", label: "Truck, fuel & rig mobilisation", unit: "each", cost: 280, basis: "One per job; more for a remote site" },
    { id: "weldConsumables", label: "Tips, nozzles, anti-spatter, soapstone", unit: "lot", cost: 140, basis: "One lot per job" },
    { id: "weldPaint", label: "Primer & paint", unit: "allowance", cost: 160, basis: "Structural and ornamental work, one coat primer" }
  ];
  var weldingLength = (inches) => Math.min(2e4, Math.max(20, Math.round(Number(inches) || 2e3)));
  function weldingTakeoff({ areaSqft, weldInches, product, seed: seed2 = "" }) {
    const p = WELDING_PRODUCTS.find((x) => x.label === product) || WELDING_PRODUCTS[0];
    const inches = weldingLength(weldInches ?? areaSqft);
    const kind = p.kind;
    const fixed = ["weldPPE", "weldCWB", "weldNDT", "weldMobilise", "weldConsumables", "weldPaint"];
    const qty = {
      weldSteel: kind === "pipe" || kind === "aluminum" || kind === "stainless" || kind === "repair" ? kind === "repair" ? Math.round(inches * 0.2) : 0 : Math.round(inches * (kind === "erection" ? 1.8 : kind === "custom" ? 1.4 : kind === "ornamental" ? 1.2 : 1.6)),
      weldPipe: kind === "pipe" ? Math.round(inches * 1.4) : 0,
      weldAlu: kind === "aluminum" ? Math.round(inches * 0.8) : 0,
      weldStainless: kind === "stainless" ? Math.round(inches * 0.6) : 0,
      weldElectrode: ["structural", "pipe", "repair", "erection"].includes(kind) ? Math.max(1, Math.round(inches / 500)) : 0,
      weldWire: ["structural", "ornamental", "custom"].includes(kind) ? Math.max(1, Math.round(inches / 800)) : 0,
      weldTigRod: ["pipe", "aluminum", "stainless"].includes(kind) ? Math.max(1, Math.round(inches / 200)) : 0,
      weldGas: Math.max(1, Math.round(inches / 350)),
      weldDisc: Math.max(1, Math.round(inches / 60)),
      weldTungsten: ["pipe", "aluminum", "stainless"].includes(kind) ? Math.max(1, Math.round(inches / 800)) : 0,
      weldPPE: 1,
      weldCWB: ["structural", "pipe", "aluminum", "erection"].includes(kind) ? 1 : 0,
      weldNDT: ["pipe", "stainless"].includes(kind) ? 1 : 0,
      weldMachine: Math.max(1, Math.round(inches / 400)),
      weldMobilise: 1,
      weldConsumables: 1,
      weldPaint: ["structural", "ornamental", "erection", "custom"].includes(kind) ? 1 : 0
    };
    const orderSeed = seed2 || `${inches}-${p.brand}`;
    const ordered = { ...qty };
    Object.keys(qty).forEach((id) => {
      if (fixed.includes(id) || qty[id] === 0) return;
      ordered[id] = varyQty(qty[id], orderSeed, id);
    });
    const materials = buildMats5(WELDING_MATERIALS, ordered);
    return {
      units: inches,
      squares: inches,
      weldInches: inches,
      kind,
      wastePct: 5,
      product: p.label,
      materials,
      materialsTotal: sum5(materials)
    };
  }
  var TRADE_CITIES = ["Calgary", "Edmonton", "Airdrie", "St. Albert", "Spruce Grove", "Red Deer", "Lethbridge", "Medicine Hat", "Grande Prairie", "Fort McMurray"];
  var TRADE_CITY_FACTORS = {
    Calgary: 1,
    Edmonton: 0.98,
    Airdrie: 0.97,
    "St. Albert": 0.96,
    "Spruce Grove": 0.95,
    "Red Deer": 0.94,
    Lethbridge: 0.92,
    "Medicine Hat": 0.9,
    "Grande Prairie": 1.08,
    "Fort McMurray": 1.18
  };
  var TRADE_CITY_NOTES = {
    Calgary: "Metro labour \xB7 hail belt",
    Edmonton: "Metro labour, slightly under Calgary",
    Airdrie: "Calgary metro, lower travel",
    "St. Albert": "Edmonton metro",
    "Spruce Grove": "Tri-region \xB7 Edmonton metro",
    "Red Deer": "Central Alberta, mid labour",
    Lethbridge: "Southern labour \xB7 wind exposure",
    "Medicine Hat": "Lowest labour in the province",
    "Grande Prairie": "Northern labour premium",
    "Fort McMurray": "Remote labour and freight premium"
  };
  var tradeCityFactor = (city) => TRADE_CITY_FACTORS[city] ?? 0.97;
  /* Trades fall back to a 0.97 provincial factor for a town with no crew rate card. */
  var tradeCityFlagText = (city) => {
    const name = String(city || "").trim();
    if (TRADE_CITIES.some((c) => c.toLowerCase() === name.toLowerCase())) return "";
    return `No crew rate card for ${name || "this town"} \u2014 trade rates use the 0.97 provincial factor`;
  };
  var tradeCityFlagHtml = (city) => {
    const text = tradeCityFlagText(city);
    return text ? `<div class="city-flag"><span class="badge warn">Provincial average</span><span>${esc(text)}</span></div>` : "";
  };
  var TRADE_CITY_PRICE_FACTOR_MIN = {
    welding: { Lethbridge: 0.955, "Red Deer": 0.955, "Medicine Hat": 0.91 },
    steam: { Lethbridge: 0.9433, "Medicine Hat": 0.93 }
  };
  var tradeCityPriceFactor = (trade, city) => {
    const factor = tradeCityFactor(city);
    const floor = TRADE_CITY_PRICE_FACTOR_MIN[trade]?.[city];
    return floor ? Math.max(factor, floor) : factor;
  };
  var round5 = (n4) => Math.round(n4 / 5) * 5;
  var roundStep = (n4, step2) => Math.round(n4 / step2) * step2;
  var sidingCityRate = (city, product) => {
    const base = SIDING_PRODUCTS.find((p) => p.label === product)?.rate ?? 745;
    return round5(base * tradeCityFactor(city));
  };
  var hvacCityRate = (city, product) => {
    const base = HVAC_PRODUCTS.find((p) => p.label === product)?.rate ?? 3850;
    return roundStep(base * tradeCityFactor(city), 1);
  };
  var electricalCityRate = (city, product) => {
    const base = ELECTRICAL_PRODUCTS.find((p) => p.label === product)?.rate ?? 690;
    return roundStep(base * tradeCityFactor(city), 1);
  };
  var weldingCityRate = (city, product) => {
    const base = WELDING_PRODUCTS.find((p) => p.label === product)?.rate ?? 12;
    return roundStep(base * tradeCityPriceFactor("welding", city), 0.05);
  };
  var drywallCityRate = (city, product) => {
    const base = DRYWALL_PRODUCTS.find((p) => p.label === product)?.rate ?? 4.2;
    return roundStep(base * tradeCityFactor(city), 0.05);
  };
  var carpentryCityRate = (city, product) => {
    const base = CARPENTRY_PRODUCTS.find((p) => p.label === product)?.rate ?? 36;
    return roundStep(base * tradeCityFactor(city), 1);
  };
  var steamCityRate = (city, product) => {
    const base = STEAM_PRODUCTS.find((p) => p.label === product)?.rate ?? 6e3;
    return roundStep(base * tradeCityPriceFactor("steam", city), 1);
  };
  var plumbingCityRate = (city, product) => {
    const base = PLUMBING_PRODUCTS.find((p) => p.label === product)?.rate ?? 880;
    return roundStep(base * tradeCityFactor(city), 1);
  };
  var stoneCityRate = (city, product) => {
    const base = STONE_PRODUCTS.find((p) => p.label === product)?.rate ?? 41;
    return roundStep(base * tradeCityFactor(city), 1);
  };
  var sidingCityTable = () => TRADE_CITIES.map((city) => ({
    city,
    note: TRADE_CITY_NOTES[city],
    builder: sidingCityRate(city, SIDING_PRODUCTS[0].label),
    standard: sidingCityRate(city, SIDING_PRODUCTS[3].label),
    premium: sidingCityRate(city, SIDING_PRODUCTS[5].label),
    insulated: sidingCityRate(city, SIDING_PRODUCTS[9].label)
  }));
  var SIDING_LABOUR_BY_TIER = { Builder: 205, Standard: 230, Premium: 265, Insulated: 300 };
  var STONE_LABOUR_BY_KIND = { manufactured: 8.5, cast: 9.75, panel: 7.75, natural: 12.5 };
  var sidingTierOf = (product) => SIDING_PRODUCTS.find((p) => p.label === product)?.tier || "Standard";
  var stoneKindOf = (product) => STONE_PRODUCTS.find((p) => p.label === product)?.kind || "manufactured";
  var sidingLabourRate = (city, product) => round5(SIDING_LABOUR_BY_TIER[sidingTierOf(product)] * tradeCityFactor(city));
  var stoneLabourRate = (city, product) => roundStep(STONE_LABOUR_BY_KIND[stoneKindOf(product)] * tradeCityFactor(city), 0.25);
  var solarProductRate = (product) => SOLAR_PRODUCTS.find((p) => p.label === product)?.rate ?? 2800;
  var solarCityRate = (city, product) => roundStep(solarProductRate(product) * tradeCityFactor(city || "Calgary"), 5);
  var solarLabourRate = (city) => round5(815 * tradeCityFactor(city || "Calgary"));
  var HVAC_LABOUR_PER_TON = 585;
  var hvacLabourRate = (city) => round5(HVAC_LABOUR_PER_TON * tradeCityFactor(city || "Calgary"));
  var ELECTRICAL_LABOUR_PER_CIRCUIT = 210;
  var electricalLabourRate = (city) => round5(ELECTRICAL_LABOUR_PER_CIRCUIT * tradeCityFactor(city || "Calgary"));
  var PLUMBING_LABOUR_PER_FIXTURE = 225;
  var plumbingLabourRate = (city) => round5(PLUMBING_LABOUR_PER_FIXTURE * tradeCityFactor(city || "Calgary"));
  var STEAM_LABOUR_PER_ZONE = 1050;
  var steamLabourRate = (city) => round5(STEAM_LABOUR_PER_ZONE * tradeCityFactor(city || "Calgary"));
  var WELD_LABOUR_PER_INCH = 4.25;
  var weldingLabourRate = (city, product) => {
    const line2 = WELDING_PRODUCTS.find((p) => p.label === product);
    return roundStep((line2?.labour ?? WELD_LABOUR_PER_INCH) * tradeCityFactor(city || "Calgary"), 0.05);
  };
  var DRYWALL_LABOUR_PER_SQFT = 1.55;
  var drywallLabourRate = (city, product) => {
    const line2 = DRYWALL_PRODUCTS.find((p) => p.label === product);
    return roundStep((line2?.labour ?? DRYWALL_LABOUR_PER_SQFT) * tradeCityFactor(city || "Calgary"), 0.05);
  };
  var CARPENTRY_LABOUR_PER_SQFT = 11;
  var carpentryLabourRate = (city, product) => {
    const line2 = CARPENTRY_PRODUCTS.find((p) => p.label === product);
    return roundStep((line2?.labour ?? CARPENTRY_LABOUR_PER_SQFT) * tradeCityFactor(city || "Calgary"), 0.5);
  };
  var tradeLabourRate = (trade, city, product) => {
    if (trade === "siding") return sidingLabourRate(city || "Calgary", product);
    if (trade === "stone") return stoneLabourRate(city || "Calgary", product);
    if (trade === "solar") return solarLabourRate(city || "Calgary");
    if (trade === "hvac") return hvacLabourRate(city || "Calgary");
    if (trade === "electrical") return electricalLabourRate(city || "Calgary");
    if (trade === "plumbing") return plumbingLabourRate(city || "Calgary");
    if (trade === "steam") return steamLabourRate(city || "Calgary");
    if (trade === "carpentry") return carpentryLabourRate(city || "Calgary", product);
    if (trade === "drywall") return drywallLabourRate(city || "Calgary", product);
    if (trade === "welding") return weldingLabourRate(city || "Calgary", product);
    if (trade === "windows") return windowsLabourRate(city || "Calgary", product);
    if (trade === "eavestrough") return eavestroughLabourRate(city || "Calgary", product);
    if (trade === "painting") return paintingLabourRate(city || "Calgary", product);
    if (trade === "insulation") return insulationLabourRate(city || "Calgary", product);
    if (trade === "concrete") return concreteLabourRate(city || "Calgary", product);
    return null;
  };
  var sidingLabourTable = () => TRADE_CITIES.map((city) => ({
    city,
    note: TRADE_CITY_NOTES[city],
    builder: sidingLabourRate(city, SIDING_PRODUCTS[0].label),
    standard: sidingLabourRate(city, SIDING_PRODUCTS[3].label),
    premium: sidingLabourRate(city, SIDING_PRODUCTS[5].label),
    insulated: sidingLabourRate(city, SIDING_PRODUCTS[9].label)
  }));
  var stoneLabourTable = () => TRADE_CITIES.map((city) => ({
    city,
    note: TRADE_CITY_NOTES[city],
    manufactured: stoneLabourRate(city, STONE_PRODUCTS[0].label),
    cast: stoneLabourRate(city, STONE_PRODUCTS[5].label),
    panel: stoneLabourRate(city, STONE_PRODUCTS[6].label),
    natural: stoneLabourRate(city, STONE_PRODUCTS[9].label)
  }));
  var hvacCityTable = () => TRADE_CITIES.map((city) => ({
    city,
    note: TRADE_CITY_NOTES[city],
    value: hvacCityRate(city, HVAC_PRODUCTS[0].label),
    standard: hvacCityRate(city, HVAC_PRODUCTS[3].label),
    premium: hvacCityRate(city, HVAC_PRODUCTS[5].label),
    heatPump: hvacCityRate(city, HVAC_PRODUCTS[7].label),
    labour: hvacLabourRate(city)
  }));
  var electricalCityTable = () => TRADE_CITIES.map((city) => ({
    city,
    note: TRADE_CITY_NOTES[city],
    hundred: electricalCityRate(city, ELECTRICAL_PRODUCTS.find((p) => p.service === 100).label),
    standard: electricalCityRate(city, ELECTRICAL_PRODUCTS[0].label),
    premium: electricalCityRate(city, ELECTRICAL_PRODUCTS.find((p) => p.kind === "smart").label),
    ev: electricalCityRate(city, ELECTRICAL_PRODUCTS.find((p) => p.kind === "ev").label),
    labour: electricalLabourRate(city)
  }));
  var weldingCityTable = () => TRADE_CITIES.map((city) => ({
    city,
    note: TRADE_CITY_NOTES[city],
    value: weldingCityRate(city, WELDING_PRODUCTS[0].label),
    pipe: weldingCityRate(city, WELDING_PRODUCTS[1].label),
    alu: weldingCityRate(city, WELDING_PRODUCTS[2].label),
    stainless: weldingCityRate(city, WELDING_PRODUCTS[3].label),
    labour: weldingLabourRate(city, WELDING_PRODUCTS[0].label)
  }));
  var drywallCityTable = () => TRADE_CITIES.map((city) => ({
    city,
    note: TRADE_CITY_NOTES[city],
    value: drywallCityRate(city, DRYWALL_PRODUCTS[0].label),
    fire: drywallCityRate(city, DRYWALL_PRODUCTS[1].label),
    level5: drywallCityRate(city, DRYWALL_PRODUCTS[3].label),
    sound: drywallCityRate(city, DRYWALL_PRODUCTS[6].label),
    labour: drywallLabourRate(city, DRYWALL_PRODUCTS[0].label)
  }));
  var carpentryCityTable = () => TRADE_CITIES.map((city) => ({
    city,
    note: TRADE_CITY_NOTES[city],
    value: carpentryCityRate(city, CARPENTRY_PRODUCTS[6].label),
    house: carpentryCityRate(city, CARPENTRY_PRODUCTS[0].label),
    handcut: carpentryCityRate(city, CARPENTRY_PRODUCTS[1].label),
    deck: carpentryCityRate(city, CARPENTRY_PRODUCTS[3].label),
    timber: carpentryCityRate(city, CARPENTRY_PRODUCTS[7].label),
    labour: carpentryLabourRate(city, CARPENTRY_PRODUCTS[0].label)
  }));
  var steamCityTable = () => TRADE_CITIES.map((city) => ({
    city,
    note: TRADE_CITY_NOTES[city],
    value: steamCityRate(city, STEAM_PRODUCTS[6].label),
    infloor: steamCityRate(city, STEAM_PRODUCTS[0].label),
    radiator: steamCityRate(city, STEAM_PRODUCTS[1].label),
    combi: steamCityRate(city, STEAM_PRODUCTS[2].label),
    steam: steamCityRate(city, STEAM_PRODUCTS[3].label),
    labour: steamLabourRate(city)
  }));
  var plumbingCityTable = () => TRADE_CITIES.map((city) => ({
    city,
    note: TRADE_CITY_NOTES[city],
    value: plumbingCityRate(city, PLUMBING_PRODUCTS[6].label),
    standard: plumbingCityRate(city, PLUMBING_PRODUCTS[0].label),
    premium: plumbingCityRate(city, PLUMBING_PRODUCTS[2].label),
    tankless: plumbingCityRate(city, PLUMBING_PRODUCTS[3].label),
    labour: plumbingLabourRate(city)
  }));
  var solarCityTable = () => TRADE_CITIES.map((city) => ({
    city,
    note: TRADE_CITY_NOTES[city],
    value: solarCityRate(city, SOLAR_PRODUCTS[0].label),
    standard: solarCityRate(city, SOLAR_PRODUCTS[2].label),
    premium: solarCityRate(city, SOLAR_PRODUCTS[5].label),
    labour: solarLabourRate(city)
  }));
  var stoneCityTable = () => TRADE_CITIES.map((city) => ({
    city,
    note: TRADE_CITY_NOTES[city],
    manufactured: stoneCityRate(city, STONE_PRODUCTS[0].label),
    premium: stoneCityRate(city, STONE_PRODUCTS[5].label),
    panel: stoneCityRate(city, STONE_PRODUCTS[6].label),
    natural: stoneCityRate(city, STONE_PRODUCTS[9].label)
  }));
  var WINDOWS_PRODUCTS = [
    { label: "Gentek \xB7 vinyl slider \xB7 double-pane \xB7 retrofit", brand: "Gentek", tier: "Builder", kind: "window", rate: 640, labour: 170, unitCost: 235 },
    { label: "Ply Gem \xB7 vinyl slider \xB7 triple-pane \xB7 ENERGY STAR", brand: "Ply Gem", tier: "Builder", kind: "window", rate: 720, labour: 180, unitCost: 285 },
    { label: "Gentek \xB7 vinyl casement \xB7 triple-pane \xB7 Low-E argon", brand: "Gentek", tier: "Standard", kind: "window", rate: 880, labour: 235, unitCost: 345 },
    { label: "All Weather Windows \xB7 vinyl double-hung \xB7 triple-pane", brand: "All Weather Windows", tier: "Standard", kind: "window", rate: 940, labour: 250, unitCost: 370 },
    { label: "Durabuilt \xB7 hybrid wood-interior \xB7 triple-pane", brand: "Durabuilt", tier: "Premium", kind: "window", rate: 1380, labour: 350, unitCost: 600 },
    { label: "JELD-WEN \xB7 fibreglass frame \xB7 triple-pane \xB7 full-frame", brand: "JELD-WEN", tier: "Premium", kind: "window", rate: 1600, labour: 405, unitCost: 690 },
    { label: "Pella \xB7 aluminum-clad wood \xB7 triple-pane \xB7 custom", brand: "Pella", tier: "Premium", kind: "window", rate: 2250, labour: 540, unitCost: 900 },
    { label: "Marvin \xB7 bay or bow \xB7 three-lite \xB7 triple-pane", brand: "Marvin", tier: "Premium", kind: "bay", rate: 5e3, labour: 1050, unitCost: 2e3 },
    { label: "Masonite \xB7 steel entry door \xB7 insulated \xB7 prehung", brand: "Masonite", tier: "Standard", kind: "door", rate: 1850, labour: 420, unitCost: 840 },
    { label: "Therma-Tru \xB7 fibreglass entry door \xB7 insulated \xB7 prehung", brand: "Therma-Tru", tier: "Premium", kind: "door", rate: 2650, labour: 570, unitCost: 1250 },
    { label: "Lux Windows \xB7 patio sliding door \xB7 vinyl \xB7 double-pane", brand: "Lux Windows", tier: "Standard", kind: "patio", rate: 2900, labour: 680, unitCost: 1380 }
  ];
  var WINDOWS_MATERIALS = [
    { id: "windowUnit", label: "Window or door unit", unit: "opening", cost: 395, basis: "One per opening \xB7 cost follows the picked line" },
    { id: "winCapping", label: "Exterior capping coil (aluminum)", unit: "50 ft roll", cost: 78, basis: "1 roll per 4 openings \u2014 head, sill and jamb caps" },
    { id: "winTrim", label: "Interior casing & jamb extension", unit: `12'6" piece`, cost: 14, basis: "2 pieces per opening" },
    { id: "winFoam", label: "Low-expansion window foam", unit: "tube", cost: 10, basis: "1 tube per opening, not the expanding door foam" },
    { id: "winFlashing", label: "Sill pan & flashing tape", unit: "roll (100 ft)", cost: 38, basis: "1 roll per 10 openings, lapped at the head and sill" },
    { id: "winSealant", label: "Exterior sealant", unit: "tube", cost: 11.5, basis: "1 tube per 3 openings" },
    { id: "winShims", label: "Shims, screws & anchors", unit: "set", cost: 9, basis: "1 set per opening" },
    { id: "winScreens", label: "Screens & hardware", unit: "set", cost: 22, basis: "Optional \u2014 most lines ship the screen with the unit" },
    { id: "winHeader", label: "Header / lintel reinforcement", unit: "each", cost: 120, basis: "Optional \u2014 add where an opening is widened or a bay is cut in" },
    { id: "winDisposal", label: "Old unit removal & disposal", unit: "opening", cost: 18, basis: "1 per opening, glass and frame to the bin" },
    { id: "winPermit", label: "Building permit allowance (opening change only)", unit: "allowance", cost: 90, basis: "Only where an opening, egress or the envelope changes \u2014 not on a straight like-for-like replacement" },
    { id: "winEgress", label: "Egress window well (optional)", unit: "each", cost: 0, basis: "Add where a basement sleeping room needs a new well" }
  ];
  function windowsTakeoff({ areaSqft, openings: openingsIn, roughAreaSqft, product, seed: seed2 = "", permit = false }) {
    const p = WINDOWS_PRODUCTS.find((x) => x.label === product) || WINDOWS_PRODUCTS[0];
    const openings = Math.max(1, Math.min(60, Math.round(Number(openingsIn ?? areaSqft) || 12)));
    const rough = Math.max(0, Number(roughAreaSqft) || 0);
    const qty = {
      windowUnit: openings,
      winCapping: Math.ceil(openings / 4),
      winTrim: openings * 2,
      winFoam: openings,
      winFlashing: Math.max(1, Math.ceil(openings / 10)),
      winSealant: Math.ceil(openings / 3),
      winShims: openings,
      winScreens: 0,
      winHeader: 0,
      winDisposal: openings,
      winPermit: permit ? 1 : 0,
      winEgress: 0
    };
    const orderSeed = seed2 || `${openings}-${product || ""}`;
    const fixed = ["windowUnit", "winTrim", "winFoam", "winShims", "winScreens", "winDisposal", "winPermit", "winEgress"];
    const ordered = { ...qty };
    Object.keys(qty).forEach((id) => {
      if (fixed.includes(id)) return;
      ordered[id] = varyQty(qty[id], orderSeed, id);
    });
    const materials = buildMats5(WINDOWS_MATERIALS, ordered, { windowUnit: p.unitCost });
    return {
      units: openings,
      squares: openings,
      openings,
      roughAreaSqft: round2(rough),
      wastePct: 0,
      product: p.label,
      materials,
      materialsTotal: sum5(materials)
    };
  }
  var windowsProductRate = (product) => WINDOWS_PRODUCTS.find((p) => p.label === product)?.rate ?? 880;
  var windowsCityRate = (city, product) => round5(windowsProductRate(product) * tradeCityFactor(city || "Calgary"));
  var eavestroughProductRate = (product) => eavestroughBaseRate(product);
  var paintingProductRate = (product) => paintingBaseRate(product);
  var insulationProductRate = (product) => insulationBaseRate(product);
  var concreteProductRate = (product) => concreteBaseRate(product);
  var windowsLabourRate = (city, product) => {
    const line2 = WINDOWS_PRODUCTS.find((p) => p.label === product);
    return round5((line2?.labour ?? 275) * tradeCityFactor(city || "Calgary"));
  };
  var windowsCityTable = () => TRADE_CITIES.map((city) => ({
    city,
    note: TRADE_CITY_NOTES[city],
    value: windowsCityRate(city, WINDOWS_PRODUCTS[0].label),
    standard: windowsCityRate(city, WINDOWS_PRODUCTS[3].label),
    premium: windowsCityRate(city, WINDOWS_PRODUCTS[5].label),
    door: windowsCityRate(city, WINDOWS_PRODUCTS[8].label),
    patio: windowsCityRate(city, WINDOWS_PRODUCTS[10].label),
    labour: windowsLabourRate(city, WINDOWS_PRODUCTS[1].label)
  }));
  var eavestroughCityRate = (city, product) => round2(roundStep(eavestroughBaseRate(product) * tradeCityFactor(city || "Calgary"), 0.25));
  var eavestroughLabourRate = (city, product) => round2(roundStep(eavestroughLabourBase(product) * tradeCityFactor(city || "Calgary"), 0.25));
  var eavestroughCityTable = () => TRADE_CITIES.map((city) => ({
    city,
    note: TRADE_CITY_NOTES[city],
    value: eavestroughCityRate(city, EAVESTROUGH_PRODUCTS[0].label),
    standard: eavestroughCityRate(city, EAVESTROUGH_PRODUCTS[1].label),
    premium: eavestroughCityRate(city, EAVESTROUGH_PRODUCTS[3].label),
    copper: eavestroughCityRate(city, EAVESTROUGH_PRODUCTS[6].label),
    labour: eavestroughLabourRate(city, EAVESTROUGH_PRODUCTS[0].label)
  }));
  var paintingCityRate = (city, product) => round2(roundStep(paintingBaseRate(product) * tradeCityFactor(city || "Calgary"), 0.25));
  var paintingLabourRate = (city, product) => round2(roundStep(paintingLabourBase(product) * tradeCityFactor(city || "Calgary"), 0.05));
  var paintingCityTable = () => TRADE_CITIES.map((city) => ({
    city,
    note: TRADE_CITY_NOTES[city],
    value: paintingCityRate(city, PAINTING_PRODUCTS[0].label),
    ceiling: paintingCityRate(city, PAINTING_PRODUCTS[1].label),
    trim: paintingCityRate(city, PAINTING_PRODUCTS[2].label),
    exterior: paintingCityRate(city, PAINTING_PRODUCTS[4].label),
    labour: paintingLabourRate(city, PAINTING_PRODUCTS[0].label)
  }));
  var insulationCityRate = (city, product) => round2(roundStep(insulationBaseRate(product) * tradeCityFactor(city || "Calgary"), 0.05));
  var insulationLabourRate = (city, product) => round2(roundStep(insulationLabourBase(product) * tradeCityFactor(city || "Calgary"), 0.05));
  var insulationCityTable = () => TRADE_CITIES.map((city) => ({
    city,
    note: TRADE_CITY_NOTES[city],
    value: insulationCityRate(city, INSULATION_PRODUCTS[0].label),
    cellulose: insulationCityRate(city, INSULATION_PRODUCTS[1].label),
    removal: insulationCityRate(city, INSULATION_PRODUCTS[2].label),
    foam: insulationCityRate(city, INSULATION_PRODUCTS[3].label),
    labour: insulationLabourRate(city, INSULATION_PRODUCTS[0].label)
  }));
  var concreteCityRate = (city, product) => round2(roundStep(concreteBaseRate(product) * tradeCityFactor(city || "Calgary"), 0.25));
  var concreteLabourRate = (city, product) => round2(roundStep(concreteLabourBase(product) * tradeCityFactor(city || "Calgary"), 0.25));
  var concreteCityTable = () => TRADE_CITIES.map((city) => ({
    city,
    note: TRADE_CITY_NOTES[city],
    value: concreteCityRate(city, CONCRETE_PRODUCTS[0].label),
    sidewalk: concreteCityRate(city, CONCRETE_PRODUCTS[1].label),
    garage: concreteCityRate(city, CONCRETE_PRODUCTS[2].label),
    stamped: concreteCityRate(city, CONCRETE_PRODUCTS[3].label),
    labour: concreteLabourRate(city, CONCRETE_PRODUCTS[0].label)
  }));
  var TRADES = {
    roofing: {
      id: "roofing",
      label: "Roofing",
      short: "Roof",
      portal: "Tiger Striped",
      productLabel: "Roofing product",
      measuredLabel: "Measured roof area (sq ft)",
      measuredHint: "Sloped area measured on site. Bundles, underlayment, ice & water and flashing all follow from this.",
      unit: "bundle",
      unitMany: "bundles",
      unitShort: "bundle",
      unitPill: "bundles",
      rateLabel: "Base price per square (CAD)",
      rateHint: "Architectural shingle rate per square from the updated 2026 Alberta city table, before the pitch premium.",
      products: SHINGLE_LABELS,
      materials: (qty) => buildMats5([], qty),
      rateRange: [ARCH_RATE_MIN, ARCH_RATE_MAX]
    },
    siding: {
      id: "siding",
      label: "Siding (vinyl)",
      short: "Siding",
      portal: "Tiger Striped",
      productLabel: "Vinyl siding product",
      measuredLabel: "Siding area (sq ft)",
      measuredHint: "Wall area excluding openings can be measured from the drawings; the takeoff adds waste and the accessory lengths.",
      unit: "square",
      unitMany: "squares",
      unitShort: "sq",
      unitPill: "squares",
      rateLabel: "Price per square (CAD)",
      rateHint: "Installed price per 100 sq ft of wall. Vinyl runs $620\u2013$1,350 per square depending on line.",
      products: SIDING_PRODUCTS.map((p) => p.label),
      rateRange: [450, 1600]
    },
    stone: {
      id: "stone",
      label: "Masonry stone",
      short: "Stone",
      portal: "Tiger Striped",
      productLabel: "Stone type",
      measuredLabel: "Stone area (sq ft)",
      measuredHint: "Face area of the stone veneer, measured on site. Lath, scratch coat, ties and flashing follow from it.",
      unit: "sq ft",
      unitMany: "sq ft",
      unitShort: "sq ft",
      unitPill: "sq ft",
      rateLabel: "Price per sq ft (CAD)",
      rateHint: "Installed price per square foot of veneer. Manufactured stone runs $37\u2013$43, natural veneer $63\u2013$66.",
      products: STONE_PRODUCTS.map((p) => p.label),
      rateRange: [15, 75]
    },
    solar: {
      id: "solar",
      label: "Solar (PV)",
      short: "Solar",
      portal: "Tiger Striped",
      productLabel: "Solar panel line",
      measuredLabel: "Roof area for panels (sq ft)",
      measuredHint: "Usable south, west or east roof area for the array. Panel count, kW, racking, wiring and permits all follow from it.",
      unit: "kW",
      unitMany: "kW",
      unitShort: "kW",
      unitPill: "kW",
      rateLabel: "Installed price per kW (CAD)",
      rateHint: "Fully installed price per kW DC \u2014 panels, inverter, racking, wiring, permits and commissioning. Alberta runs $2,450\u2013$3,250/kW in 2026.",
      products: SOLAR_PRODUCTS.map((p) => p.label),
      rateRange: [1800, 4200]
    },
    hvac: {
      id: "hvac",
      label: "Heating & cooling",
      short: "HVAC",
      portal: "Tiger Striped",
      productLabel: "System line (furnace + cooling)",
      measuredLabel: "Conditioned floor area (sq ft)",
      measuredHint: "Floor area the system conditions. Heat loss sizes the furnace, about one ton of cooling per 600 sq ft sizes the coil and condenser, and the supply runs size the sheet metal.",
      unit: "ton",
      unitMany: "tons",
      unitShort: "ton",
      unitPill: "tons",
      rateLabel: "Installed price per ton (CAD)",
      rateHint: "Installed price for the system per ton of cooling \u2014 furnace or air handler, coil, condenser, thermostat, sheet metal and permits. Alberta runs $3,850\u2013$4,500 a ton in 2026.",
      products: HVAC_PRODUCTS.map((p) => p.label),
      rateRange: [3e3, 5400]
    },
    electrical: {
      id: "electrical",
      label: "Electrical",
      short: "Electrical",
      portal: "Tiger Striped",
      productLabel: "Service & panel line",
      measuredLabel: "Finished floor area (sq ft)",
      measuredHint: "Finished floor area the wiring serves. One branch circuit per 70 sq ft is the working rule, so a 2,000 sq ft house is about 29 circuits \u2014 receptacles, lighting, dedicated appliances, smoke/CO and the service.",
      unit: "circuit",
      unitMany: "circuits",
      unitShort: "circuit",
      unitPill: "circuits",
      rateLabel: "Installed price per circuit (CAD)",
      rateHint: "Installed price per branch circuit \u2014 service and panel, copper branch cable, boxes, devices, AFCI/GFCI protection, smoke/CO, permit and inspection. Alberta rewires run $600\u2013$780 a circuit in 2026.",
      products: ELECTRICAL_PRODUCTS.map((p) => p.label),
      rateRange: [480, 950]
    },
    plumbing: {
      id: "plumbing",
      label: "Plumbing",
      short: "Plumbing",
      portal: "Tiger Striped",
      productLabel: "System line (pipe + water heater)",
      measuredLabel: "Finished floor area (sq ft)",
      measuredHint: "Finished floor area the plumbing serves. About one fixture per 190 sq ft \u2014 kitchen, laundry and a bathroom group per bath \u2014 so a 2,000 sq ft house is about thirteen fixtures.",
      unit: "fixture",
      unitMany: "fixtures",
      unitShort: "fixture",
      unitPill: "fixtures",
      rateLabel: "Installed price per fixture (CAD)",
      rateHint: "Installed price per fixture \u2014 potable pipe, drain and vent, stops and supplies, the water heater with its TPR and pan, permit and inspection. Alberta runs $790\u2013$1,040 a fixture in 2026.",
      products: PLUMBING_PRODUCTS.map((p) => p.label),
      rateRange: [600, 1200]
    },
    steam: {
      id: "steam",
      label: "Steamfitting",
      short: "Steamfitting",
      portal: "Tiger Striped",
      productLabel: "Hydronic or steam system line",
      measuredLabel: "Heated floor area (sq ft)",
      measuredHint: "Floor area the system heats. About one thermostat zone per 750 sq ft plus the boiler zone, so a 2,000 sq ft house is four zones.",
      unit: "zone",
      unitMany: "zones",
      unitShort: "zone",
      unitPill: "zones",
      rateLabel: "Installed price per zone (CAD)",
      rateHint: "Installed price per zone \u2014 the condensing boiler, loops, manifold, circulators, expansion and air separation, controls, venting, gas piping, ABSA registration and the mechanical permit. Alberta runs $5,200\u2013$6,600 a zone in 2026.",
      products: STEAM_PRODUCTS.map((p) => p.label),
      rateRange: [4e3, 8e3]
    },
    carpentry: {
      id: "carpentry",
      label: "Carpentry",
      short: "Carpentry",
      portal: "Tiger Striped",
      productLabel: "Framing scope & material package",
      measuredLabel: "Floor area to frame (sq ft)",
      measuredHint: "Floor area the frame carries, basement to roof. Framing is priced by the square foot, with the lumber, beams, sheathing, trusses, connectors and permit inside the rate.",
      unit: "sq ft",
      unitMany: "sq ft",
      unitShort: "sq ft",
      unitPill: "sq ft",
      rateLabel: "Installed price per sq ft (CAD)",
      rateHint: "Installed price per square foot framed: dimension lumber, engineered beams and posts, sheathing, trusses or rafters, housewrap, connectors, fasteners and the building permit. Alberta runs $17\u2013$50 a square foot depending on the scope in 2026.",
      products: CARPENTRY_PRODUCTS.map((p) => p.label),
      rateRange: [10, 60]
    },
    drywall: {
      id: "drywall",
      label: "Drywall",
      short: "Drywall",
      portal: "Tiger Striped",
      productLabel: "Board type & level of finish",
      measuredLabel: "Drywall area (sq ft)",
      measuredHint: "Wall and ceiling surface to be boarded and finished: about 2.5 sq ft of wall plus 1 sq ft of ceiling for every sq ft of floor, so a 2,000 sq ft house is roughly 6,800 sq ft of board.",
      unit: "sq ft",
      unitMany: "sq ft",
      unitShort: "sq ft",
      unitPill: "sq ft",
      rateLabel: "Installed price per sq ft (CAD)",
      rateHint: "Installed price per square foot of board: the gypsum board, screws, joint compound, tape, corner bead, texture where specified, labour to hang, tape, coat and sand, and cleanup. Alberta runs $4.00\u2013$14.00 a square foot depending on board type and finish level, including specialty sound-dampening and patch work, in 2026.",
      products: DRYWALL_PRODUCTS.map((p) => p.label),
      rateRange: [2, 16]
    },
    welding: {
      id: "welding",
      label: "Welding",
      short: "Welding",
      portal: "Tiger Striped",
      productLabel: "Process, material & certification",
      measuredLabel: "Weld length (inches)",
      measuredHint: "Total length of finished weld on the job, counted from the drawings: every fillet, groove, tack and repair. A 2,000 inch structural package is roughly three weeks of shop work for one welder.",
      unit: "weld inch",
      unitMany: "weld inches",
      unitShort: "in",
      unitPill: "weld in",
      rateLabel: "Installed price per weld inch (CAD)",
      rateHint: "Installed price per inch of finished weld: steel, pipe, filler metal, shielding gas, discs, CWB qualification, NDT where required, machine time, mobilisation and paint. Alberta runs $10.50\u2013$18 an inch depending on process and material in 2026.",
      products: WELDING_PRODUCTS.map((p) => p.label),
      rateRange: [6, 24]
    },
    windows: {
      id: "windows",
      label: "Windows & doors",
      short: "Windows",
      portal: "Tiger Striped",
      productLabel: "Window or door line",
      measuredLabel: "Windows and doors (openings)",
      measuredHint: "Count the openings, not the glass: a window, a patio slider or an entry door is one opening. Capping, casing, flashing, foam, sealant, screens and disposal all follow from that count; a permit allowance is added only where an opening, egress or the envelope changes.",
      unit: "opening",
      unitMany: "openings",
      unitShort: "opening",
      unitPill: "openings",
      rateLabel: "Installed price per opening (CAD)",
      rateHint: "Installed price for one opening \u2014 the unit, exterior capping, interior casing, flashing, foam, sealant, shims, screen and hardware, and the old unit out; a permit allowance applies only where the opening, egress or envelope changes. Alberta runs $640\u2013$2,250 a window and $1,850\u2013$2,900 a door in 2026.",
      products: WINDOWS_PRODUCTS.map((p) => p.label),
      rateRange: [400, 6e3]
    },
    eavestrough: {
      id: "eavestrough",
      label: "Eavestrough",
      short: "Eavestrough",
      portal: "Tiger Striped",
      productLabel: "Trough profile",
      measuredLabel: "Eavestrough run (linear ft)",
      measuredHint: "Measure the trough run along the fascia, corner to corner, and count the downspouts. Hangers, pipe, outlets, elbows, corners, caps and sealant all follow from that length.",
      unit: "linear ft",
      unitMany: "linear ft",
      unitShort: "ft",
      unitPill: "LF",
      rateLabel: "Installed price per linear ft (CAD)",
      rateHint: "Installed price per linear foot of formed trough \u2014 coil, hangers, downspouts, outlets, elbows, corners, caps, sealant, fasteners and the old run removed. Alberta runs $9.50\u2013$21 a foot in aluminum and steel, and $38 for copper, in 2026.",
      products: EAVESTROUGH_PRODUCTS.map((p) => p.label),
      rateRange: [6, 60]
    },
    painting: {
      id: "painting",
      label: "Painting",
      short: "Painting",
      portal: "Tiger Striped",
      productLabel: "Painting scope & finish",
      measuredLabel: "Painting area (sq ft)",
      measuredHint: "The surface to be painted, measured wall by wall: wall area plus ceiling where it is included. Coat count, paint volume, tape, masking, caulk and cleanup all follow from it.",
      unit: "sq ft",
      unitMany: "sq ft",
      unitShort: "sq ft",
      unitPill: "sq ft",
      rateLabel: "Installed price per sq ft (CAD)",
      rateHint: "Installed price per square foot for two coats \u2014 preparation, paint, primer where bare, tape, masking, caulk, sanding, rollers, drop sheets and cleanup. Alberta runs $3.95\u2013$7.75 a square foot depending on the surface in 2026.",
      products: PAINTING_PRODUCTS.map((p) => p.label),
      rateRange: [2, 12]
    },
    insulation: {
      id: "insulation",
      label: "Insulation & air sealing",
      short: "Insulation",
      portal: "Tiger Striped",
      productLabel: "Insulation line & target R-value",
      measuredLabel: "Area to insulate (sq ft)",
      measuredHint: "The attic floor, wall or ceiling area that gets insulated. Insulation volume, air-seal cans, baffles, hatch cover, membrane and disposal all follow from it.",
      unit: "sq ft",
      unitMany: "sq ft",
      unitShort: "sq ft",
      unitPill: "sq ft",
      rateLabel: "Installed price per sq ft (CAD)",
      rateHint: "Installed price per square foot \u2014 insulation to the named R-value, air sealing, baffles, hatch cover, respirator and cleanup, and removal of the old material where the scope calls for it. Alberta runs $2.75\u2013$6.25 a square foot in 2026.",
      products: INSULATION_PRODUCTS.map((p) => p.label),
      rateRange: [1, 10]
    },
    concrete: {
      id: "concrete",
      label: "Concrete flatwork",
      short: "Concrete",
      portal: "Tiger Striped",
      productLabel: "Slab & finish",
      measuredLabel: "Slab area (sq ft)",
      measuredHint: "The finished slab area, length times width. Concrete volume, mesh, granular base, forms, sealer and curing all follow from it, so measure the slab, not the yard.",
      unit: "sq ft",
      unitMany: "sq ft",
      unitShort: "sq ft",
      unitPill: "sq ft",
      rateLabel: "Installed price per sq ft (CAD)",
      rateHint: "Installed price per square foot of finished slab \u2014 ready-mix concrete, reinforcing, compacted base, forms, sealer, curing, finishing and the permit allowance. Alberta runs $12.50\u2013$22 a square foot in 2026.",
      products: CONCRETE_PRODUCTS.map((p) => p.label),
      rateRange: [8, 30]
    }
  };
  var TRADE_IDS = ["roofing", "siding", "stone", "solar", "hvac", "electrical", "plumbing", "steam", "carpentry", "drywall", "welding", "windows", "eavestrough", "painting", "insulation", "concrete"];
  var tradeOf = (jobOrId) => {
    const id = typeof jobOrId === "string" ? jobOrId : jobOrId?.trade;
    return TRADES[id] || TRADES.roofing;
  };
  var tradeUnit = (jobOrId) => tradeOf(jobOrId).unitMany;
  var tradeLabel = (jobOrId) => tradeOf(jobOrId).label;
  var sidingProductRate = (label) => SIDING_PRODUCTS.find((p) => p.label === label)?.rate ?? 700;
  var stoneProductRate = (label) => STONE_PRODUCTS.find((p) => p.label === label)?.rate ?? 41;
  var hvacProductRate = (label) => HVAC_PRODUCTS.find((p) => p.label === label)?.rate ?? 3850;
  var electricalProductRate = (label) => ELECTRICAL_PRODUCTS.find((p) => p.label === label)?.rate ?? 690;
  var plumbingProductRate = (label) => PLUMBING_PRODUCTS.find((p) => p.label === label)?.rate ?? 880;
  var steamProductRate = (label) => STEAM_PRODUCTS.find((p) => p.label === label)?.rate ?? 6e3;
  var carpentryProductRate = (label) => CARPENTRY_PRODUCTS.find((p) => p.label === label)?.rate ?? 36;
  var drywallProductRate = (label) => DRYWALL_PRODUCTS.find((p) => p.label === label)?.rate ?? 4.2;
  var weldingProductRate = (label) => WELDING_PRODUCTS.find((p) => p.label === label)?.rate ?? 12;
  function tradeEstimate(opts = {}) {
    const tk = tradeEstimateRaw(opts);
    if (!tk || !Array.isArray(tk.materials) || !tk.materials.length) return tk;
    const branded = applyBrandPricing(opts.trade || "roofing", opts.product, tk.materials);
    /* A cost saved against the supplier that carries the line is what the job
       actually pays, so it wins over the list and product pricing. */
    const materials = typeof applySupplierPrices === "function" ? applySupplierPrices(opts.trade || "roofing", branded) : branded;
    return { ...tk, materials, materialsTotal: sum5(materials) };
  }
  function tradeEstimateRaw({ trade = "roofing", areaSqft, openings, roughAreaSqft, weldInches, product, style, rate, pitch, seed: seed2 = "", permit = false }) {
    const t = tradeOf(trade);
    if (trade === "siding") {
      const tk = sidingTakeoff({ areaSqft, product, style, seed: seed2 });
      const r = Number(rate) || sidingProductRate(product);
      return { ...tk, rate: r, estimate: round2(tk.squares * r), units: tk.squares };
    }
    if (trade === "stone") {
      const tk = stoneTakeoff({ areaSqft, product, seed: seed2 });
      const r = Number(rate) || stoneProductRate(product);
      return { ...tk, rate: r, estimate: round2(tk.units * r), units: tk.units };
    }
    if (trade === "solar") {
      const tk = solarTakeoff({ areaSqft, product, seed: seed2 });
      const r = Number(rate) || solarProductRate(product);
      return { ...tk, rate: r, estimate: round2(tk.units * r), units: tk.units };
    }
    if (trade === "hvac") {
      const tk = hvacTakeoff({ areaSqft, product, seed: seed2 });
      const r = Number(rate) || hvacProductRate(product);
      return { ...tk, rate: r, estimate: round2(tk.units * r), units: tk.units };
    }
    if (trade === "electrical") {
      const tk = electricalTakeoff({ areaSqft, product, seed: seed2 });
      const r = Number(rate) || electricalProductRate(product);
      return { ...tk, rate: r, estimate: round2(tk.units * r), units: tk.units };
    }
    if (trade === "plumbing") {
      const tk = plumbingTakeoff({ areaSqft, product, seed: seed2 });
      const r = Number(rate) || plumbingProductRate(product);
      return { ...tk, rate: r, estimate: round2(tk.units * r), units: tk.units };
    }
    if (trade === "steam") {
      const tk = steamTakeoff({ areaSqft, product, seed: seed2 });
      const r = Number(rate) || steamProductRate(product);
      return { ...tk, rate: r, estimate: round2(tk.units * r), units: tk.units };
    }
    if (trade === "carpentry") {
      const tk = carpentryTakeoff({ areaSqft, product, seed: seed2 });
      const r = Number(rate) || carpentryProductRate(product);
      return { ...tk, rate: r, estimate: round2(tk.units * r), units: tk.units };
    }
    if (trade === "drywall") {
      const tk = drywallTakeoff({ areaSqft, product, seed: seed2 });
      const r = Number(rate) || drywallProductRate(product);
      return { ...tk, rate: r, estimate: round2(tk.units * r), units: tk.units };
    }
    if (trade === "welding") {
      const tk = weldingTakeoff({ areaSqft, weldInches, product, seed: seed2 });
      const r = Number(rate) || weldingProductRate(product);
      return { ...tk, rate: r, estimate: round2(tk.units * r), units: tk.units };
    }
    if (trade === "windows") {
      const tk = windowsTakeoff({ areaSqft, openings, roughAreaSqft, product, seed: seed2, permit });
      const r = Number(rate) || windowsProductRate(product);
      return { ...tk, rate: r, estimate: round2(tk.units * r), units: tk.units };
    }
    if (trade === "eavestrough") {
      const tk = eavestroughTakeoff({ areaSqft, product, seed: seed2 });
      const r = Number(rate) || eavestroughProductRate(product);
      return { ...tk, rate: r, estimate: round2(tk.units * r), units: tk.units };
    }
    if (trade === "painting") {
      const tk = paintingTakeoff({ areaSqft, product, seed: seed2 });
      const r = Number(rate) || paintingProductRate(product);
      return { ...tk, rate: r, estimate: round2(tk.units * r), units: tk.units };
    }
    if (trade === "insulation") {
      const tk = insulationTakeoff({ areaSqft, product, seed: seed2 });
      const r = Number(rate) || insulationProductRate(product);
      return { ...tk, rate: r, estimate: round2(tk.units * r), units: tk.units };
    }
    if (trade === "concrete") {
      const tk = concreteTakeoff({ areaSqft, product, seed: seed2 });
      const r = Number(rate) || concreteProductRate(product);
      return { ...tk, rate: r, estimate: round2(tk.units * r), units: tk.units };
    }
    return null;
  }
  var tradeMaterials = (trade) => trade === "siding" ? SIDING_MATERIALS : trade === "stone" ? STONE_MATERIALS : trade === "solar" ? SOLAR_MATERIALS : trade === "hvac" ? HVAC_MATERIALS : trade === "electrical" ? ELECTRICAL_MATERIALS : trade === "plumbing" ? PLUMBING_MATERIALS : trade === "steam" ? STEAM_MATERIALS : trade === "carpentry" ? CARPENTRY_MATERIALS : trade === "drywall" ? DRYWALL_MATERIALS : trade === "welding" ? WELDING_MATERIALS : trade === "windows" ? WINDOWS_MATERIALS : trade === "eavestrough" ? EAVESTROUGH_MATERIALS : trade === "painting" ? PAINTING_MATERIALS : trade === "insulation" ? INSULATION_MATERIALS : trade === "concrete" ? CONCRETE_MATERIALS : [];

