  // files/js/steam-knowledge.js
  var STEAM_BRANDS = [
    {
      rank: 1,
      brand: "Viessmann",
      lines: "Vitodens, Vitocrossal, commercial",
      score: 9.2,
      verdict: "Best condensing",
      why: "The Vitodens is the boiler most Alberta hydronic contractors put in a house: stainless radial burner, modulating turndown down to about 20%, outdoor reset built in, and a service network that carries parts in Calgary and Edmonton. It holds efficiency at part load, which is where an Alberta house actually runs.",
      watch: "It wants a proper primary/secondary header and clean water. A Viessmann piped into a dirty old system with no dirt filter is a warranty argument waiting to happen.",
      type: "Condensing hydronic and combi boilers"
    },
    {
      rank: 2,
      brand: "Lochinvar",
      lines: "Noble, Knight, Crest",
      score: 9,
      verdict: "Best commercial crossover",
      why: "The Knight and Crest lines are the default where a job crosses from residential into commercial: high turndown, cascading controls, and the same platform from a house to a plant room. Parts are stocked through the mechanical wholesalers in both major cities.",
      watch: "The controls are powerful and easy to misconfigure. Commissioning has to be done by someone who reads the manual, not someone who leaves everything at factory defaults.",
      type: "Condensing boilers, volume water heaters"
    },
    {
      rank: 3,
      brand: "IBC",
      lines: "EX, VFC, SL series",
      score: 8.7,
      verdict: "Alberta favourite",
      why: "A Canadian condensing boiler with a strong Alberta installed base and a simple, serviceable layout. Common in retrofits where the near-boiler piping has to fit a tight mechanical room.",
      watch: "Older models have known heat-exchanger and fan issues; ask for the model and the service history before buying a used one.",
      type: "Condensing hydronic and combi boilers"
    },
    {
      rank: 4,
      brand: "Navien",
      lines: "NCB combi, NFB",
      score: 8.6,
      verdict: "Best combi",
      why: "The NCB combi gives a house hydronic heat and domestic hot water from one box, with stainless heat exchanger and recirculation for near-instant hot water. It is the unit that most often replaces a tank and a boiler in one visit.",
      watch: "Combi output is split between heat and hot water. A big house with a big tub can starve the heating side in a cold snap unless it is sized properly.",
      type: "Combi and condensing boilers"
    },
    {
      rank: 5,
      brand: "Weil-McLain",
      lines: "EG, SGO steam, Eco",
      score: 8.4,
      verdict: "The steam standard",
      why: "Where a house still has one-pipe steam, Weil-McLain is the boiler that gets installed: cast-iron sections, a proper steam trim package, and parts that every mechanical wholesaler in the province carries.",
      watch: "Steam is a different trade from hot water. A steam boiler sized like a hot-water boiler, or piped without the right header and Hartford loop, will bang and short-cycle forever.",
      type: "Cast-iron steam and hot-water boilers"
    },
    {
      rank: 6,
      brand: "Victaulic",
      lines: "Grooved couplings, fittings, valves",
      score: 8.9,
      verdict: "Best joining system",
      why: "Grooved mechanical joints are how commercial pipe is assembled in Alberta: no hot work, a coupling that accommodates expansion and vibration, and a system that can be taken apart. On process and plant work it is the default.",
      watch: "Grooving is only as good as the cut. An out-of-square or burred groove leaks, and the coupling gets blamed.",
      type: "Grooved pipe joining, commercial"
    },
    {
      rank: 7,
      brand: "ProPress (Viega)",
      lines: "Copper press fittings",
      score: 8.5,
      verdict: "Best press system",
      why: "Press copper replaces a lot of soldering on service work: a calibrated tool makes a joint in seconds, with no open flame around a boiler or a finished wall. It is accepted by the codes and by most insurers.",
      watch: "The tool has to be calibrated and the fitting has to match the jaw. A press joint made with the wrong jaw looks finished and fails later.",
      type: "Press copper and stainless fittings"
    },
    {
      rank: 8,
      brand: "Aquatherm / PP-R",
      lines: "Polypropylene process pipe",
      score: 8,
      verdict: "Specialty",
      why: "Heat-fused polypropylene for process water, glycol and corrosive duty where steel would corrode. Common in commercial mechanical rooms and food-process work.",
      watch: "Fusion welding is a skill of its own, and the pipe needs expansion loops and proper support. Not a substitute for steel on high temperature or high pressure.",
      type: "Fused polypropylene process piping"
    }
  ];
  var STEAM_SYSTEMS = [
    { name: "Hydronic in-floor", best: "Basements, garages, whole-home retrofits", note: "Condensing boiler, primary/secondary headers, a manifold per floor, PEX loops in the slab or under the subfloor, zone actuators, thermostats and outdoor reset. The most comfortable heat and the most disruptive retrofit.", range: "$12\u2013$25 per sq ft" },
    { name: "Panel radiators", best: "Homes without floor access", note: "Steel panel radiators on each zone, piped in PEX or copper, with thermostatic valves. Less floor work than in-floor and faster to heat.", range: "$5,900\u2013$6,100 per zone" },
    { name: "Combi boiler + indirect tank", best: "Heat and hot water in one plant", note: "One condensing boiler serves both the hydronic loops and a stainless indirect tank, with priority control for domestic hot water.", range: "$6,400 per zone" },
    { name: "One-pipe steam", best: "Older Alberta houses with radiators", note: "Cast-iron steam boiler, near-boiler header and Hartford loop, main vents, radiator vents and traps. Banging, short-cycling and uneven heat are all piping problems.", range: "$6,600 per zone" },
    { name: "Snow-melt", best: "Driveways, walks, loading ramps", note: "A glycol loop in the slab, a heat exchanger off the boiler, slab sensor and outdoor sensor, and a control that starts the loop before the snow arrives.", range: "$5,900 per zone" },
    { name: "Commercial process piping", best: "Plants, shops, mechanical rooms", note: "Carbon steel and grooved pipe, pumps, valves, heat exchangers, supports and insulation, built to ASME B31.1 or B31.3 and Hydro-tested before handover.", range: "$6,400 per zone" }
  ];
  var STEAM_COMPONENTS = [
    { part: "Condensing boiler", job: "Makes the heat", note: "Modulating, stainless or aluminium heat exchanger, 95%+ AFUE. Since July 1, 2023 a mid-efficiency boiler cannot be installed in Alberta." },
    { part: "Primary / secondary headers", job: "Decouples flow", note: "Keeps boiler flow constant while zone flow changes. Skipping it is the most common reason a new boiler short-cycles." },
    { part: "Circulator pumps", job: "Moves the water", note: "One on the boiler loop, one per secondary manifold. ECM pumps cut power use and hold head as zones open and close." },
    { part: "Expansion tank", job: "Absorbs expansion", note: "Sized to the system water volume. A waterlogged tank lifts the relief valve and looks like a boiler problem." },
    { part: "Air separator & dirt filter", job: "Protects the pump", note: "Air and magnetite are what destroy circulators and plug heat exchangers. A dirt filter and separator are cheap insurance." },
    { part: "Low-water cut-off", job: "Safety", note: "Cuts the burner if the boiler loses water. Required on steam, and good practice on any boiler with a large water volume." },
    { part: "Pressure relief valve", job: "Safety", note: "Set at the boiler rating, piped full size to a safe discharge. It is not a service valve and must never be capped." },
    { part: "Zone valves & actuators", job: "Control", note: "One per zone on a manifold, driven by the thermostat. End switches start the pump when any zone calls." },
    { part: "Outdoor reset", job: "Efficiency", note: "Raises the supply temperature as it gets colder outside instead of running flat out. The single biggest comfort and gas saving on a hydronic system." },
    { part: "Glycol", job: "Freeze protection", note: "Propylene glycol in snow-melt and garage loops, with the concentration checked at commissioning and every fall." },
    { part: "Steam traps & vents", job: "Steam only", note: "Traps let condensate out and keep steam in; main and radiator vents let air out so steam can fill the radiator." },
    { part: "Condensate neutralizer", job: "Condensing boilers", note: "Condensate is acidic. It is neutralized before it reaches the floor drain, and the neutralizer is a service item." }
  ];
  var STEAM_JOINTS = [
    { name: "Grooved (Victaulic)", where: "Commercial steel pipe", note: "Roll or cut groove, coupling with a gasket. No hot work, accommodates movement, can be disassembled. The commercial default.", code: "AWWA / ASME B31" },
    { name: "Press (ProPress)", where: "Copper and stainless, service work", note: "A calibrated press tool swages the fitting onto the pipe. Fast, no flame, but the jaw and fitting must match.", code: "CSA B149.1 / manufacturer" },
    { name: "Soldered copper", where: "Residential hydronic and domestic water", note: "Lead-free solder, flux and heat. Still the benchmark for a small plant room, and the easiest to inspect.", code: "ASTM B828" },
    { name: "Brazed copper", where: "High temperature, medical gas", note: "Silfos or similar, purged with nitrogen. Required where solder would soften, and on medical gas with a certified brazer.", code: "NFPA 99 / ASME IX" },
    { name: "Welded carbon steel", where: "Process and steam piping", note: "GTAW root and SMAW fill, or GMAW. The welder is qualified to a procedure and the joint is inspected, not just eyeballed.", code: "ASME B31.1 / B31.3" },
    { name: "Threaded steel", where: "Small-bore steam and gas", note: "Cut, reamed and threaded to NPT, with pipe dope or tape. Common on gas piping and steam trim.", code: "ASME B1.20.1" },
    { name: "Fused polypropylene", where: "Process water and corrosive duty", note: "Heat fusion with a calibrated tool. Needs expansion loops and support; not for high pressure or temperature.", code: "Manufacturer / CSA" }
  ];
  var STEAM_RULES = [
    { title: "A boiler needs ABSA before it runs", body: "Under the Pressure Equipment Safety Regulation a boiler must have a registered design and a certificate of inspection permit before it is operated. ABSA inspects new installations, and repairs or alterations are inspected and certified \u2014 this is not a municipal paperwork step." },
    { title: "Only condensing boilers since July 2023", body: "Alberta stopped allowing mid-efficiency boilers to be installed on July 1, 2023. A quote for a standard-efficiency boiler in 2026 is either old stock or a code problem." },
    { title: "Gas work is a separate ticket and permit", body: "The gas line, sediment trap, union and venting are done by a licensed gasfitter under a gas permit to CSA B149.1. The boiler vent is ULC-S636 stainless, terminated to the clearance in the code." },
    { title: "Steam is not hot water", body: "A steam boiler is sized on the connected radiator load, not floor area, and piped with a near-boiler header, equalizer and Hartford loop. Wrong piping means banging, water hammer and short-cycling; no control setting fixes it." },
    { title: "Relief and low-water protection", body: "Every boiler has a pressure relief valve piped full size to a safe discharge and, on steam and larger hot-water plants, a low-water cut-off. Neither is optional and neither may be valved off." },
    { title: "Air and dirt are the enemy", body: 'A hydronic system needs an air separator, a dirt filter and a properly sized expansion tank. Most "boiler problems" in Alberta are water problems: air, magnetite, make-up water or a waterlogged tank.' },
    { title: "Glycol and backflow", body: "Snow-melt and garage loops run propylene glycol, with the mix checked at commissioning and each fall. The make-up water connection needs a backflow preventer so glycol cannot reach the potable supply." },
    { title: "Medical gas and process work are restricted", body: "Medical gas piping needs a certified installer and a brazing procedure under NFPA 99. Process piping is built and tested to ASME B31.1 or B31.3, with the welder qualified and the joints inspected." }
  ];
  var STEAM_COSTS = [
    { item: "New condensing boiler, installed", low: 8e3, high: 2e4, unit: "installed" },
    { item: "Combi boiler, installed", low: 7890, high: 11500, unit: "installed" },
    { item: "Boiler replacement, existing zones", low: 6e3, high: 12e3, unit: "installed" },
    { item: "Hydronic in-floor, whole home", low: 12, high: 25, unit: "per sq ft" },
    { item: "Hydronic loops only, boiler existing", low: 8, high: 16, unit: "per sq ft" },
    { item: "Panel radiator system", low: 5900, high: 6100, unit: "per zone" },
    { item: "Steam boiler replacement", low: 6600, high: 9e3, unit: "per zone" },
    { item: "Snow-melt loop", low: 5500, high: 7e3, unit: "per zone" },
    { item: "Commercial process piping", low: 6400, high: 12e3, unit: "per zone" },
    { item: "ABSA registration and inspection", low: 300, high: 900, unit: "per boiler" },
    { item: "Mechanical / gas permit", low: 150, high: 500, unit: "per job" },
    { item: "Pipefitter, billed rate", low: 110, high: 140, unit: "per hour" }
  ];
  var STEAM_FAQ = [
    { q: "What does a steamfitter-pipefitter actually do?", a: "Lays out, fabricates, assembles, maintains and repairs piping systems that carry water, steam, gas, chemicals and fuel: hydronic heating, steam heating, process piping, heat exchangers, pumps, boilers and their controls, compressed gas, and medical gas under a separate certification. In Alberta it is a designated trade \u2014 four periods of 1,560 hours each, 7,200 hours total, with a journeyperson certificate and an optional Red Seal." },
    { q: "Boiler or furnace \u2014 which is better for an Alberta house?", a: "A furnace heats air through ducts and can add cooling; a boiler heats water through radiators or floor loops and cannot cool. A boiler is quieter, gentler on dust allergies and pairs with in-floor heat, but a retrofit is disruptive and more expensive. A furnace is cheaper to install and easier to add AC to." },
    { q: "How long does a boiler last?", a: "A well-maintained condensing boiler runs 15 to 20 years; cast-iron steam boilers often go 25 to 30. Water quality and annual service decide it more than the brand. A boiler fed with hard make-up water and no dirt filter will scale and fail early." },
    { q: "Why does my steam radiator bang?", a: "Water hammer: condensate is sitting in the pipe and steam is pushing it into a fitting. Causes are a bad trap, a sagging pipe with the wrong pitch, a failed main vent or a boiler with the wrong near-boiler piping. A new boiler will not fix it; the piping and traps have to be right." },
    { q: "Do I need a permit for a boiler?", a: "Yes, several. A mechanical permit from the municipality, a gas permit for the gas connection, and ABSA registration and a certificate of inspection permit for the boiler itself. A contractor who says a boiler swap needs no permit is telling you they do not intend to have it inspected." },
    { q: "Why is my boiler short-cycling?", a: "Usually flow: no primary/secondary header, a pump sized wrong, zones that are too small for the boiler minimum fire, or air in the system. A modulating boiler that cannot turn down far enough will cycle no matter what the thermostat says." },
    { q: "Can I add in-floor heating to my existing boiler?", a: "Sometimes. The boiler has to have the capacity, and the loop needs a mixing valve or a separate secondary manifold because floor loops run at a much lower temperature than radiators. If the boiler is near the end of its life, replacing it with a condensing unit and doing the loops at the same time is usually the better spend." },
    { q: "What is glycol for, and does it need changing?", a: "Freeze protection in snow-melt and garage loops, plus corrosion inhibition. The concentration is checked at commissioning and every fall, and the fluid is replaced every few years. A loop that has been topped up with water instead of glycol will freeze and split." },
    { q: "Why does the boiler relief valve keep weeping?", a: "A waterlogged or undersized expansion tank, a failed fill valve over-pressurizing the system, or a relief valve that has already lifted and not reseated. Fixing the tank is the usual answer; replacing the valve without fixing the cause just moves the problem." },
    { q: "What is a low-water cut-off?", a: "A safety device that shuts the burner off if the boiler water level drops, so the heat exchanger or cast-iron sections are not fired dry. Required on steam boilers, and required or strongly recommended on many hot-water plants." },
    { q: "Can a pipefitter do gas work?", a: "Only with the gas ticket and the gas permit. In Alberta gas fitting is a separate certification from steamfitting, and a company may hold both. Ask for both tickets on a boiler job, because the gas line is part of it." },
    { q: "What is commissioning, and why does it matter?", a: "The measured handover: combustion analysis, gas pressure, supply and return temperatures, flow rates, glycol concentration, relief valve test and controls set up. A boiler that is installed but not commissioned is only half installed." }
  ];
  var STEAM_FACTS = [
    { k: "Alberta trade", v: "Steamfitter-pipefitter" },
    { k: "Apprenticeship", v: "4 periods \xB7 1,560 hrs each" },
    { k: "Total hours", v: "7,200" },
    { k: "Classroom", v: "8 weeks per period" },
    { k: "Certification", v: "Journeyperson + optional Red Seal" },
    { k: "Boiler regulator", v: "ABSA \xB7 Pressure Equipment Safety Reg." },
    { k: "Gas code", v: "CSA B149.1" },
    { k: "Boiler efficiency", v: "Condensing only since July 2023" },
    { k: "Hydronic design", v: "One zone per ~750 sq ft" },
    { k: "Radiant cost", v: "$12\u2013$25 per sq ft installed" },
    { k: "Pipefitter rate", v: "$110\u2013$140 per hour" },
    { k: "Steam vs hot water", v: "Different sizing and piping" }
  ];
  var ALBERTA_STEAM_COMPANIES = [];
  var STEAM_QUALITY = [
    { factor: "Near-boiler piping", weight: "Highest", detail: "Primary/secondary headers, air separation, expansion and pump placement. Everything downstream depends on it, and it is what a good pipefitter is judged on." },
    { factor: "Water quality and treatment", weight: "High", detail: "Dirt filter, air separator, glycol concentration, make-up water and a neutralizer on a condensing boiler. Water is what kills boilers and circulators." },
    { factor: "Safety devices", weight: "High", detail: "Relief valve piped full size, low-water cut-off, gas train and venting to CSA B149.1. This is the part that protects the house." },
    { factor: "Commissioning", weight: "High", detail: "Combustion analysis, gas pressure, flow and \u0394T, outdoor reset and zone balance measured and written down \u2014 not left at factory defaults." },
    { factor: "ABSA and permits", weight: "Medium", detail: "Registered boiler, certificate of inspection, gas and mechanical permits closed out, and the paperwork handed to the owner." },
    { factor: "Support and insulation", weight: "Medium", detail: "Pipe supported at the code spacing, insulated where it should be, labelled at the boiler, and left tidy enough that the next technician can work on it." }
  ];
  var STEAM_STEPS = [
    { n: 1, t: "Heat loss and site review", d: "Room-by-room heat loss to CSA F280 at the -30 \xB0C Alberta design temperature, existing pipe and boiler surveyed, water tested, and the mechanical room measured for clearances and venting." },
    { n: 2, t: "Design and boiler selection", d: "Boiler sized to the loss with modulation that matches the smallest zone, zones laid out, pump heads calculated, and the near-boiler piping drawn before anything is ordered." },
    { n: 3, t: "Permits and ABSA registration", d: "Mechanical and gas permits pulled, the boiler design registered with ABSA, and the inspection booked. The certificate of inspection permit is required before the boiler is operated." },
    { n: 4, t: "Removal and make-safe", d: "Old boiler drained and disconnected, gas capped and purged, electrical isolated, and the old unit removed without cutting the header into the rest of the house." },
    { n: 5, t: "Near-boiler piping", d: "Primary/secondary headers, air separator, dirt filter, expansion tank, relief valve, low-water cut-off, fill and backflow, and the circulators set in the right place in the loop." },
    { n: 6, t: "Zones, loops and emitters", d: "Manifolds, PEX loops or radiators, zone valves and actuators, thermostats and outdoor reset. Loops pressure-tested and recorded before the floor is closed." },
    { n: 7, t: "Gas, venting and electrical", d: "Gas line sized and piped with a sediment trap under the gas permit, ULC-S636 vent terminated to CSA B149.1, condensate neutralized, and the boiler on its own circuit with a disconnect." },
    { n: 8, t: "Fill, purge and pressure test", d: "System filled with treated water and glycol where required, every loop purged of air, and held at pressure while every joint is checked before insulation goes on." },
    { n: 9, t: "Commissioning and inspection", d: "Combustion analysis, gas pressure, supply and return temperatures, flow and \u0394T at each zone, relief valve tested, controls set up, and ABSA and the gas inspection signed off." },
    { n: 10, t: "Handover", d: "Owner shown the boiler, the isolation valves, the fill and glycol points and the reset curve, given the ABSA permit, the commissioning sheet, the warranty and the service schedule." }
  ];

