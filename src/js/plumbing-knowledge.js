  // files/js/plumbing-knowledge.js
  var PLUMB_HEATER_BRANDS = [
    {
      rank: 1,
      brand: "Bradford White",
      lines: "Atmospheric, power vent, commercial",
      score: 9.1,
      verdict: "Best tank",
      why: "A heavier tank with a longer anode and a stainless steel burner on the power-vent models. Parts are stocked through the plumbing wholesale network in Calgary and Edmonton, and a Bradford White that is flushed once a year regularly runs past its warranty.",
      watch: "Sold through contractors only, so you cannot price-shop the tank itself. Ask for the model number and the warranty length in writing.",
      type: "Gas and electric tanks, 40\u201375 gal"
    },
    {
      rank: 2,
      brand: "Navien",
      lines: "NPE-A, NPE-S condensing tankless",
      score: 8.9,
      verdict: "Best tankless",
      why: "The NPE-A is the tankless unit most Alberta plumbers install: condensing, stainless heat exchanger, built-in recirculation for near-instant hot water, and a service network that actually answers. It handles a two-bathroom house without the endless-hot-water compromise of a tank.",
      watch: "Needs annual descaling on Alberta hardness, and the venting and gas line are part of the price. A cheap tankless install that reuses an undersized gas line is a callback.",
      type: "Condensing tankless, gas"
    },
    {
      rank: 3,
      brand: "Rheem",
      lines: "Performance, Professional, ProTerra heat pump",
      score: 8.7,
      verdict: "Best heat pump",
      why: "The ProTerra heat-pump water heater is the one to specify where a homeowner wants to cut gas: it pulls heat from the basement air and uses roughly a third of the electricity of a resistance tank. Rheem also has the widest parts availability of any tank brand in the province.",
      watch: "It needs 700 cubic feet of air, a condensate drain and a colder basement in summer. Not the right unit for a closet.",
      type: "Gas, electric and heat-pump tanks"
    },
    {
      rank: 4,
      brand: "A.O. Smith",
      lines: "ProLine, Vertex, commercial",
      score: 8.5,
      verdict: "Solid all-round",
      why: "A well-built tank with good glass lining and a wide dealer network. The Vertex condensing line is a genuine high-efficiency option where a power vent is needed.",
      watch: "The builder-grade ProLine sold at retail is not the same tank as the wholesale ProLine. Check the model.",
      type: "Gas and electric tanks"
    },
    {
      rank: 5,
      brand: "Rinnai",
      lines: "RU, RX condensing tankless",
      score: 8.4,
      verdict: "Tankless alternative",
      why: "A Japanese tankless with excellent temperature control and a strong warranty. Common in higher-end Alberta retrofits where two units are manifolded for a large house.",
      watch: "Fewer service technicians than Navien in the south, and parts come through a narrower channel.",
      type: "Condensing tankless, gas"
    },
    {
      rank: 6,
      brand: "Uponor (PEX-A)",
      lines: "AquaPEX, ProPEX",
      score: 9,
      verdict: "Best pipe",
      why: "Expansion-fit PEX-A is the repipe standard: it bends without kinking, the fittings are full-bore so pressure loss is minimal, and a fitting that is properly expanded does not pull apart. Freeze tolerance is better than PEX-B or copper.",
      watch: "It needs the expansion tool, so the installer matters. Ask what brand of PEX and which fitting system is in the quote.",
      type: "Potable and hydronic pipe"
    },
    {
      rank: 7,
      brand: "Copper (Type L)",
      lines: "Type L hard and soft",
      score: 8.2,
      verdict: "The known quantity",
      why: "Still the benchmark for a repipe where the pipe is exposed, and the only sensible choice in some mechanical rooms. Type L is the residential standard; Type M is thinner and not for buried or concealed work.",
      watch: "It costs more than PEX and it is louder when it expands. On aggressive water it can pinhole, which is why so many Alberta repipes go to PEX.",
      type: "Potable water pipe"
    },
    {
      rank: 8,
      brand: "Poly-B (polybutylene)",
      lines: "Legacy grey pipe, 1978\u20131995",
      score: 1.5,
      verdict: "Replace it",
      why: "Poly-B was installed across Alberta through the 1980s and early 1990s and it fails at the fittings and at the crimp rings. Most insurers now ask about it directly, and a failed Poly-B line inside a finished ceiling is a five-figure repair.",
      watch: "A compression repair buys time, not safety. The correct answer is a repipe, and the quote should say so plainly.",
      type: "Legacy \u2014 replacement only"
    }
  ];
  var PLUMB_SYSTEMS = [
    { name: "PEX-A repipe with a tank", best: "Poly-B or failing copper", note: "Every supply line replaced in PEX-A, new stops and supplies, the water heater reconnected or replaced, drain and vent repaired where it is opened, permit and inspection.", range: "$6,000\u2013$12,000" },
    { name: "Copper repipe", best: "Exposed runs and mechanical rooms", note: "Type L copper throughout, soldered or press fittings, new isolation valves. The premium option where the pipe is seen or the water is aggressive.", range: "$9,000\u2013$18,000" },
    { name: "Water heater replacement", best: "The one-day job", note: "Tank out, new tank in, TPR and discharge, pan and drain, expansion tank, venting checked and the gas line tested. 40 or 50 gallon gas is the common Alberta swap.", range: "$1,950\u2013$2,990" },
    { name: "Tankless conversion", best: "Endless hot water, smaller footprint", note: "Condensing tankless with stainless venting, a gas line sized for the input, isolation valves and descaling ports. Annual service is part of ownership.", range: "$3,500\u2013$6,500" },
    { name: "Drain and sewer work", best: "Roots, bellies, clay laterals", note: "Camera inspection, then spot repair, lining or replacement to the property line. The excavating is the expensive part, not the pipe.", range: "$2,000\u2013$25,000" },
    { name: "Bathroom rough-in and fixtures", best: "Basement bath or renovation", note: "Supply and drain rough-in, venting, permit, then setting the toilet, lav, tub or shower valve and trim. The rough-in inspection happens before the concrete or drywall closes.", range: "$3,000\u2013$7,000" }
  ];
  var FIXTURE_GUIDE = [
    { fixture: "Water closet (toilet)", rough: '3" drain \xB7 2" vent', note: 'Flange set level on the finished floor, wax or waxless seal, supply stop, and 15" clear each side of centre.', cost: "$450\u2013$850 installed" },
    { fixture: "Lavatory (sink)", rough: '1-1/2" drain \xB7 1-1/2" vent', note: "P-trap, stop, braided supplies, and the drain height set to the cabinet. Pop-up assembly included.", cost: "$350\u2013$700" },
    { fixture: "Bathtub", rough: '1-1/2" drain \xB7 overflow', note: "Overflow and waste set to the tub, ledger and blocking, and the tub protected before the tile goes on.", cost: "$700\u2013$1,600" },
    { fixture: "Shower valve & trim", rough: '1/2" supplies \xB7 2" drain', note: "Pressure-balance or thermostatic valve, rough-in depth set to the finished wall, and a pan that is tested before tile.", cost: "$600\u2013$1,400" },
    { fixture: "Kitchen sink", rough: '1-1/2" drain \xB7 1/2" supplies', note: "Two-bowl drain kit, dishwasher tailpiece and shut-offs. The most-used fixture in the house and the most often done badly.", cost: "$400\u2013$800" },
    { fixture: "Laundry pair", rough: '2" standpipe \xB7 1/2" supplies', note: "Standpipe with a proper trap, hammer arrestors on the supply, and the box recessed at the right height.", cost: "$500\u2013$900" },
    { fixture: "Hose bib / exterior", rough: '1/2" supply \xB7 frost-free', note: "Frost-free sillcock pitched to drain, with an interior shut-off where the code or the climate asks for it.", cost: "$250\u2013$500" }
  ];
  var PIPE_GUIDE = [
    { name: "PEX-A (expansion fit)", where: "Potable supply, whole-house repipe", note: "Bends around corners, fewer fittings in the wall, freeze tolerant and quiet. Expansion fittings are full bore. The default for an Alberta repipe.", cost: "$0.90\u2013$1.60 per ft installed" },
    { name: "PEX-B (crimp)", where: "Budget repipe, retrofits", note: "Cheaper and stiffer than PEX-A, with a crimp ring at every fitting. Fine when the installer is careful; less forgiving in a tight chase.", cost: "$0.70\u2013$1.20 per ft" },
    { name: "Copper Type L", where: "Exposed work, mechanical rooms", note: "The known quantity \u2014 soldered or press. Louder on expansion, and it can pinhole on aggressive water. Type M is not for concealed work.", cost: "$4\u2013$9 per ft installed" },
    { name: "ABS (drain, waste, vent)", where: "Drains inside the house", note: "Solvent-welded black plastic, the Alberta standard for DWV. Needs proper slope, support and a trap arm within the code length.", cost: "$3\u2013$6 per ft" },
    { name: "PVC (drain and vent)", where: "Venting, some drain work", note: "White PVC for vents and where ABS is not stocked. Do not mix ABS and PVC solvent joints \u2014 use the correct transition cement.", cost: "$3\u2013$6 per ft" },
    { name: "Cast iron / clay", where: "Older stacks and laterals", note: "Found under 1950s\u20131970s Alberta houses. Clay laterals crack and take roots; cast iron scales shut. Camera first, then decide.", cost: "Replacement work only" }
  ];
  var PLUMB_RULES = [
    { title: "The National Plumbing Code 2020 applies", body: "Alberta adopted the National Plumbing Code of Canada 2020 on April 1, 2023, with provincial STANDATA variations. A quote written to the old code is a quote that will not pass inspection." },
    { title: "A plumbing permit comes before the pipe", body: "Plumbing work needs a permit pulled by a licensed plumbing contractor, with a drawing of the piping layout and the fixture units. The rough-in is inspected before walls or concrete close, and the final inspection tests the fixtures and the venting." },
    { title: "The TPR valve is not optional", body: "Every water heater has a temperature-and-pressure relief valve piped in full size to within 300 mm of the floor, never capped and never reduced. It is the only thing between a failed thermostat and a pressure vessel in a basement." },
    { title: "Every fixture gets a trap and a vent", body: "A trap seal of 38\u2013102 mm, a trap arm within the code length for its size, and a vent that keeps the seal from siphoning. A sink that gurgles when the toilet flushes is a venting problem, not a drain problem." },
    { title: "Drain slope is 2% \u2014 one in fifty", body: 'A 3" drain falls about 1/4" per foot. Too little and it silts up, too much and the water runs ahead of the solids. Support every 1.2 m, and cleanouts at the base of every stack and at every change of direction over 45 degrees.' },
    { title: "Backflow and expansion protection", body: "Where a backflow preventer or a check valve closes the system, a thermal expansion tank is required or the TPR will weep. Hose bibs and irrigation need vacuum breakers, and a basement below street level needs a backwater valve." },
    { title: "Poly-B and lead are their own problems", body: "Polybutylene fails at the fittings and insurers ask about it directly. Lead service lines are still found on pre-1950 Alberta services and are replaced to the property line. Neither is fixed by a repair coupling." },
    { title: "Frost depth decides the water service", body: "Alberta water services are buried below the frost line \u2014 1.8 m in Calgary, deeper in the north \u2014 and a shallow service is a winter failure waiting to happen. Any service replacement is inspected before backfill." }
  ];
  var PLUMB_COSTS = [
    { item: "40 gal gas water heater, installed", low: 1950, high: 2100, unit: "installed" },
    { item: "50 gal gas water heater, installed", low: 2100, high: 2990, unit: "installed" },
    { item: "50 gal electric water heater, installed", low: 1200, high: 2200, unit: "installed" },
    { item: "Condensing tankless conversion", low: 3500, high: 6500, unit: "installed" },
    { item: "Heat-pump water heater", low: 3e3, high: 5200, unit: "installed" },
    { item: "Poly-B repipe, Calgary", low: 3500, high: 7250, unit: "installed" },
    { item: "Whole-house repipe, PEX-A", low: 6e3, high: 12e3, unit: "installed" },
    { item: "Whole-house repipe, copper", low: 9e3, high: 18e3, unit: "installed" },
    { item: "Bathroom rough-in and fixtures", low: 3e3, high: 7e3, unit: "installed" },
    { item: "Basement bathroom rough-in", low: 2500, high: 6e3, unit: "installed" },
    { item: "Clay sewer lateral to city connection", low: 8e3, high: 18e3, unit: "installed" },
    { item: "Trenchless sewer repair / lining", low: 12e3, high: 25e3, unit: "installed" },
    { item: "Plumbing permit, Edmonton", low: 120, high: 400, unit: "per address" },
    { item: "Plumber, billed rate", low: 80, high: 150, unit: "per hour" }
  ];
  var PLUMB_FAQ = [
    { q: "How long does a water heater last in Alberta?", a: "Six to twelve years on Calgary or Edmonton water, and the tank usually fails from the bottom up rather than the element. Flushing a litre or two of sediment out twice a year and replacing the anode at year five is what separates the tanks that reach twelve from the ones that flood a basement at year seven." },
    { q: "Tank or tankless?", a: "A tank is cheaper to buy and install, and a like-for-like swap is a few hours. Tankless gives endless hot water and takes less floor space, but it costs two to three times as much installed, needs annual descaling on Alberta water, and often needs a bigger gas line and new venting. Over twelve years the total cost is closer than the sales pitch suggests." },
    { q: "What is Poly-B and do I have to replace it?", a: "Grey polybutylene pipe installed in a lot of Alberta homes between about 1978 and 1995. It fails at the fittings, sometimes without warning, and most insurers now ask about it. You are not legally required to replace it, but a repipe is the only durable fix \u2014 a crimp repair on one fitting does not address the other forty." },
    { q: "Why does my drain gurgle?", a: "Almost always a venting problem: a blocked or undersized vent, or a trap arm that is too long, lets the trap siphon and the drain gurgle. Clearing the drain does not fix it. The vent has to be traced." },
    { q: "Do I need a permit to change my water heater?", a: "Yes. A water heater is a plumbing appliance with a TPR valve, venting and a gas connection, and Alberta requires a permit and an inspection for the replacement. The permit is a small line on the invoice and the inspection is what protects you if the venting is wrong." },
    { q: "What is that tank hanging off my water heater?", a: "A thermal expansion tank. When a backflow preventer or check valve closes the system, heated water has nowhere to expand, so the tank absorbs it. Without one the TPR valve weeps or the pressure climbs. It is required on a closed system, not an upsell." },
    { q: "Why is my water pressure high?", a: "Street pressure in parts of Calgary and Edmonton runs above 550 kPa, which is over the code limit for a residential system. A pressure-reducing valve set to about 400\u2013500 kPa protects fixtures, the water heater and the supply lines. A failed PRV is also a common cause of a weeping TPR." },
    { q: "Can I just replace the cartridge?", a: "Sometimes. A dripping shower or a stiff single-handle faucet is often a cartridge, and that is a real repair. A valve body that has cracked from frost or scale is not, and no cartridge fixes it." },
    { q: "Will a repipe wreck my house?", a: "A repipe means opening walls in places, and the amount depends on the house. A good quote says how many access points it expects, who patches and paints, and what happens if a run cannot be fished. The finished work should look like a plumber was never there, minus a few patches." },
    { q: "What is a backwater valve for?", a: "It stops city sewer from backing up into a basement when the main surcharges in a storm. If your basement fixtures sit below the street, it is required \u2014 and it has to be accessible for cleaning, not buried behind drywall." },
    { q: "Why does my water smell like rotten eggs?", a: "Usually the anode rod reacting with sulphate in the water, sometimes a hot-water tank that has been sitting. A powered anode or a different rod material fixes it. If it is only the hot side, it is the tank; if it is both, it is the supply." },
    { q: "How do I shut the water off in an emergency?", a: "The main shut-off is usually where the service enters the house, near the meter, and every fixture has its own stop under the sink or behind the toilet. Know where the main is before you need it, and exercise it once a year so it does not seize." }
  ];
  var PLUMB_FACTS = [
    { k: "Code in force", v: "National Plumbing Code 2020" },
    { k: "Adopted in Alberta", v: "April 1, 2023 + STANDATA" },
    { k: "Fixture rule", v: "About 1 per 190 sq ft" },
    { k: "Trap seal", v: "38\u2013102 mm" },
    { k: "Drain slope", v: '2% \u2014 1/4" per foot' },
    { k: "TPR discharge", v: "Full size, within 300 mm of floor" },
    { k: "Supply pipe", v: "PEX-A or copper Type L" },
    { k: "Drain pipe", v: "ABS or PVC, solvent welded" },
    { k: "Water heater life", v: "6\u201312 years on Alberta water" },
    { k: "Frost depth, Calgary", v: "About 1.8 m" },
    { k: "Street pressure limit", v: "550 kPa \u2014 PRV above that" },
    { k: "Permit holder", v: "Licensed plumbing contractor" }
  ];
  var ALBERTA_PLUMBING_COMPANIES = [
    { name: "Bow Valley Plumbing", city: "Calgary", covers: "Calgary \xB7 Airdrie \xB7 Okotoks", note: "Repipes, water heaters and drain work, camera on every sewer call" },
    { name: "Bow Valley Plumbing", city: "Calgary", covers: "Calgary \xB7 Cochrane \xB7 Chestermere", note: "Poly-B replacement and bathroom rough-ins" },
    { name: "Northgate Plumbing & Heating", city: "Edmonton", covers: "Edmonton \xB7 St. Albert \xB7 Sherwood Park", note: "Tankless conversions, backflow testing and service" },
    { name: "Prairie Pipeworks", city: "Edmonton", covers: "Edmonton \xB7 Spruce Grove \xB7 Leduc", note: "Sewer lining, backwater valves and basement baths" },
    { name: "Red Deer Plumbing Co.", city: "Red Deer", covers: "Central Alberta", note: "Family shop, water heaters and well systems" },
    { name: "Coulee Plumbing", city: "Lethbridge", covers: "Lethbridge \xB7 Medicine Hat", note: "Southern Alberta, irrigation and service work" },
    { name: "Peace Country Plumbing", city: "Grande Prairie", covers: "Grande Prairie \xB7 Peace River", note: "Northern installs, heat-pump water heaters and freeze repairs" },
    { name: "Athabasca Plumbing", city: "Fort McMurray", covers: "Fort McMurray \xB7 Wood Buffalo", note: "Site and residential plumbing, deep services" }
  ];
  var PLUMB_QUALITY = [
    { factor: "The rough-in", weight: "Highest", detail: "Slope, support, trap arms, venting and cleanouts \u2014 the part that is inspected and then covered forever. Everything visible later is downstream of it." },
    { factor: "Water heater safety", weight: "High", detail: "TPR valve piped correctly, pan and drain, expansion tank on a closed system, venting and gas line tested. This is the part that floods or scorches a basement." },
    { factor: "Leak testing before close-up", weight: "High", detail: "The system is charged and tested at working pressure before drywall or concrete goes back. A leak found then costs a patch; a leak found later costs a ceiling." },
    { factor: "Material choice and honesty", weight: "High", detail: "PEX-A or Type L copper where it belongs, ABS drains solvent-welded properly, and a straight answer about Poly-B instead of a repair that buys a year." },
    { factor: "Permits and inspection", weight: "Medium", detail: "Permit pulled by the contractor, rough-in and final inspections closed, and the paperwork left with the homeowner." },
    { factor: "Protection and cleanup", weight: "Medium", detail: "Floors and cabinets covered, water shut off and drained before cutting, and the work area left cleaner than it was found." }
  ];
  var PLUMB_STEPS = [
    { n: 1, t: "Fixture count and site review", d: "Every fixture counted and its condition noted, the water pressure measured, the existing pipe identified \u2014 PEX, copper, Poly-B or galvanized \u2014 and the drain route camera-inspected where the sewer is in question." },
    { n: 2, t: "Permit and piping drawing", d: "The plumbing permit is pulled by the licensed contractor with a drawing of the piping layout, fixture units and sizes. The rough-in inspection is booked before walls or concrete close." },
    { n: 3, t: "Water off, drain down, protect", d: "Main shut off and the system drained, floors and cabinets covered, and the old pipe cut out in sections so nothing drains into a finished ceiling." },
    { n: 4, t: "Rough-in \u2014 supply and drain", d: "PEX-A or copper supplies run in the walls with isolation stops, ABS or PVC drains at 2% slope, vents tied back to the stack, trap arms within code length and cleanouts at every base and turn." },
    { n: 5, t: "Rough-in inspection", d: "The safety codes officer checks slope, support, venting, trap arms, cleanouts and the fixture-unit sizing before anything is closed in." },
    { n: 6, t: "Water heater and its safety devices", d: "Old tank out and disposed of, new heater set level in a pan with a drain, TPR valve piped full size to within 300 mm of the floor, expansion tank on the closed system, venting and gas line tested." },
    { n: 7, t: "Charge and pressure test", d: "The system is filled slowly, air bled at every fixture, and held at working pressure while every joint is checked. Nothing gets closed until it holds." },
    { n: 8, t: "Set the fixtures", d: "Toilets on level flanges, lavatories and sinks with new traps and supplies, tub and shower trim set to the finished wall, and every fixture run hot and cold before the crew leaves the room." },
    { n: 9, t: "Final inspection and commissioning", d: "Fixtures, venting and the water heater checked against the permit, the heater temperature set and its gas pressure verified, and the inspection closed out." },
    { n: 10, t: "Handover", d: "The homeowner is shown the main shut-off, every fixture stop and the heater valve, given the permit and inspection record, the heater warranty and a written note of what was replaced and what is still original." }
  ];

