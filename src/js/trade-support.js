  // files/js/trade-support.js
  /* One knowledge layer for the support assistant, covering all sixteen trades.
     Thirteen trades already ship a knowledge module (brands, rules, costs, FAQ,
     steps); roofing and solar are written here. Everything else is read from
     those modules at answer time, so the assistant and the trade portals never
     disagree. */

  /* ---- roofing ---- */
  var ROOF_TS_RULES = [
    { title: "Ice and water shield is code at the eave", body: "The National Building Code – 2023 Alberta Edition wants eave protection from the eave up past the inside face of the exterior wall by at least 36 in on every roof, and the full deck in the valley. In Alberta it goes on every roof we do, not just the ones the inspector visits." },
    { title: "Six nails per shingle in the wind zone", body: "Four nails is manufacturer minimum in mild climates; Alberta is a high-wind region and most shingle warranties are void at four. Six nails, placed in the nail line and not high, on every field shingle, and a cap nailed as the cap manufacturer specifies." },
    { title: "A roof needs intake and exhaust balanced", body: "Ridge or box vent exhaust with no soffit intake does nothing. The code allows 1:150 vent area, or 1:300 with a balanced system; the practical rule is one square foot of net free vent area per 150 sq ft of attic floor, split 50/50 low and high." },
    { title: "Below 4/12 the shingle is the wrong product", body: "Asphalt shingles are rated to 2/12 only with a full double underlayment and are not recommended below 4/12. Low-slope sections get membrane or metal, and the quote should say which." },
    { title: "Decking decides the life of the roof", body: "7/16 in OSB is the minimum; 5/8 in is what a roof lasts on. Any soft or delaminated sheet gets replaced and the change is photographed before the underlayment goes down." }
  ];
  var ROOF_TS_COSTS = [
    { item: "Tear-off and re-roof, architectural shingle", low: ARCH_RATE_MIN, high: ARCH_RATE_MAX, unit: "per square (100 sq ft), 4/12 base before pitch" },
    { item: "Class 4 impact-rated shingle upgrade (hail)", low: 550, high: 1100, unit: "per square" },
    { item: "Deck repair or replacement, per sheet", low: 90, high: 180, unit: "per 4x8 sheet installed" },
    { item: "Leak repair and flashing rebuild", low: 400, high: 1200, unit: "per visit" },
    { item: "Eavestrough, 5 in seamless aluminum", low: 11, high: 20, unit: "per linear foot" }
  ];
  var ROOF_TS_FAQ = [
    { q: "How many squares is my roof?", a: "Measure the sloped area, not the footprint. A simple gable footprint times the pitch factor (about 1.12 at 6/12) is close. The takeoff carries a 5% waste allowance by default, and the office raises it for a cut-up roof with dormers and valleys. Bundles are 3 per square at 33.3 sq ft per bundle." },
    { q: "How long does a re-roof take in Alberta?", a: "One to two days on site for an average house with a full crew, weather permitting. Tear-off is one day on most homes; a steep, cut-up roof or a two-layer tear-off adds a day. Nothing starts without a dry forecast and a safety sign-off that morning." },
    { q: "Do I need a permit to re-roof?", a: "Most Alberta municipalities do not require a permit for a like-for-like shingle replacement, but structural changes, new penetrations and some older districts do. The office checks the local requirement before the crew is scheduled and puts it in writing." },
    { q: "What shingles hold up to Alberta hail?", a: "Class 4 impact-rated lines: GAF Timberline UHDZ, Malarkey Vista, IKO Nordic, Owens Corning Duration Storm, BP Vangard IR. Class 4 is what most insurers discount for, and the discount is usually worth the upgrade on a full re-roof." },
    { q: "Why is my attic wet in winter?", a: "Warm moist air leaking into a cold attic, not a roof leak. Air sealing at the top plates, penetrations and the hatch comes first, then ventilation and insulation. A new roof over an unsealed ceiling keeps the problem." }
  ];
  var ROOF_TS_STEPS = [
    { n: 1, t: "Measure and inspect", d: "Sloped area, pitch, layers, deck condition, flashing, ventilation and eavestrough condition, with photos from the ground and the roof." },
    { n: 2, t: "Quote and materials", d: "One all-in price with the shingle line named, the ice and water scope, deck allowance and disposal. Material drop is scheduled for the morning of the work." },
    { n: 3, t: "Tear-off and deck", d: "Old shingles stripped, deck inspected and any soft sheet replaced, then eave membrane, underlayment and drip edge before any field shingle." },
    { n: 4, t: "Install and detail", d: "Starter course, field shingles at six nails, valleys, step flashing, pipe boots, ridge cap and vents. Every penetration gets flashed and photographed." },
    { n: 5, t: "Clean and hand over", d: "Magnet sweep of the yard and driveway, eavestrough cleared, photos filed, invoice and warranty issued, and the homeowner walks the roof line with the crew lead." }
  ];

  /* ---- solar ---- */
  var SOLAR_TS_RULES = [
    { title: "Size to the year, not to the roof", body: "A system sized to annual consumption avoids the low export credit and the oversized array. In Alberta a kW of panels makes roughly 1,200 to 1,290 kWh a year depending on city, tilt and shade; the office models 1,260 kWh/kW as its standard assumption, so a 7,000 kWh house needs about 6 kW." },
    { title: "Micro-generation, not a power plant", body: "Alberta's Micro-generation Regulation covers systems under 5 MW connected behind the meter and no larger than the service rating, with a bi-directional meter and an interconnection agreement with the wire owner. Systems under 150 kW are small micro-generation; systems from 150 kW to under 5 MW are large micro-generation. The utility application is part of the job, not an afterthought." },
    { title: "Shade and snow decide the yield", body: "One shaded panel on a string drags the string down; optimizers or micro-inverters fix it. Alberta snow sheds off dark panels on a steep pitch and sits on a shallow one, so winter production on a 4/12 roof is a fraction of summer." },
    { title: "Mounting is structural work", body: "Rails are attached to rafters or trusses through flashed standoffs, never to decking alone, and the roof membrane is restored at every penetration. Hail-rated glass and a rail layout that leaves the roof serviceable matter more than panel wattage." },
    { title: "The electrical permit comes first", body: "A master electrician pulls the permit, the array is bonded and labelled to CEC Section 64, and the utility inspects before the meter is swapped. A system energized before the agreement is a problem for the homeowner, not the installer." }
  ];
  var SOLAR_TS_COSTS = [
    { item: "Residential rooftop PV, complete", low: 2.4, high: 3.2, unit: "per watt installed" },
    { item: "Typical 6 to 8 kW system", low: 15000, high: 26000, unit: "installed" },
    { item: "Battery storage add-on", low: 8000, high: 16000, unit: "per 10 kWh installed" },
    { item: "Panel-level electronics (optimizers or micros)", low: 90, high: 180, unit: "per panel" },
    { item: "Utility interconnection and meter swap", low: 300, high: 900, unit: "per service" }
  ];
  var SOLAR_TS_FAQ = [
    { q: "Is solar worth it in Alberta?", a: "On the right roof, yes, but the payback is longer than the old sales pitch said. At current retail rates, payback is usually about 13 to 20 years without a rebate, faster on a high-usage rate or time-of-use plan. It is a 25-year asset, so plan the roof underneath to last; if the roof has less than 15 to 20 years left, re-roof first." },
    { q: "What happens when the grid goes down?", a: "A grid-tied inverter shuts off for lineworker safety. Without a battery and a transfer arrangement the house goes dark even in sunshine. If backup is the goal, say so before the design is drawn." },
    { q: "Which panels should I specify?", a: "Tier-1 monofacial or bifacial modules from Canadian Solar, Jinko, LONGi, Q CELLS, REC, Thornova or Trina, 425 to 555 W, with a 25 to 30 year product and performance warranty. The inverter and the mounting matter as much as the panel brand." },
    { q: "How much roof do I need?", a: "About 45 to 55 sq ft of panel area per kW, clear of shade, in one or two planes facing south to west. A 6 kW array needs roughly 270 to 330 sq ft of panels, and about 350 to 450 sq ft of usable roof after clearance." },
    { q: "Can I add solar to an older roof?", a: "Only after the roof is sound. Removing and reinstalling an array to re-roof costs more than doing the roof first, so on a roof with less than 15 to 20 years left we recommend the roof first." }
  ];
  var SOLAR_TS_STEPS = [
    { n: 1, t: "Shade study and consumption", d: "Twelve months of utility bills, a roof measurement and a shade reading across the year, then a production estimate in kWh, not just a system size." },
    { n: 2, t: "Design and quote", d: "Array layout, panel and inverter choice, racking, the electrical tie-in and the utility application, priced as one installed number." },
    { n: 3, t: "Permits and interconnection", d: "Electrical permit, building permit where the municipality asks, and the micro-generation application to the wire owner. Nothing is energized before approval." },
    { n: 4, t: "Install", d: "Flashing and standoffs, rails, modules, DC and AC wiring, bonding, labels and the inverter, with the roof restored at every penetration." },
    { n: 5, t: "Inspect and commission", d: "Electrical inspection, bi-directional meter swap, commissioning readings and a monitoring handover with the homeowner's login." }
  ];

  var TS_TRADES = [
    {
      id: "roofing", label: "Roofing", unit: "square",
      one: "steep-slope shingle, membrane and metal roofs",
      phrases: ["roofing", "shingle", "shingles", "re-roof", "reroof", "roof cost", "roof price", "roof permit", "roof ventilation", "class 4 shingle", "hail shingle"],
      tokens: ["roof", "roofing", "shingle", "shingles", "eave", "attic", "decking", "underlayment", "flashing"],
      arrays: [["ROOF_TS_RULES", "rule"], ["ROOF_TS_COSTS", "cost"], ["ROOF_TS_FAQ", "faq"], ["ROOF_TS_STEPS", "step"]]
    },
    {
      id: "siding", label: "Siding", unit: "square",
      one: "vinyl and fibre-cement cladding, soffit and fascia",
      phrases: ["siding", "vinyl siding", "soffit", "fascia", "hardie", "fibre cement", "cladding", "siding cost", "siding brand"],
      tokens: ["siding", "soffit", "fascia", "cladding", "vinyl"],
      arrays: [["SIDING_BRANDS", "brand"], ["SIDING_PROFILES", "system"], ["SIDING_INSTALL", "step"], ["SIDING_CLIMATE", "rule"], ["SIDING_COMPARE", "compare"], ["SIDING_COSTS", "cost"], ["SIDING_FAQ", "faq"], ["SIDING_FACTS", "fact"], ["SIDING_QUALITY", "quality"]]
    },
    {
      id: "stone", label: "Stone & masonry", unit: "sq ft",
      one: "manufactured and natural stone veneer",
      phrases: ["stone veneer", "stone", "masonry", "ledgestone", "fieldstone", "stone cost", "stone brand", "natural stone"],
      tokens: ["stone", "masonry", "veneer", "ledgestone", "mortar"],
      arrays: [["STONE_BRANDS", "brand"], ["STONE_TYPES", "system"], ["STONE_INSTALL", "step"], ["STONE_CLIMATE", "rule"], ["STONE_COMPARE", "compare"], ["STONE_COSTS", "cost"], ["STONE_FAQ", "faq"], ["STONE_FACTS", "fact"], ["STONE_QUALITY", "quality"]]
    },
    {
      id: "solar", label: "Solar", unit: "kW",
      one: "rooftop PV, inverters, storage and interconnection",
      phrases: ["solar", "solar panels", "pv", "photovoltaic", "solar cost", "solar rebate", "battery", "inverter", "micro generation", "net metering"],
      tokens: ["solar", "pv", "panel", "panels", "battery", "inverter", "kw"],
      arrays: [["SOLAR_TS_RULES", "rule"], ["SOLAR_TS_COSTS", "cost"], ["SOLAR_TS_FAQ", "faq"], ["SOLAR_TS_STEPS", "step"], ["SOLAR_PRODUCTS", "system"], ["SOLAR_MATERIALS", "fact"]]
    },
    {
      id: "hvac", label: "Heating & cooling", unit: "system",
      one: "furnaces, heat pumps, air conditioning and ductwork",
      phrases: ["hvac", "furnace", "heat pump", "air conditioning", "air conditioner", "ductwork", "duct", "thermostat", "afue", "seer"],
      tokens: ["furnace", "hvac", "heating", "cooling", "duct", "ductwork", "thermostat", "heatpump"],
      arrays: [["HVAC_BRANDS", "brand"], ["HVAC_SYSTEMS", "system"], ["DUCT_TYPES", "system"], ["INSTALL_STEPS", "step"], ["ALBERTA_RULES", "rule"], ["HVAC_COSTS", "cost"], ["HVAC_FAQ", "faq"], ["HVAC_FACTS", "fact"], ["HVAC_QUALITY", "quality"]]
    },
    {
      id: "electrical", label: "Electrical", unit: "circuit",
      one: "services, panels, branch circuits and EV charging",
      phrases: ["electrical", "electrician", "panel", "service upgrade", "200 amp", "ev charger", "circuit", "afci", "gfci", "knob and tube"],
      tokens: ["electrical", "electrician", "panel", "breaker", "circuit", "amps", "wiring"],
      arrays: [["PANEL_BRANDS", "brand"], ["SERVICE_TYPES", "system"], ["CIRCUIT_GUIDE", "system"], ["ELECTRICAL_RULES", "rule"], ["ELECTRICAL_COSTS", "cost"], ["ELECTRICAL_FAQ", "faq"], ["ELECTRICAL_FACTS", "fact"], ["ELECTRICAL_QUALITY", "quality"], ["ELECTRICAL_STEPS", "step"]]
    },
    {
      id: "plumbing", label: "Plumbing", unit: "fixture",
      one: "supply, drain, water heaters and fixtures",
      phrases: ["plumbing", "plumber", "water heater", "tankless", "toilet", "faucet", "drain", "repipe", "pex", "poly b", "backwater valve"],
      tokens: ["plumbing", "plumber", "water", "heater", "tankless", "toilet", "drain", "fixture", "pex"],
      arrays: [["PLUMB_HEATER_BRANDS", "brand"], ["PLUMB_SYSTEMS", "system"], ["FIXTURE_GUIDE", "system"], ["PIPE_GUIDE", "system"], ["PLUMB_RULES", "rule"], ["PLUMB_COSTS", "cost"], ["PLUMB_FAQ", "faq"], ["PLUMB_FACTS", "fact"], ["PLUMB_QUALITY", "quality"], ["PLUMB_STEPS", "step"]]
    },
    {
      id: "steam", label: "Steamfitting", unit: "loop",
      one: "hydronic heating, boilers and piping",
      phrases: ["steamfitting", "steamfitter", "boiler", "hydronic", "in-floor heat", "radiant", "piping", "absa", "circulator"],
      tokens: ["steam", "boiler", "hydronic", "radiant", "loop", "piping"],
      arrays: [["STEAM_BRANDS", "brand"], ["STEAM_SYSTEMS", "system"], ["STEAM_COMPONENTS", "system"], ["STEAM_JOINTS", "system"], ["STEAM_RULES", "rule"], ["STEAM_COSTS", "cost"], ["STEAM_FAQ", "faq"], ["STEAM_FACTS", "fact"], ["STEAM_QUALITY", "quality"], ["STEAM_STEPS", "step"]]
    },
    {
      id: "carpentry", label: "Carpentry", unit: "sq ft",
      one: "framing, beams, sheathing, stairs and finish",
      phrases: ["carpentry", "carpenter", "framing", "house framing", "framing cost", "cost to frame", "framing per square", "frame a house", "beam", "lvl", "joist", "truss", "stair", "sheathing"],
      tokens: ["carpentry", "carpenter", "framing", "frame", "beam", "joist", "truss", "stair", "lumber"],
      arrays: [["CARPENTRY_BRANDS", "brand"], ["CARPENTRY_SYSTEMS", "system"], ["CARPENTRY_MATERIALS_GUIDE", "system"], ["CARPENTRY_JOINTS", "system"], ["CARPENTRY_RULES", "rule"], ["CARPENTRY_COSTS", "cost"], ["CARPENTRY_FAQ", "faq"], ["CARPENTRY_FACTS", "fact"], ["CARPENTRY_QUALITY", "quality"], ["CARPENTRY_STEPS", "step"]]
    },
    {
      id: "drywall", label: "Drywall", unit: "sq ft",
      one: "board, taping, levels of finish and texture",
      phrases: ["drywall", "gypsum", "taping", "level 5", "level 4", "mudding", "texture", "ceiling repair"],
      tokens: ["drywall", "gypsum", "taping", "tape", "mud", "texture", "board"],
      arrays: [["DRYWALL_BRANDS", "brand"], ["DRYWALL_SYSTEMS", "system"], ["DRYWALL_MATERIALS_GUIDE", "system"], ["DRYWALL_LEVELS", "system"], ["DRYWALL_JOINTS", "system"], ["DRYWALL_RULES", "rule"], ["DRYWALL_COSTS", "cost"], ["DRYWALL_FAQ", "faq"], ["DRYWALL_FACTS", "fact"], ["DRYWALL_QUALITY", "quality"], ["DRYWALL_STEPS", "step"]]
    },
    {
      id: "welding", label: "Welding", unit: "inch",
      one: "structural and pipe welding, fabrication and NDT",
      phrases: ["welding", "welder", "weld", "fabrication", "cwb", "mig", "tig", "stick welding", "ndt", "pressure weld"],
      tokens: ["weld", "welding", "welder", "fabrication", "cwb", "mig", "tig", "steel"],
      arrays: [["WELD_BRANDS", "brand"], ["WELD_PROCESSES", "system"], ["WELD_POSITIONS", "system"], ["WELD_MATERIALS_GUIDE", "system"], ["WELD_JOINTS", "system"], ["WELDING_RULES", "rule"], ["WELDING_COSTS", "cost"], ["WELD_FAQ", "faq"], ["WELD_FACTS", "fact"], ["WELD_QUALITY", "quality"], ["WELD_STEPS", "step"]]
    },
    {
      id: "windows", label: "Windows & doors", unit: "opening",
      one: "replacement windows, patio and entry doors",
      phrases: ["windows", "window", "doors", "door", "patio door", "triple pane", "low e", "nafs", "window replacement", "entry door"],
      tokens: ["window", "windows", "door", "doors", "pane", "glass", "opening"],
      arrays: [["WINDOWS_BRANDS", "brand"], ["WINDOWS_TYPES", "system"], ["WINDOWS_GLASS", "system"], ["WINDOWS_MEASURE", "step"], ["WINDOWS_MATERIALS_GUIDE", "system"], ["WINDOWS_RULES", "rule"], ["WINDOWS_COSTS", "cost"], ["WINDOWS_FAQ", "faq"], ["WINDOWS_FACTS", "fact"], ["WINDOWS_QUALITY", "quality"], ["WINDOWS_STEPS", "step"]]
    },
    {
      id: "eavestrough", label: "Eavestrough", unit: "LF",
      one: "seamless trough, downspouts and leaf guards",
      phrases: ["eavestrough", "eaves", "gutter", "gutters", "downspout", "leaf guard", "fascia trough", "trough"],
      tokens: ["eavestrough", "gutter", "gutters", "downspout", "trough"],
      arrays: [["EAVESTROUGH_BRANDS", "brand"], ["EAVESTROUGH_TYPES", "system"], ["EAVESTROUGH_STEPS", "step"], ["EAVESTROUGH_RULES", "rule"], ["EAVESTROUGH_COSTS", "cost"], ["EAVESTROUGH_FAQ", "faq"], ["EAVESTROUGH_FACTS", "fact"], ["EAVESTROUGH_QUALITY", "quality"]]
    },
    {
      id: "painting", label: "Painting", unit: "sq ft",
      one: "interior and exterior prep, paint and coatings",
      phrases: ["painting", "paint", "painter", "primer", "interior paint", "exterior paint", "repaint", "sheen", "caulking"],
      tokens: ["paint", "painting", "painter", "primer", "coat", "sheen"],
      arrays: [["PAINTING_BRANDS", "brand"], ["PAINTING_TYPES", "system"], ["PAINTING_PREP", "step"], ["PAINTING_STEPS", "step"], ["PAINTING_RULES", "rule"], ["PAINTING_COSTS", "cost"], ["PAINTING_FAQ", "faq"], ["PAINTING_FACTS", "fact"], ["PAINTING_QUALITY", "quality"]]
    },
    {
      id: "insulation", label: "Insulation", unit: "sq ft",
      one: "attic and wall insulation, air sealing and ventilation",
      phrases: ["insulation", "r-value", "r value", "attic insulation", "blown in", "air sealing", "spray foam", "vapour barrier", "poly"],
      tokens: ["insulation", "insulate", "attic", "sealing", "vapour", "foam", "rvalue"],
      arrays: [["INSULATION_BRANDS", "brand"], ["INSULATION_TYPES", "system"], ["INSULATION_MEASURE", "step"], ["INSULATION_STEPS", "step"], ["INSULATION_RULES", "rule"], ["INSULATION_COSTS", "cost"], ["INSULATION_FAQ", "faq"], ["INSULATION_FACTS", "fact"], ["INSULATION_QUALITY", "quality"]]
    },
    {
      id: "concrete", label: "Concrete", unit: "sq ft",
      one: "driveways, walks, pads and flatwork",
      phrases: ["concrete", "driveway", "sidewalk", "garage pad", "slab", "flatwork", "rebar", "air entrained", "broom finish"],
      tokens: ["concrete", "driveway", "sidewalk", "slab", "pad", "rebar", "flatwork"],
      arrays: [["CONCRETE_BRANDS", "brand"], ["CONCRETE_TYPES", "system"], ["CONCRETE_MEASURE", "step"], ["CONCRETE_STEPS", "step"], ["CONCRETE_RULES", "rule"], ["CONCRETE_COSTS", "cost"], ["CONCRETE_FAQ", "faq"], ["CONCRETE_FACTS", "fact"], ["CONCRETE_QUALITY", "quality"]]
    }
  ];

  var TS_LOOKUP = {};
  TS_TRADES.forEach((t) => { TS_LOOKUP[t.id] = t; });

  /* Turn any knowledge item, whatever its shape, into one readable line. */
  var tsLine = (item) => {
    if (item == null) return "";
    if (typeof item === "string") return item;
    if (typeof item !== "object") return String(item);
    const money2 = (v) => {
      const n4 = Number(v) || 0;
      return n4 >= 1000 ? `$${Math.round(n4).toLocaleString("en-CA")}` : `$${n4.toFixed(2)}`;
    };
    if (item.q) return `Q. ${item.q} A. ${item.a || ""}`.trim();
    if (item.item) return `${item.item}: ${item.low != null ? `${money2(item.low)}\u2013${money2(item.high)}` : ""}${item.unit ? ` ${item.unit}` : ""}`.trim();
    if (item.n != null && item.t) return `${item.n}. ${item.t} \u2014 ${item.d || ""}`.trim();
    if (item.brand) return `${item.brand}${item.score ? ` (${item.score}${Number(item.score) > 10 ? "/100" : "/10"})` : ""}${item.verdict ? ` \u2014 ${item.verdict}` : ""}: ${item.why || item.lines || ""}${item.watch ? ` Watch: ${item.watch}` : ""}`.trim();
    if (item.title && item.body) return `${item.title} \u2014 ${item.body}`;
    if (item.k && item.v) return `${item.k}: ${item.v}`;
    if (item.name) return `${item.name}${item.best ? ` \u2014 best for ${item.best}` : ""}${item.range ? ` \u00b7 ${item.range}` : ""}${item.note ? `. ${item.note}` : ""}`.trim();
    if (item.step) return `${item.step} \u2014 ${item.detail || ""}`.trim();
    if (item.part) return `${item.part} \u2014 ${item.job || ""}${item.note ? `. ${item.note}` : ""}`.trim();
    if (item.factor) return `${item.factor} (${item.weight || "weight"}): ${item.detail || ""}`.trim();
    if (item.product) return `${item.product}${item.cost ? ` \u00b7 ${item.cost}` : ""}${item.life ? ` \u00b7 ${item.life}` : ""}${item.best ? `. Best for ${item.best}` : ""}`.trim();
    if (item.pack) return `${item.pack}${item.er ? ` (${item.er} ER)` : ""} \u2014 ${item.note || ""}`.trim();
    if (item.collector || item.panel || item.inverter) return Object.values(item).filter((v) => typeof v === "string").join(" \u2014 ");
    return Object.values(item).filter((v) => v && typeof v !== "object").join(" \u2014 ");
  };

  /* Explicit references, so nothing depends on runtime evaluation. */
  var TS_ARRAYS = {
    ROOF_TS_RULES, ROOF_TS_COSTS, ROOF_TS_FAQ, ROOF_TS_STEPS,
    SOLAR_TS_RULES, SOLAR_TS_COSTS, SOLAR_TS_FAQ, SOLAR_TS_STEPS, SOLAR_PRODUCTS, SOLAR_MATERIALS,
    SIDING_BRANDS, SIDING_PROFILES, SIDING_INSTALL, SIDING_CLIMATE, SIDING_COMPARE, SIDING_COSTS, SIDING_FAQ, SIDING_FACTS, SIDING_QUALITY,
    STONE_BRANDS, STONE_TYPES, STONE_INSTALL, STONE_CLIMATE, STONE_COMPARE, STONE_COSTS, STONE_FAQ, STONE_FACTS, STONE_QUALITY,
    HVAC_BRANDS, HVAC_SYSTEMS, DUCT_TYPES, INSTALL_STEPS, ALBERTA_RULES, HVAC_COSTS, HVAC_FAQ, HVAC_FACTS, HVAC_QUALITY,
    PANEL_BRANDS, SERVICE_TYPES, CIRCUIT_GUIDE, ELECTRICAL_RULES, ELECTRICAL_COSTS, ELECTRICAL_FAQ, ELECTRICAL_FACTS, ELECTRICAL_QUALITY, ELECTRICAL_STEPS,
    PLUMB_HEATER_BRANDS, PLUMB_SYSTEMS, FIXTURE_GUIDE, PIPE_GUIDE, PLUMB_RULES, PLUMB_COSTS, PLUMB_FAQ, PLUMB_FACTS, PLUMB_QUALITY, PLUMB_STEPS,
    STEAM_BRANDS, STEAM_SYSTEMS, STEAM_COMPONENTS, STEAM_JOINTS, STEAM_RULES, STEAM_COSTS, STEAM_FAQ, STEAM_FACTS, STEAM_QUALITY, STEAM_STEPS,
    CARPENTRY_BRANDS, CARPENTRY_SYSTEMS, CARPENTRY_MATERIALS_GUIDE, CARPENTRY_JOINTS, CARPENTRY_RULES, CARPENTRY_COSTS, CARPENTRY_FAQ, CARPENTRY_FACTS, CARPENTRY_QUALITY, CARPENTRY_STEPS,
    DRYWALL_BRANDS, DRYWALL_SYSTEMS, DRYWALL_MATERIALS_GUIDE, DRYWALL_LEVELS, DRYWALL_JOINTS, DRYWALL_RULES, DRYWALL_COSTS, DRYWALL_FAQ, DRYWALL_FACTS, DRYWALL_QUALITY, DRYWALL_STEPS,
    WELD_BRANDS, WELD_PROCESSES, WELD_POSITIONS, WELD_MATERIALS_GUIDE, WELD_JOINTS, WELDING_RULES, WELDING_COSTS, WELD_FAQ, WELD_FACTS, WELD_QUALITY, WELD_STEPS,
    WINDOWS_BRANDS, WINDOWS_TYPES, WINDOWS_GLASS, WINDOWS_MEASURE, WINDOWS_MATERIALS_GUIDE, WINDOWS_RULES, WINDOWS_COSTS, WINDOWS_FAQ, WINDOWS_FACTS, WINDOWS_QUALITY, WINDOWS_STEPS,
    EAVESTROUGH_BRANDS, EAVESTROUGH_TYPES, EAVESTROUGH_STEPS, EAVESTROUGH_RULES, EAVESTROUGH_COSTS, EAVESTROUGH_FAQ, EAVESTROUGH_FACTS, EAVESTROUGH_QUALITY,
    PAINTING_BRANDS, PAINTING_TYPES, PAINTING_PREP, PAINTING_STEPS, PAINTING_RULES, PAINTING_COSTS, PAINTING_FAQ, PAINTING_FACTS, PAINTING_QUALITY,
    INSULATION_BRANDS, INSULATION_TYPES, INSULATION_MEASURE, INSULATION_STEPS, INSULATION_RULES, INSULATION_COSTS, INSULATION_FAQ, INSULATION_FACTS, INSULATION_QUALITY,
    CONCRETE_BRANDS, CONCRETE_TYPES, CONCRETE_MEASURE, CONCRETE_STEPS, CONCRETE_RULES, CONCRETE_COSTS, CONCRETE_FAQ, CONCRETE_FACTS, CONCRETE_QUALITY
  };

  var TS_CACHE = {};
  var tsKb = (id) => {
    if (TS_CACHE[id]) return TS_CACHE[id];
    const tr = TS_LOOKUP[id];
    const items = [];
    (tr?.arrays || []).forEach(([name, kind]) => {
      const arr = TS_ARRAYS[name];
      if (!Array.isArray(arr)) return;
      arr.forEach((entry) => {
        const text = tsLine(entry);
        if (text && text.length > 8) items.push({ kind, text });
      });
    });
    TS_CACHE[id] = items;
    return items;
  };

  var tsNormalize = (q) => String(q || "").toLowerCase().replace(/[^a-z0-9$%.\s-]/g, " ").replace(/\s+/g, " ").trim();

  /* The trade answer: best matching items for the question, always with the
     trade's standing rules and price bands behind them. */
  var tradeSupportAnswer = (id, question) => {
    const tr = TS_LOOKUP[id];
    if (!tr) return "";
    const items = tsKb(id);
    const q = tsNormalize(question);
    const words = [...new Set(q.split(" ").filter((w) => w.length > 2 || /^\d+$/.test(w)))];
    const wantsCost = /(cost|price|pricing|much|budget|rate|per |quote|estimate|charge)/.test(q);
    const wantsBrand = /(brand|best|quality|rank|which|recommend|good|bad|worst|line)/.test(q);
    const wantsSteps = /(step|process|how do|how to|start to finish|install|sequence|first|order)/.test(q);
    const wantsRule = /(code|permit|legal|rule|regulation|inspection|required|allowed|standard|law|warranty)/.test(q);
    const wantsFaq = /(why|can i|do i|should|is it|how long|worth|need)/.test(q);
    /* Rare words carry the question. "level" in a drywall question should beat
       the word "drywall", which appears in every line of the module. */
    const df = {};
    items.forEach((it) => {
      const low = it.text.toLowerCase();
      words.forEach((w) => { if (low.includes(w)) df[w] = (df[w] || 0) + 1; });
    });
    const idf = (w) => Math.log(1 + items.length / (1 + (df[w] || 0)));
    const scored = items.map((item) => {
      const low = item.text.toLowerCase();
      let score = 0;
      words.forEach((w) => { if (low.includes(w)) score += idf(w); });
      for (let i = 0; i + 1 < words.length; i++) {
        if (low.includes(`${words[i]} ${words[i + 1]}`)) score += 2; /* a phrase in the question beats loose words */
      }
      if (wantsCost && item.kind === "cost") score += 2.4;
      if (wantsBrand && item.kind === "brand") score += 2.2;
      if (wantsSteps && (item.kind === "step" || item.kind === "system")) score += 1.8;
      if (wantsRule && item.kind === "rule") score += 2.2;
      if (wantsFaq && item.kind === "faq") score += 1.6;
      if (item.kind === "faq") score += 0.4;
      return { ...item, score };
    }).sort((a, b) => b.score - a.score);

    const picked = [];
    const seen = new Set();
    const push = (item) => {
      if (!item) return;
      const key = item.text.slice(0, 60);
      if (seen.has(key)) return;
      seen.add(key);
      picked.push(item);
    };
    /* A brand question wants the best of the line first, and a price question
       wants the bands before any process detail. */
    const bestBrands = items.filter((x) => x.kind === "brand"); /* already in rank order */
    if (wantsBrand) bestBrands.slice(0, 2).forEach(push);
    if (wantsCost) items.filter((x) => x.kind === "cost").slice(0, 2).forEach(push);
    scored.forEach((item) => { if (picked.length < 5 && item.score >= 1) push(item); });

    /* A ranking question wants the league table, not a single line. */
    if (id === "roofing" && /rank|best|worst|order|quality|which shingle/.test(q)) {
      try {
        const list = rankedShingles();
        if (Array.isArray(list) && list.length) {
          const top = list.slice(0, 8).map((x, i) => `${i + 1}. ${x.label} \u2014 score ${x.score}/100 \xB7 Class ${x.cls} \xB7 ${x.windMph} mph \xB7 ${x.weightLbsPerSquare} lb/sq`).join("\n");
          return `Shingle lines ranked best to worst in the quality library:\n\n${top}\n\nClass 4 and a 130 mph wind rating are the two numbers that matter in Alberta; the rest is colour and price.`;
        }
      } catch (err) { /* fall through to the knowledge base */ }
    }
    const head = `${tr.label} \u2014 ${tr.one}.`;
    if (!picked.length) {
      const rules = items.filter((x) => x.kind === "rule").slice(0, 2);
      const costs = items.filter((x) => x.kind === "cost").slice(0, 3);
      const body2 = [
        ...rules.map((r) => `\u2022 ${r.text}`),
        ...(costs.length ? [`Typical Alberta pricing:`, ...costs.map((c) => `\u2022 ${c.text}`)] : [])
      ].join("\n");
      return `${head}\n\n${body2}\n\nAsk me for a cost, a brand, a step-by-step or the code rule and I will pull the detail for that trade.`;
    }
    const labelled = picked.map((p) => {
      const tag = p.kind === "cost" ? "Price" : p.kind === "brand" ? "Brand" : p.kind === "step" ? "Step" : p.kind === "rule" ? "Rule" : p.kind === "faq" ? "Answer" : p.kind === "quality" ? "Quality check" : "Detail";
      return `\u2022 ${tag}: ${p.text}`;
    }).join("\n");
    return `${head}\n\n${labelled}`;
  };

  /* Every trade, in portal order, for menus and suggestions. */
