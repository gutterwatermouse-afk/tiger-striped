  // files/js/hvac-knowledge.js
  var HVAC_BRANDS = [
    {
      rank: 1,
      brand: "Carrier",
      lines: "Performance, Infinity, Comfort series",
      score: 9.1,
      verdict: "Best all-round",
      why: "The widest dealer and parts network in Alberta, a communicating Infinity line that actually delivers the rated efficiency, and a heat exchanger warranty that is honoured without an argument. The Performance 59TP6 furnace with a 24ACC6 condenser is the system we quote most for a family home.",
      watch: "The name carries a premium, and the builder-grade Comfort line is not the same machine as the Performance line. Ask for the model numbers in writing.",
      type: "Gas furnace, AC and heat pump"
    },
    {
      rank: 2,
      brand: "Trane",
      lines: "S9V2, XR14, XV20i",
      score: 8.9,
      verdict: "Built like a truck",
      why: "Heavy cabinets, a stainless primary heat exchanger and a reputation for lasting twenty years in prairie basements. The S9V2 two-stage furnace is quiet and the airflow is steady, which matters in a house with one return.",
      watch: "Parts can be a day out in the north, and the premium is real. Independent Trane dealers are thinner on the ground than Carrier.",
      type: "Gas furnace, AC and heat pump"
    },
    {
      rank: 3,
      brand: "Lennox",
      lines: "EL296V, Merit, Signature",
      score: 8.7,
      verdict: "Quietest furnace",
      why: "The variable-speed EL296V is the quietest furnace in this list at low fire, and the Merit condenser is a straightforward, repairable machine. Good dealer support in Calgary and Edmonton.",
      watch: "Proprietary boards and a thermostat ecosystem that locks you into Lennox parts. The Dave Lennox Signature line is where the price climbs fast.",
      type: "Gas furnace, AC and heat pump"
    },
    {
      rank: 4,
      brand: "Mitsubishi",
      lines: "Zuba-Central, H2i, Mr. Slim",
      score: 8.6,
      verdict: "Best cold-climate heat pump",
      why: "The Zuba-Central is rated to -30 \xB0C and holds capacity far below that, which is what an Alberta heat pump has to do. It is the system to specify for a dual-fuel or all-electric retrofit where the gas furnace is coming out.",
      watch: "Needs a Mitsubishi-certified installer, and the controls are their own. Sizing it like a gas furnace is the usual mistake.",
      type: "Cold-climate heat pump"
    },
    {
      rank: 5,
      brand: "Daikin",
      lines: "DM96VE, DX14SA, FIT",
      score: 8.2,
      verdict: "Best value-standard",
      why: "A Japanese compressor and coil in a package priced under the North American premium brands. The FIT line is a good match for a straightforward furnace-and-AC change, and parts are stocked through the wholesale network.",
      watch: "Dealer quality varies more than with Carrier or Trane, so the installing company matters more than the badge.",
      type: "Gas furnace, AC and heat pump"
    },
    {
      rank: 6,
      brand: "Bosch",
      lines: "IDS 2.0, BOVA",
      score: 8,
      verdict: "Smart heat pump value",
      why: "The IDS 2.0 is a cold-climate inverter heat pump that modulates instead of cycling, and it pairs with almost any furnace as a dual-fuel system. Good efficiency for the money and simple to service.",
      watch: "Newer to the Alberta market than the big three, so ask the contractor how many they have commissioned.",
      type: "Cold-climate heat pump"
    },
    {
      rank: 7,
      brand: "Napoleon",
      lines: "9600 series, 9700 series",
      score: 7.6,
      verdict: "Canadian and serviceable",
      why: "Built in Ontario, priced in the value band, and parts come out of a Canadian warehouse. The 9600 is a solid two-stage furnace for a rental or a first home.",
      watch: "Fewer communicating options and a smaller dealer network in the south.",
      type: "Gas furnace and AC"
    },
    {
      rank: 8,
      brand: "Goodman",
      lines: "GMVC96, GSX14",
      score: 7.1,
      verdict: "Cheapest that works",
      why: "The lowest installed price of any system on this list, sold through wholesalers and installed by everyone. The GMVC96 is a genuine 96% two-stage furnace and the parts are on the shelf in every Alberta city.",
      watch: "The install quality decides whether it lasts. A Goodman in a sealed, sized, commissioned system is fine; slapped in with undersized returns it is a callback.",
      type: "Gas furnace and AC"
    }
  ];
  var HVAC_SYSTEMS = [
    { name: "Gas furnace + central AC", best: "The standard Alberta house", note: "96% two-stage condensing furnace, matched coil and a 14.3\u201316 SEER2 condenser. Heat in winter, cooling in the two hot weeks, and a system every technician in the province can service.", range: "$7,300\u2013$10,400" },
    { name: "Dual-fuel heat pump + furnace", best: "Gas backup with cheaper shoulder seasons", note: "A cold-climate heat pump carries the spring and fall and the furnace takes over below its balance point. The most comfortable option and the one the rebates are written for.", range: "$11,500\u2013$16,500" },
    { name: "Cold-climate heat pump + air handler", best: "All-electric, no gas meter", note: "A -30 \xB0C rated heat pump with electric backup strips in the air handler. Good for a new build or a house removing gas entirely.", range: "$12,500\u2013$19,000" },
    { name: "Ductless mini-split", best: "No ducts, additions, garages", note: "One or more wall heads on a single outdoor unit. Fast to install, no sheet metal, and the right answer for a suite, a bonus room or a house on boiler heat.", range: "$4,500\u2013$9,000" },
    { name: "Full system with new ductwork", best: "Older homes with undersized ducts", note: "The equipment above plus a new trunk, branch runs, returns and registers designed to Manual D. This is where a house stops being cold at the far end.", range: "$14,000\u2013$24,000" }
  ];
  var DUCT_TYPES = [
    { name: "Galvanized rectangular trunk (24\u201326 ga)", where: "Main supply and return trunk in a basement", note: "Fabricated in the shop, sealed with mastic at every joint, supported every 8 ft. The standard Alberta trunk. Priced by the pound of metal or the linear foot.", cost: "$18\u2013$32 per ft" },
    { name: "Round galvanized pipe (26 ga)", where: "Branch runs to each register", note: "Crimped, taped and sealed, one length per 5 ft. Lowest friction of any duct type \u2014 about 15\u201325% less than the same rectangular area.", cost: "$9\u2013$16 per 5 ft length" },
    { name: "Spiral round duct", where: "Exposed runs, long straight branches", note: "Smoother bore, quieter, and it looks finished when it is seen. Common in new builds and shops.", cost: "$14\u2013$24 per ft" },
    { name: "Insulated flex duct (R-8)", where: "The last leg to the boot, in a cold zone", note: "Fast, but every sag costs airflow. Keep runs short, straight and supported; never use it for a trunk.", cost: "$38\u2013$58 per 25 ft bag" },
    { name: "Ductboard (fibreglass)", where: "Softer installs where space is tight", note: "Cheaper and quieter but easy to crush and hard to clean. Acceptable on a return plenum, not on a main trunk.", cost: "$12\u2013$20 per ft" }
  ];
  var INSTALL_STEPS = [
    { n: 1, t: "Heat loss and load calculation", d: "A room-by-room heat loss to CSA F280 at the -30 \xB0C design temperature. The furnace is sized to cover 100% of the loss and never more than 130%, and the cooling tonnage comes from the same calculation, not from the square footage alone." },
    { n: 2, t: "Duct design (Manual D)", d: "Supply and return sizing, static pressure budget, trunk and branch sizes, and a register layout that heats the far bedroom. Undersized returns are the single most common defect in an Alberta basement." },
    { n: 3, t: "Permits pulled before anything moves", d: "Gas permit, electrical permit and the mechanical permit where the municipality requires one. The gas work is done by a licensed gasfitter, and the inspection is booked in the same week." },
    { n: 4, t: "Removal and make-safe", d: "Gas capped and purged, electrical isolated, refrigerant recovered to a cylinder \u2014 never vented. The old furnace and coil come out without cutting the plenum apart if it can be avoided." },
    { n: 5, t: "Sheet metal", d: "New plenum and transition fabricated to the cabinet, trunk cut in, takeoffs and dampers set, branch pipe run to every boot, returns tied back to the filter rack. Every joint sealed with mastic, not just foil tape." },
    { n: 6, t: "Gas piping and venting", d: "Black iron to the valve with a drip leg and a union, pressure-tested. Condensing appliances vent in ULC-S636 PVC with the termination clear of windows, doors, intakes and the property line, per CSA B149.1." },
    { n: 7, t: "Condensate and electrical", d: "Trap and pump draining to a floor drain or a condensate line, frost-protected where it leaves the envelope. Dedicated circuit, disconnect at the unit, and the low-voltage thermostat wire pulled clean." },
    { n: 8, t: "Refrigerant and line set", d: "Insulated line set, nitrogen purge while brazing, pressure test, deep vacuum to 500 microns, then weighed-in charge. A system that is not evacuated is a compressor waiting to fail." },
    { n: 9, t: "Commissioning", d: "Gas pressure set at the manifold, temperature rise checked against the nameplate, static pressure measured cold and hot, airflow balanced at every register, refrigerant superheat or subcooling verified, and the numbers written on the sticker." },
    { n: 10, t: "Handover", d: "Filters shown, thermostat programmed, warranty registered, permits closed and the inspection signed. The homeowner gets the commissioning sheet, the model and serial numbers, and the date the filters are due." }
  ];
  var ALBERTA_RULES = [
    { title: "Gas work needs a permit and a licensed gasfitter", body: "A furnace, its venting and its gas line are gas work under the Safety Codes Act. The permit is pulled before the work starts and the inspection is part of the job, not an optional extra." },
    { title: "Vent terminations have hard clearances", body: "CSA B149.1 keeps a sidewall vent 7 ft above a paved public walkway, 6 ft from a mechanical air intake, 3 ft from a regulator vent, and clear of anything that could grow frost or ice on a neighbour." },
    { title: "The furnace is sized to the heat loss", body: "Alberta permits ask for a CSA F280 heat loss, a furnace that covers 100% of it and does not exceed 130%, and a design that holds 22 \xB0C indoors at -30 \xB0C outside. Oversizing is a defect, not an upgrade." },
    { title: "Efficiency minimums are set in code", body: "New split systems must meet the SEER2 and HSPF2 minimums in the National Building Code – 2023 Alberta Edition \u2014 14.3 SEER2 / 6.0 HSPF2 for a standard split heat pump, 13.4 / 5.4 for a packaged unit. A 96% AFUE condensing furnace is the practical norm." },
    { title: "Condensate has to go somewhere legal", body: "A condensing appliance makes litres of acidic water a day. It is trapped, neutralised where required, and drained to a floor drain or a frost-protected line \u2014 not onto a sidewalk where it becomes a sheet of ice." },
    { title: "Electrical is permitted too", body: "The furnace, the outdoor unit and the condensate pump each need a proper circuit and a disconnect. The electrical permit and inspection run alongside the gas permit." }
  ];
  var HVAC_COSTS = [
    { item: "Gas furnace, 60,000 BTU, 96% AFUE", low: 4266, high: 5772, unit: "installed" },
    { item: "Gas furnace, 80,000 BTU, 96% AFUE", low: 4705, high: 6365, unit: "installed" },
    { item: "Central AC, 2.5 ton, 14.3 SEER2", low: 4179, high: 5653, unit: "installed" },
    { item: "Furnace 80k + AC 2.5 ton combo", low: 7691, high: 10405, unit: "installed" },
    { item: "Ducted heat pump, 2 ton, cold-climate", low: 11291, high: 15275, unit: "installed" },
    { item: "Ducted heat pump, 3 ton, cold-climate", low: 12607, high: 17057, unit: "installed" },
    { item: "Ductless heat pump, single zone", low: 4332, high: 8158, unit: "installed" },
    { item: "New trunk and branch ductwork", low: 3500, high: 9e3, unit: "per house" },
    { item: "Sheet metal, fabricated and sealed", low: 18, high: 32, unit: "per linear ft" },
    { item: "Gas permit and inspection", low: 150, high: 320, unit: "each" }
  ];
  var HVAC_FAQ = [
    { q: "What does AFUE actually mean?", a: "Annual Fuel Utilization Efficiency \u2014 the percentage of the gas that becomes heat. A 96% furnace sends 96 cents of every gas dollar into the house and 4 cents up the vent. Anything above 90% is condensing, which means it has a second heat exchanger, a PVC vent and a condensate drain." },
    { q: "Is a bigger furnace better?", a: "No. An oversized furnace heats the house in short, hot blasts, then sits off while the walls cool \u2014 that is the hot-and-cold cycle people complain about. It also runs the blower outside its efficient range. Code in Alberta expects the furnace within 130% of the calculated heat loss, and a two-stage or modulating unit is the comfort fix, not extra BTU." },
    { q: "Will a heat pump work at -30 \xB0C?", a: "A cold-climate unit keeps producing heat well below -20 \xB0C and is rated to -30 \xB0C; below its balance point the gas furnace or electric backup takes over. That is why most Alberta installs are dual-fuel rather than heat pump only. The economics depend on your gas and electricity prices, so ask for the balance-point calculation in writing." },
    { q: "What is SEER2 and why did my old SEER number change?", a: "SEER2 is the same seasonal efficiency idea measured under a newer, more realistic test with higher static pressure. The numbers read lower than the old SEER \u2014 a 16 SEER unit is roughly 15.2 SEER2 \u2014 and Alberta code sets the minimum at 14.3 SEER2 for a standard split system." },
    { q: "Why does the quote mention sheet metal?", a: "Because the ductwork is half the system. A new furnace blowing into a crushed trunk and undersized returns will not deliver its rated airflow, and the house stays cold at the far end. New plenum, trunk, takeoffs and boots are fabricated and sealed on almost every change-out." },
    { q: "Do I need a permit for a furnace swap?", a: "Yes \u2014 the gas connection and venting are gas work, and the electrical needs its own permit. A quote that does not include the permits is not the same job as one that does. The inspector signs off the venting, the gas pressure and the clearances." },
    { q: "Flex duct or metal?", a: "Metal for the trunk and the main branches; flex only for the last leg to the boot, kept short and straight. Flex is cheap and fast, but every sag and every extra foot costs airflow and adds noise." },
    { q: "How long does an install take?", a: "A furnace and AC change in an existing basement is a one-day job for a two-person crew, two if the ductwork is being reworked. A heat pump retrofit is usually two days because of the line set, the electrical and the commissioning." },
    { q: "How often should the filter be changed?", a: "A 1-inch filter every one to three months; a 4-inch media filter every six to twelve. A dirty filter is the cheapest way to kill a blower motor and freeze a coil, and it is the first thing a technician checks on a warranty call." },
    { q: "Why does my AC freeze up?", a: "Almost always airflow or charge: a dirty filter, a blocked coil, a blower on the wrong speed, or low refrigerant from a leak. Turn it off, thaw it, change the filter, and have the charge and static pressure checked \u2014 adding refrigerant without finding the leak is a repeat visit." },
    { q: "Are there rebates in Alberta?", a: "Federal and municipal programs come and go, and none is open to every household at market income. A cold-climate heat pump is where the money has been; the contractor should show you the current program and the paperwork it needs before you sign, not after." },
    { q: "What is commissioning and why does it matter?", a: "It is the measurement that proves the install: gas manifold pressure, temperature rise, static pressure, airflow at each register, refrigerant charge. The numbers go on a sticker on the furnace and a sheet in your file. Without it nobody knows whether the system is doing what you paid for." }
  ];
  var HVAC_FACTS = [
    { k: "Alberta design temperature", v: "-30 \xB0C outdoor, 22 \xB0C indoor" },
    { k: "Cooling rule of thumb", v: "1 ton per 600 sq ft" },
    { k: "One ton of cooling", v: "12,000 BTU/h \xB7 about 400 cfm" },
    { k: "Heat loss allowance", v: "About 35 BTU per sq ft" },
    { k: "Furnace sizing limit", v: "100\u2013130% of the calculated loss" },
    { k: "Trunk gauge", v: "24 ga galvanized, sealed with mastic" },
    { k: "Branch pipe", v: '26 ga round, 6" \u2248 100 cfm' },
    { k: "Flex duct", v: "R-8, last leg only, short and straight" },
    { k: "Design static pressure", v: "0.5 in. w.c. total" },
    { k: "Condensing vent", v: "ULC-S636 PVC, Category IV" },
    { k: "Gas code", v: "CSA B149.1 \xB7 licensed gasfitter" },
    { k: "Heat loss standard", v: "CSA F280" }
  ];
  var ALBERTA_HVAC_COMPANIES = [];
  var HVAC_QUALITY = [
    { factor: "Sizing to the heat loss", weight: "Highest", detail: "A CSA F280 calculation, furnace within 100\u2013130% of the loss and cooling matched to the same load. Everything else is downstream of this." },
    { factor: "Duct design and sealing", weight: "High", detail: "Manual D sizing, a real return path, mastic on every joint, and static pressure measured at commissioning. This is what the sheet metal trade is for." },
    { factor: "Commissioning numbers", weight: "High", detail: "Temperature rise, gas pressure, charge, airflow \u2014 measured and written down, not guessed by feel." },
    { factor: "Venting and clearances", weight: "High", detail: "Category IV PVC, correct slope, termination clear of intakes, windows and property lines to B149.1." },
    { factor: "Permits and inspection", weight: "Medium", detail: "Gas and electrical permits pulled in the company name, inspection closed out, paperwork to the homeowner." },
    { factor: "Parts and service after the sale", weight: "Medium", detail: "A brand with stock in the province and a company that answers the phone in February." }
  ];

