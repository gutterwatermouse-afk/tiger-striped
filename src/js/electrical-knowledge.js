  // files/js/electrical-knowledge.js
  var PANEL_BRANDS = [
    {
      rank: 1,
      brand: "Square D (Schneider Electric)",
      lines: "Homeline, QO",
      score: 9.2,
      verdict: "The default",
      why: "Breakers on the shelf in every Alberta wholesaler, a QO line that lasts decades, and AFCI/GFCI breakers that fit without a fight. Homeline is the value panel; QO is the one to specify when the homeowner plans to stay and add circuits later.",
      watch: "Homeline and QO breakers are not interchangeable. Ask which line the quote is for and make sure the spares match.",
      type: "100 A to 400 A service, plug-on and bolt-on"
    },
    {
      rank: 2,
      brand: "Eaton",
      lines: "CH, BR",
      score: 9,
      verdict: "Best breaker supply",
      why: "The CH line is a copper bus, bolt-on panel with a strong warranty and a breaker family that is easy to find in Calgary and Edmonton. Common in new construction and on 400 A services.",
      watch: "The BR line is the value panel and is often confused with CH in a quote. Check the model, not just the brand.",
      type: "100 A to 400 A service"
    },
    {
      rank: 3,
      brand: "Siemens",
      lines: "ES, PL, Murray",
      score: 8.7,
      verdict: "Solid and serviceable",
      why: "A well-built panel with a clean bus and good AFCI behaviour, widely stocked. The ES series is the standard 200 A residential panel in a lot of Alberta basements.",
      watch: "Older Murray panels share the brand history and some breakers are discontinued; a 1980s panel is replaced, not added to.",
      type: "100 A to 400 A service"
    },
    {
      rank: 4,
      brand: "Schneider Electric",
      lines: "Homeline, QO, Solar Ready",
      score: 8.6,
      verdict: "Same as Square D",
      why: "Square D is Schneider. The Solar Ready and generator-ready configurations are worth knowing about for a house adding PV or a standby generator.",
      watch: "Branding on the quote can read either way; the breaker family is what matters.",
      type: "200 A to 400 A service"
    },
    {
      rank: 5,
      brand: "Leviton",
      lines: "Smart Panel, Load Centre",
      score: 8.2,
      verdict: "Smart panel leader",
      why: "The smart panel gives circuit-level monitoring and remote switching, which is genuinely useful in a house with an EV, a heat pump and a suite. Breakers are proprietary but available.",
      watch: "It is a premium product with a premium price, and the app is part of the system. Not the panel for a rental.",
      type: "200 A smart panel"
    },
    {
      rank: 6,
      brand: "GE",
      lines: "Powermark, Q-Line",
      score: 7.2,
      verdict: "Fine, but thinner support",
      why: "A serviceable panel at a lower price, common in older Alberta homes. Breakers are available but the selection in local wholesale is narrower than Square D or Eaton.",
      watch: "Some GE panel families have had breaker availability gaps; check before committing a new service to it.",
      type: "100 A to 200 A service"
    },
    {
      rank: 7,
      brand: "Federal Pacific / Challenger",
      lines: "Stab-Lok, older Challenger",
      score: 2,
      verdict: "Replace on sight",
      why: "These panels are a known fire risk: the breakers can fail to trip under overload. No responsible electrician adds a circuit to one, and most insurers in Alberta ask about them directly.",
      watch: "If a quote proposes keeping a Stab-Lok panel, get another quote. Replacement is the only correct answer.",
      type: "Legacy \u2014 replacement only"
    }
  ];
  var SERVICE_TYPES = [
    { name: "100 A service, panel replacement", best: "A small house with no EV, no suite, no heat pump", note: "The existing service stays; the panel, main breaker and branch breakers are replaced and every circuit is moved over. Permits and inspection included.", range: "$2,000\u2013$4,000" },
    { name: "100 A to 200 A service upgrade", best: "The standard upgrade", note: "New 200 A panel, new meter base and mast or underground service, utility coordination, ground rods and bonding. This is what an EV, a heat pump or a basement suite usually needs.", range: "$2,500\u2013$7,500" },
    { name: "Full rewire with a new service", best: "Knob-and-tube or aluminum branch wiring", note: "Every branch circuit replaced in copper, new boxes and devices, AFCI/GFCI protection, smoke/CO interconnect, new 200 A service and inspection. Usually the whole house, room by room.", range: "$8,000\u2013$25,000" },
    { name: "Dedicated circuit or addition", best: "EV charger, hot tub, shop, suite", note: "One or two new circuits from an existing panel where the load calculation allows it \u2014 with EVEMS where the service cannot carry the full charger load.", range: "$900\u2013$3,000" }
  ];
  var CIRCUIT_GUIDE = [
    { circuit: "General receptacles & lighting", cable: "14/2 NMD90 \xB7 15 A", note: "CEC 8-304 limits a 15 A circuit to 12 outlets. Bedrooms and living areas take AFCI protection.", cost: "$180\u2013$320 each" },
    { circuit: "Kitchen counter receptacles", cable: "12/2 NMD90 \xB7 20 A", note: "Two or more 20 A circuits, split or GFCI protected, no more than 1.5 m from any point on the counter.", cost: "$260\u2013$420 each" },
    { circuit: "Bathroom receptacle & fan", cable: "12/2 \xB7 20 A", note: "GFCI receptacle, fan vented outside on a timer. One bathroom group per circuit.", cost: "$320\u2013$480 each" },
    { circuit: "Range", cable: "8/3 \xB7 40 A", note: "A dedicated 40 A circuit with a 14-50R receptacle, four-wire.", cost: "$350\u2013$650" },
    { circuit: "Dryer", cable: "10/3 \xB7 30 A", note: "A dedicated 30 A circuit, 14-30R, four-wire.", cost: "$300\u2013$550" },
    { circuit: "EV charger, Level 2", cable: "6/3 or 6/2 \xB7 60 A", note: "Hardwired 48 A charger on a 60 A circuit, or 40 A on a 50 A circuit. EVEMS where the service load calculation will not carry it.", cost: "$1,500\u2013$3,000 installed with charger" },
    { circuit: "Heat pump / AC condenser", cable: "10/2 or 8/2 \xB7 30\u201340 A", note: "Sized to the nameplate minimum circuit ampacity, with a disconnect within sight of the unit.", cost: "$450\u2013$900" },
    { circuit: "Garage & exterior", cable: "12/2 \xB7 20 A", note: "GFCI protected, in-use covers. A block-heater circuit is its own 15 A circuit in most Alberta garages.", cost: "$280\u2013$520 each" }
  ];
  var ELECTRICAL_RULES = [
    { title: "A master electrician pulls the permit \u2014 before the work", body: "Alberta issues electrical permits to a master electrician or an electrical contractor with one on staff, not to a helper with a van. The permit is applied for before the first box is cut in, and the inspection is part of the job." },
    { title: "The 2024 Canadian Electrical Code applies", body: "Alberta adopted the 26th edition of the CEC on April 1, 2025, with provincial STANDATA variations. A quote written to the old code is a quote that will not pass inspection." },
    { title: "AFCI on the living areas, GFCI where water is", body: "Arc-fault protection is required on branch circuits serving bedrooms and living areas (CEC 26-724), and ground-fault protection on kitchen, bath, laundry, garage and exterior receptacles (CEC 26-700 series). Both are now built into the breaker or the device, and both are tested at the final inspection." },
    { title: "Tamper-resistant receptacles, everywhere in a dwelling", body: "Every 125 V receptacle in a house has to be tamper-resistant (CEC 26-712). A quote that lists ordinary receptacles is either out of date or planning to fail inspection." },
    { title: "The service has to carry the load calculation", body: "CEC 8-200 and 8-300 set the calculated load: general lighting per square metre, the range and dryer demand factors, the EV charger, the heat pump and the suite. A 100 A service can be legal and still be full \u2014 the calculation, not the breaker size, decides whether a new load fits." },
    { title: "Bonding is not grounding", body: "CEC 10-400 requires the service to be bonded to the water line, the gas line and the panel, with ground rods and a bonding jumper sized to the service. A panel with a separate neutral and ground bar missing its bonding screw will pass a plug tester and fail an inspection." },
    { title: "Knob-and-tube and aluminum are their own problems", body: "Knob-and-tube has no bonding conductor and brittle insulation; it is replaced, not extended. Aluminum branch wiring needs approved CO/ALR connections or copper pigtails, and some insurers in Alberta will not cover a house with either until it is dealt with." },
    { title: "Every circuit gets labelled", body: "The panel directory has to identify what each breaker feeds. It is the first thing a service tech reads and the last thing a bad electrician does." }
  ];
  var ELECTRICAL_COSTS = [
    { item: "Panel replacement, same 100 A service", low: 2e3, high: 4e3, unit: "installed" },
    { item: "100 A to 200 A service upgrade", low: 2500, high: 7500, unit: "installed" },
    { item: "Service upgrade with meter and utility coordination", low: 8e3, high: 15e3, unit: "installed" },
    { item: "Whole-home rewire, 1,000\u20131,200 sq ft", low: 15e3, high: 22e3, unit: "installed" },
    { item: "Complete rewire with panel upgrade", low: 15e3, high: 35e3, unit: "installed" },
    { item: "Knob-and-tube replacement", low: 4e3, high: 15e3, unit: "installed" },
    { item: "Aluminum wiring remediation (CO/ALR)", low: 2500, high: 8e3, unit: "installed" },
    { item: "Level 2 EV charger, 40\u201348 A", low: 1500, high: 3e3, unit: "installed with charger" },
    { item: "EV load management (EVEMS)", low: 700, high: 2e3, unit: "installed" },
    { item: "New dedicated circuit", low: 900, high: 2500, unit: "per circuit set" },
    { item: "Pot lights", low: 150, high: 350, unit: "each installed" },
    { item: "Electrical permit, Calgary", low: 116, high: 900, unit: "by job value" },
    { item: "Electrical permit, Edmonton", low: 166, high: 900, unit: "by job value" },
    { item: "Journeyman electrician, billed rate", low: 110, high: 150, unit: "per hour" }
  ];
  var ELECTRICAL_FAQ = [
    { q: "Do I really need 200 amps?", a: 'Not always \u2014 the load calculation decides. A 1,600 sq ft house with a gas furnace, a gas range and no EV can be perfectly legal on 100 A. Add a 48 A EV charger, a heat pump and a basement suite and the same service is full. The honest answer comes from a CEC 8-200 calculation, not from a salesperson saying "200 is standard now".' },
    { q: "Why does my AFCI breaker keep tripping?", a: "AFCI breakers look for the signature of an arc, and they also trip on a shared neutral, a nicked conductor, a staple driven too hard, or a tired appliance. A tripping AFCI is information, not a nuisance: the circuit gets traced and the fault fixed. Replacing the breaker with a plain one hides the problem and fails the next inspection." },
    { q: "Is aluminum wiring dangerous?", a: "Aluminum branch wiring (common in Canadian homes built roughly 1965\u20131978) is not automatically a fire, but the connections are the weak point. Approved CO/ALR devices or copper pigtails with the correct connectors, torqued to spec, make it safe. Twist-on connectors sold for copper are not acceptable on aluminum." },
    { q: "What about knob-and-tube?", a: "It was legal when it was installed and it has no bonding conductor. Insurance companies increasingly refuse a house with live knob-and-tube, and it cannot be extended or buried in insulation. The fix is replacement circuit by circuit, which is most of a rewire." },
    { q: "Do I need a permit to change a light fixture?", a: "A like-for-like fixture swap is generally homeowner work in Alberta, but anything that opens a circuit, adds a device or touches the panel needs a permit and an inspection. The permit is cheap compared to an insurance claim denied over unpermitted work." },
    { q: "Can I add an EV charger without upgrading the service?", a: "Often yes. A load calculation plus an EVEMS (electric vehicle energy management system) lets the charger share the existing service capacity \u2014 the charger throttles when the house is drawing near its limit. That is usually far cheaper than a service upgrade, and it is code-recognised." },
    { q: "Why are dedicated circuits such a big deal?", a: "Because a circuit is sized for what it feeds. A microwave, a space heater and a hair dryer on one 15 A general circuit is how breakers trip and how connections overheat. A dedicated circuit costs a few hundred dollars during a rewire and a lot more to add afterwards." },
    { q: "What does the inspection actually check?", a: "The rough-in inspection happens before the walls close: box fill, cable support, protection, bonding, panel work. The final inspection checks devices, GFCI and AFCI operation, labelling and the completed load. Both are recorded against the permit." },
    { q: "Are smart panels worth it?", a: "If a house has an EV, a heat pump and a suite, circuit-level monitoring tells you what is actually drawing and lets you shed a load remotely. If it is a straightforward rewire, the money is better spent on a good copper service and proper AFCI protection." },
    { q: "How long does a rewire take?", a: "A 2,000 sq ft house is typically two to three weeks with a two-person crew, working room by room and keeping the power on where possible. A panel swap is a long day; a 200 A service upgrade is one to two days plus the utility connection." },
    { q: "Will the drywall be cut?", a: "Yes, in places. A rewire means fishing cable through finished walls, and some patching is normal \u2014 around boxes, at the panel and where a run cannot be fished. A good quote says how much patching is included and who does it." },
    { q: "What is a bonding screw and why does it matter?", a: "It ties the neutral bar to the panel enclosure at the service, which is how fault current gets back to the source and trips the breaker. Missing or doubled bonding is one of the most common defects an inspector finds, and it is invisible until something goes wrong." }
  ];
  var ELECTRICAL_FACTS = [
    { k: "Code in force", v: "CEC 2024 (26th ed.) + STANDATA" },
    { k: "Residential service", v: "100 A minimum \xB7 200 A practical" },
    { k: "Working rule", v: "1 branch circuit per 70 sq ft" },
    { k: "15 A circuit limit", v: "12 outlets (CEC 8-304)" },
    { k: "General cable", v: "14/2 NMD90 \xB7 15 A" },
    { k: "Kitchen circuits", v: "12/2 \xB7 20 A \xB7 GFCI" },
    { k: "AFCI", v: "Bedrooms and living areas, CEC 26-724" },
    { k: "GFCI", v: "Kitchen, bath, laundry, garage, exterior" },
    { k: "Receptacles", v: "Tamper-resistant in a dwelling, CEC 26-712" },
    { k: "EV charger", v: "48 A on a 60 A circuit, or EVEMS" },
    { k: "Bonding", v: "Water, gas, panel and ground rods, CEC 10-400" },
    { k: "Permit holder", v: "Master electrician / licensed contractor" }
  ];
  var ALBERTA_ELECTRICAL_COMPANIES = [
    { name: "Copperline Electrical", city: "Calgary", covers: "Calgary \xB7 Airdrie \xB7 Okotoks", note: "Rewires, service upgrades and EV chargers, master on every permit" },
    { name: "Copperline Electrical", city: "Calgary", covers: "Calgary \xB7 Cochrane \xB7 Chestermere", note: "Residential service work, aluminum and knob-and-tube remediation" },
    { name: "Northgate Electric", city: "Edmonton", covers: "Edmonton \xB7 St. Albert \xB7 Sherwood Park", note: "Panel upgrades, basement suites and heat pump circuits" },
    { name: "Prairie Current", city: "Edmonton", covers: "Edmonton \xB7 Spruce Grove \xB7 Leduc", note: "EV charger and load management specialist" },
    { name: "Red Deer Wiring Co.", city: "Red Deer", covers: "Central Alberta", note: "Family shop, rewires and farm service work" },
    { name: "Coulee Electric", city: "Lethbridge", covers: "Lethbridge \xB7 Medicine Hat", note: "Southern Alberta, residential and light commercial" },
    { name: "Peace Power & Electric", city: "Grande Prairie", covers: "Grande Prairie \xB7 Peace River", note: "Northern service work, generator inlets and off-grid" },
    { name: "Athabasca Sparks", city: "Fort McMurray", covers: "Fort McMurray \xB7 Wood Buffalo", note: "Site and residential electrical, 400 A services" }
  ];
  var ELECTRICAL_QUALITY = [
    { factor: "The load calculation", weight: "Highest", detail: "A real CEC 8-200 calculation behind the service size, the EV circuit and the suite. Everything else follows from it." },
    { factor: "Rough-in workmanship", weight: "High", detail: "Box fill, cable support every 1.5 m, protection where cable is exposed, no crushed or nicked conductors. This is what the inspector sees and what the homeowner never does." },
    { factor: "Bonding and grounding", weight: "High", detail: "Water, gas, panel and rods bonded and sized correctly, neutral and ground separated at the panel with the bonding screw in place." },
    { factor: "AFCI and GFCI protection", weight: "High", detail: "The right protection on the right circuits, tested at the final inspection, not left as a spare breaker in the box." },
    { factor: "Panel labelling and handover", weight: "Medium", detail: "A directory that matches the house, spare breakers labelled, and the permit and inspection documents left with the homeowner." },
    { factor: "Patching and cleanup", weight: "Medium", detail: "Holes cut where they had to be, patched and swept before the crew leaves, and the homeowner told what was cut and why." }
  ];
  var ELECTRICAL_STEPS = [
    { n: 1, t: "Load calculation and site review", d: "A room-by-room load calculation to CEC 8-200 \u2014 general lighting per square metre, range and dryer demand, the EV charger, the heat pump and any suite \u2014 before a service size or a circuit count is quoted." },
    { n: 2, t: "Permit pulled by the master", d: "The electrical permit is applied for before the first box is cut, with the master electrician of record named and the inspection booked around the rough-in." },
    { n: 3, t: "Service and panel", d: "Meter base, mast or underground, 200 A panel set level, main breaker and bonding screw in place, ground rods driven and the water and gas lines bonded to CEC 10-400." },
    { n: 4, t: "Rough-in", d: "Cable run and supported, boxes set to the finished wall depth, protection where the cable is exposed, box fill checked and every circuit pulled to the panel." },
    { n: 5, t: "Rough-in inspection", d: "The safety codes officer walks the open walls: support, protection, box fill, bonding and panel work. Nothing closes until it passes." },
    { n: 6, t: "Devices and fixtures", d: "Tamper-resistant receptacles, switches, dimmers, pot lights, bath fans on timers, smoke and CO interconnected, exterior and block-heater receptacles with in-use covers." },
    { n: 7, t: "AFCI and GFCI protection", d: "Arc-fault breakers on the living areas and ground-fault protection on kitchen, bath, laundry, garage and exterior, then every device tested with a tester and the breaker." },
    { n: 8, t: "Labelling and directory", d: "Every breaker identified against the room it feeds, spares labelled, and the panel directory typed rather than pencilled." },
    { n: 9, t: "Final inspection", d: "Devices, protection, labelling and the completed load checked against the permit, and the inspection closed out." },
    { n: 10, t: "Handover", d: "The permit and inspection record, the panel schedule, the warranty and a walkthrough of what was replaced \u2014 plus what was patched and what the homeowner should watch." }
  ];

