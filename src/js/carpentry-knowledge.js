  // files/js/carpentry-knowledge.js
  var CARPENTRY_BRANDS = [
    {
      rank: 1,
      brand: "SPF #2 & Btr (Western mills)",
      lines: "Studs, plates, joists, rafters",
      score: 9.3,
      verdict: "The everyday frame",
      why: "Spruce-pine-fir from BC and Alberta mills is what most of the province is framed with: stable, straight, takes a nail well and is graded #2 & Btr or Stud. It is the cheapest way to build a straight wall, and every yard in Alberta stocks it.",
      watch: "It is not a beam. An SPF 2x10 has a span limit, and cutting or notching it weakens it. Anything with a long span needs engineered wood or a stamp.",
      type: "Dimension lumber, SPF"
    },
    {
      rank: 2,
      brand: "Weyerhaeuser (Trus Joist)",
      lines: "TJI joists, Microllam LVL, Parallam PSL",
      score: 9.2,
      verdict: "Best engineered floor",
      why: "The TJI joist, Microllam LVL and Parallam PSL are the default engineered floor and beam package on Alberta custom homes: long spans, straight floors, and a design table for every span and load. The TJI is light enough for two carpenters to set by hand.",
      watch: "Every TJI needs its manufacturer detail: web stiffeners at bearings, rim board, squash blocks and joist hangers sized for the joist. Cut a web in the wrong place and the span rating is void.",
      type: "I-joists, LVL, PSL"
    },
    {
      rank: 3,
      brand: "Boise Cascade",
      lines: "BCI joists, AJS, LVL",
      score: 9,
      verdict: "The other floor system",
      why: "BCI joists and Boise LVL are the second big engineered floor package in the province, with design software, hangers and rim board to match. Often the better price on a big order and stocked through the same yards.",
      watch: "Do not mix parts from two systems. A hanger or rim board from another manufacturer has to be approved by the joist engineer, not guessed at.",
      type: "I-joists, LVL, rim board"
    },
    {
      rank: 4,
      brand: "West Fraser",
      lines: "Sundance, engineered wood, lumber",
      score: 8.8,
      verdict: "Alberta mill supply",
      why: "A Canadian mill with lumber and engineered products in the same order book, and consistent supply into the Alberta yards. Good for a builder who wants the whole frame from one purchase order.",
      watch: "Availability moves with mill runs. On a tight schedule, confirm the ship date before you promise a framing day.",
      type: "Lumber and engineered wood"
    },
    {
      rank: 5,
      brand: "LP SolidStart",
      lines: "LSL, LVL, I-joists",
      score: 8.5,
      verdict: "Straight and stable",
      why: "Laminated strand lumber is stiffer and more dimensionally stable than solid lumber, which makes it a good pick for long headers, tall studs and anything that has to stay straight after the heat comes on.",
      watch: "It is heavier and harder than SPF, and it needs the specified nails or screws. It also costs more per foot than a built-up beam.",
      type: "LSL, LVL, I-joists"
    },
    {
      rank: 6,
      brand: "Structurlam / mass timber",
      lines: "Glulam, CLT panels",
      score: 8.4,
      verdict: "For big spans",
      why: "Glulam beams and cross-laminated timber panels carry what sawn lumber cannot: long clear spans, exposed structure, and a building that goes up dry. Alberta has a mass timber supply chain and the code paths to use it.",
      watch: "Mass timber is engineered work. Connections, fire performance, acoustics and moisture protection during construction all need design, not a field decision.",
      type: "Glulam and CLT"
    },
    {
      rank: 7,
      brand: "Simpson Strong-Tie",
      lines: "Hangers, ties, hold-downs, screws",
      score: 9.1,
      verdict: "The connector standard",
      why: "Almost every structural connection in a wood frame comes out of a Simpson catalogue: joist hangers, hurricane ties, hold-downs, post bases, mudsill anchors and structural screws, each with a published load. The inspector looks for the right connector, not just a nail.",
      watch: "The nail matters as much as the hanger. The specified nail and fill pattern is what gives the published load; substituted nails or missing holes cut it.",
      type: "Structural connectors and fasteners"
    },
    {
      rank: 8,
      brand: "Trex / Fiberon",
      lines: "Composite decking and railing",
      score: 8.2,
      verdict: "The deck surface",
      why: "Composite decking does not splinter, rot or need staining, and the hidden fastener systems give a clean surface. It is what most Alberta decks are topped with now, over a pressure-treated frame.",
      watch: "Composite moves with temperature. Joist spacing, end gaps and picture-frame borders follow the manufacturer, and a tight butt joint buckles in July.",
      type: "Composite decking and railing"
    }
  ];
  var CARPENTRY_SYSTEMS = [
    { name: "Full house frame", best: "New build, basement to roof", note: "2x6 exterior walls, engineered floor system, roof trusses or hand-cut rafters, sheathing, housewrap, beams and posts, all plumb, square and braced before the other trades arrive.", range: "$30\u2013$40 per sq ft" },
    { name: "Basement finish framing", best: "Finishing a developed basement", note: "Steel studs and track on the concrete, furred walls, bulkheads, door openings and backing, laid out to the mechanical and electrical rough-in.", range: "$10\u2013$17 per sq ft" },
    { name: "Deck build", best: "Backyard deck or rebuild", note: "Pressure-treated frame on concrete piers, joists, composite or wood decking, aluminum or wood railing and stairs, built to the guard and stair rules in the code.", range: "$30\u2013$45 per sq ft" },
    { name: "Detached garage frame", best: "New garage or shop shell", note: "2x6 walls on the slab, trusses, sheathing and housewrap, with the overhead door and man-door openings framed and the roof ready for shingles.", range: "$25\u2013$36 per sq ft" },
    { name: "Addition / bump-out", best: "More room without moving", note: "Tying a new frame into an existing house: opening the wall, carrying the load on a beam or post, matching the floor and roofline, and flashing the join.", range: "$40\u2013$50 per sq ft" },
    { name: "Mass timber feature frame", best: "Vaulted great rooms, commercial", note: "Glulam beams and CLT panels with engineered connections, exposed structure, and a crane or a careful crew to set it.", range: "$44\u2013$55 per sq ft" }
  ];
  var CARPENTRY_MATERIALS_GUIDE = [
    { part: "Dimension lumber", job: "Studs, plates, joists, rafters", note: "SPF 2x4 and 2x6 for walls, 2x8 to 2x12 for floors and roofs. Graded #2 & Btr, Stud or MSR; the grade stamp is the only proof of strength." },
    { part: "Engineered floor joists", job: "Long, straight floors", note: "I-joists span further than sawn lumber, stay straight, and leave room for ducts and plumbing through the web. Each one has a span table and a web-hole chart." },
    { part: "LVL, LSL and PSL", job: "Beams, headers, posts", note: "Laminated veneer, strand and parallel-strand lumber carry the open spans: garage door headers, beam-and-post openings, long floor beams. Designed to CSA O86." },
    { part: "Glulam", job: "Big exposed beams", note: "Laminated glue timber comes in long lengths and architectural shapes, and is the beam you see in a vaulted room. Connections are engineered." },
    { part: "CLT panels", job: "Mass timber floors and roofs", note: "Cross-laminated timber is a two-way structural panel, set by crane and screwed or bracketed together. It needs a moisture plan during construction." },
    { part: "OSB sheathing", job: "Shear walls and floors", note: '7/16" wall and 3/4" T&G floor sheathing give the frame its racking strength. Nail pattern and panel edge support are what the inspector checks.' },
    { part: "Plywood", job: "Where OSB will not do", note: "Plywood holds up better to repeated wetting and takes a screw at a panel edge. Specified on some roofs, and common under tile and in bathrooms." },
    { part: "ZIP System sheathing", job: "Sheathing plus water barrier", note: "A structural panel with a factory-applied water-resistive coating. It replaces OSB plus housewrap, and the seams are taped." },
    { part: "Housewrap and flashing", job: "Keeping water out", note: "Wrap goes over the sheathing, lapped shingle-style, with sill, head and jamb flashing at every opening. Most water damage is a flashing detail, not the siding." },
    { part: "Connectors", job: "Holding the frame together", note: "Joist hangers, hurricane ties, hold-downs, post bases, straps and mudsill anchors. Each has a published load and a specified nail pattern." },
    { part: "Fasteners", job: "Nails, screws, structural screws", note: "Framing nails are specified by length, diameter and coating. Structural screws replace bolts and lags in some connections. Deck screws are not structural." },
    { part: "Adhesive", job: "Squeak-free floors", note: "Construction adhesive on the joists before the subfloor goes down stops most floor squeaks and adds stiffness. A bead, not a squiggle." },
    { part: "Pressure-treated wood", job: "Anything near concrete or weather", note: "Sill plates, deck frames, posts and anything within 150 mm of grade use treated lumber with the right use category, and stainless or hot-dip galvanized fasteners." },
    { part: "Steel studs and track", job: "Basements and commercial", note: "Light-gauge steel is straight, does not rot, and is quick to lay out on a concrete floor. Cut with snips or a chop saw, screwed, never nailed." },
    { part: "Decking and railing", job: "The finished deck", note: "Pressure-treated, cedar, composite or aluminum. Guard height, baluster spacing and stair geometry come from the National Building Code – 2023 Alberta Edition." }
  ];
  var CARPENTRY_JOINTS = [
    { name: "Nailed", where: "Studs, plates, sheathing, rafters", note: "The default. Nail size, spacing and pattern are specified in the code or the engineer\u2019s design, and overdriven nails tear the paper and weaken the panel.", code: "NBC 9.23" },
    { name: "Screwed", where: "Subfloor, decking, cabinets", note: "Screws hold better than nails in withdrawal and can be removed, but most are not structural. Use the specified structural screw where a connection calls for one.", code: "Manufacturer" },
    { name: "Structural screws and lags", where: "Beams, headers, ledgers", note: "Rated structural screws replace bolts and lags in many connections with a smaller hole and no washer, but only at the published load and spacing.", code: "CSA O86 / engineer" },
    { name: "Through-bolts", where: "Posts, ledgers, heavy connections", note: "Bolt, washer and nut through the member, with the hole drilled, not pounded. The washer spreads the load and the bolt must not be in a notch.", code: "NBC 9.23 / CSA O86" },
    { name: "Hangers and ties", where: "Joists, rafters, uplift", note: "A joist hanger carries the joist, and a hurricane tie holds the rafter to the wall. The connector is chosen for the load and nailed with the specified nails, every hole.", code: "Manufacturer load tables" },
    { name: "Construction adhesive", where: "Subfloor, stairs, blocking", note: "Glue plus nails makes a stiffer, quieter floor. The adhesive needs clean, dry lumber and the right temperature to cure.", code: "Manufacturer" },
    { name: "Timber joinery", where: "Mass timber, exposed frames", note: "Half-laps, dovetails, splines and concealed brackets in glulam and CLT, cut to a shop drawing. This is finish carpentry at structural scale.", code: "Engineer / shop drawings" }
  ];
  var CARPENTRY_RULES = [
    { title: "The National Building Code \u2013 2023 Alberta Edition is the rulebook", body: "Alberta adopts the National Building Code with provincial amendments; the 2023 Alberta Edition is in force. Part 9 covers houses and small buildings: framing, spans, bracing, stairs, guards and fire blocking. Every frame is inspected against it." },
    { title: "A building permit comes before the first nail", body: "Under the Safety Codes Act a building permit is required for a new frame, an addition, a structural change or a finished basement. The permit brings plan review and inspections at framing, rough-in and final." },
    { title: "Long spans need an engineer, not a guess", body: "A beam carrying a floor or a roof, a removed wall, a garage door header or a long deck span is designed \u2014 by an engineer or from a manufacturer\u2019s span table \u2014 and stamped. \u201CIt held on the last house\u201D is not a design." },
    { title: "Bracing and shear walls hold the house square", body: "The frame resists wind and earthquake with braced wall panels and shear walls: sheathing nailed at the specified pattern, hold-downs at the ends and continuous load paths to the foundation. Removing a brace panel to make a bigger window is a structural change." },
    { title: "Notching and boring rules are not suggestions", body: "A joist or stud can only be cut so much: holes in the middle third, no notches in the middle third of a joist, limits on stud boring and on wall plates. An I-joist web hole is only where the manufacturer chart says." },
    { title: "Fire blocking and draft stopping", body: "Concealed spaces in walls, floors and soffits are blocked at specified intervals and at floor and ceiling lines, so a fire cannot travel through the frame. It is inspected before the drywall." },
    { title: "Water management starts at the sheathing", body: "Housewrap, flashing at every opening, a drained and vented cavity behind the cladding, and a roof underlayment. The Alberta climate drives rain and freeze-thaw into every bad detail." },
    { title: "Decks, guards and stairs follow the code", body: "Deck guards are at least 1,070 mm high with openings that stop a 100 mm sphere, stairs have consistent rise and run, and the deck must be tied to the house or braced so it cannot pull away. Deck failures are usually connection failures." },
    { title: "Treated wood where it touches the ground", body: "Sill plates, deck posts and anything within 150 mm of grade use preservative-treated lumber of the right use category, with galvanized or stainless fasteners. Untreated wood at grade rots from the bottom up." },
    { title: "Energy code and air sealing", body: "The Alberta edition carries the energy provisions: insulation levels, window performance, and a continuous air barrier. The carpenter installs the air barrier and the airtight detailing around it; the blower door test finds what was missed." }
  ];
  var CARPENTRY_COSTS = [
    { item: "House framing labour", low: 8, high: 15, unit: "per sq ft" },
    { item: "Full house frame, installed", low: 30, high: 40, unit: "per sq ft" },
    { item: "Basement framing", low: 10, high: 17, unit: "per sq ft" },
    { item: "Deck build, installed", low: 30, high: 45, unit: "per sq ft" },
    { item: "Detached garage frame", low: 25, high: 36, unit: "per sq ft" },
    { item: "Addition frame", low: 40, high: 50, unit: "per sq ft" },
    { item: "Mass timber frame", low: 44, high: 55, unit: "per sq ft" },
    { item: "Finish carpentry and trim", low: 50, high: 100, unit: "per hour" },
    { item: "Carpenter, billed rate", low: 45, high: 75, unit: "per hour" },
    { item: "Engineer\u2019s beam or span design", low: 500, high: 1500, unit: "per beam" },
    { item: "Building permit", low: 400, high: 1500, unit: "per job" },
    { item: "2x4 SPF stud, 8 ft", low: 4, high: 5, unit: "each" }
  ];
  var CARPENTRY_FAQ = [
    { q: "What does a carpenter do?", a: "Builds the structure and the finish: lays out and frames floors, walls and roofs, installs sheathing, beams, stairs, doors, windows, trim and cabinetry. In Alberta, carpenter is a designated trade \u2014 four periods of 1,560 hours each, 7,200 hours total, with a journeyperson certificate and an optional Red Seal. Certification is optional for general carpentry, which is why the ticket and the portfolio matter." },
    { q: "How is framing priced?", a: "By the square foot of floor area framed, sometimes with a separate line for the roof. An Alberta house frame runs $8\u2013$15 a square foot in labour, and $30\u2013$40 installed with the lumber, engineered wood, sheathing, trusses and connectors. A basement is cheaper per square foot because there is no floor or roof; an addition is dearer because it ties into an existing house." },
    { q: "What is the difference between LVL, LSL, PSL and glulam?", a: "All are engineered wood, made by gluing strands or veneers under pressure. LVL is laminated veneer (long beams and headers); LSL is laminated strand (straight, stable studs and headers); PSL is parallel strand (very strong posts and beams); glulam is laminated lumber, often architectural and exposed. Each has published span tables and needs the right connectors." },
    { q: "OSB or plywood?", a: "OSB is the standard sheathing in Alberta: cheaper, consistent and rated for shear walls and floors. Plywood holds up better to repeated wetting, takes a screw at the panel edge and is sometimes specified under tile or on a roof that will be exposed. ZIP sheathing is OSB with a water-resistive coating and taped seams." },
    { q: "Do I need a permit to finish my basement?", a: "Yes. A finished basement is a building permit with plan review and inspections: framing, electrical, plumbing, HVAC, insulation and final. The permit is also what an insurer will ask for. Unpermitted basement work is the most common problem found when a house is sold." },
    { q: "Can you take out a wall?", a: "Only if the load it carries is picked up by a beam or post designed for the span, with the load path carried to the foundation. That needs an engineer or a manufacturer\u2019s table, a permit and an inspection. A wall that \u201Clooks non-load-bearing\u201D is how ceilings sag." },
    { q: "How long does it take to frame a house?", a: "A straightforward Alberta house frames in two to three weeks for a crew of four to six, weather permitting: a week for the floor and walls, a week for the roof, and a few days for sheathing, wrap and straightening. A custom roof or a mass timber frame takes longer." },
    { q: "Why do floors squeak?", a: "Usually the subfloor rubbing on a joist: a missed nail, a joist that shrank, or no adhesive. Glue and screw the subfloor, keep the joists dry, and the squeak does not happen. Fixing it later means cutting the ceiling below." },
    { q: "What is a shear wall?", a: "A wall sheathed and nailed to resist sideways loads \u2014 wind and earthquake \u2014 and hold the house square. The panel nailing pattern, the hold-downs at the ends and the continuous load path down to the foundation are the design. Removing a panel to enlarge a window weakens the house." },
    { q: "How long does a wood frame last?", a: "Centuries if it stays dry. The enemies are water, insects and bad details: a missing flashing, a deck ledger that rots, a sill plate at grade. Treated wood at grade, proper flashing and a drained wall cavity are what make the difference." },
    { q: "What is mass timber?", a: "Glulam beams, cross-laminated timber panels and other engineered wood used as the structure, often exposed. It goes up fast and dry, carries long spans and looks good, but connections, fire performance and moisture protection during construction all need design." },
    { q: "Why does my deck need a permit?", a: "A deck is a structure with guards, stairs and a connection to the house, and most Alberta municipalities require a permit above a small threshold. The inspection checks the footing, the framing, the guard height and the connection \u2014 the things that fail." }
  ];
  var CARPENTRY_FACTS = [
    { k: "Alberta trade", v: "Carpenter" },
    { k: "Apprenticeship", v: "4 periods \xB7 1,560 hrs each" },
    { k: "Total hours", v: "7,200" },
    { k: "Classroom", v: "8 weeks per period" },
    { k: "Certification", v: "Optional \xB7 journeyperson + Red Seal" },
    { k: "Governing code", v: "NBC 2023 Alberta Edition" },
    { k: "Engineered wood", v: "Designed to CSA O86" },
    { k: "Framing labour", v: "$8\u2013$15 per sq ft" },
    { k: "House frame, installed", v: "$30\u2013$40 per sq ft" },
    { k: "Carpenter rate", v: "$45\u2013$75 per hour" },
    { k: "Sheathing", v: '7/16" wall \xB7 3/4" floor' },
    { k: "Deck guard height", v: "1,070 mm minimum" }
  ];
  var ALBERTA_CARPENTRY_COMPANIES = [
    { name: "Cedarline Carpentry", city: "Calgary", covers: "Calgary \xB7 Airdrie \xB7 Cochrane", note: "Custom home framing, additions and decks" },
    { name: "Bow Valley Framing", city: "Calgary", covers: "Calgary \xB7 Okotoks \xB7 High River", note: "Production framing and engineered floors" },
    { name: "Capital Framing", city: "Edmonton", covers: "Edmonton \xB7 St. Albert \xB7 Sherwood Park", note: "Houses, garages and commercial shells" },
    { name: "Northgate Carpentry", city: "Edmonton", covers: "Edmonton \xB7 Spruce Grove \xB7 Leduc", note: "Basements, renovations and finish work" },
    { name: "Central Alberta Builders", city: "Red Deer", covers: "Red Deer \xB7 Lacombe \xB7 Sylvan Lake", note: "Acreage frames and shop buildings" },
    { name: "Coulee Carpentry", city: "Lethbridge", covers: "Lethbridge \xB7 Medicine Hat", note: "Decks, fences and garage frames" },
    { name: "Peace Country Framing", city: "Grande Prairie", covers: "Grande Prairie \xB7 Peace River", note: "Northern builds and snow-load roofs" },
    { name: "Athabasca Timber Works", city: "Fort McMurray", covers: "Fort McMurray \xB7 Wood Buffalo", note: "Mass timber and commercial framing" }
  ];
  var CARPENTRY_QUALITY = [
    { factor: "Straight, square and plumb", weight: "Highest", detail: "A frame that is out of square shows up in every trade after it: cabinets, tile, siding and trim. The best carpenters check the diagonals before the sheathing goes on." },
    { factor: "Structural connections", weight: "Highest", detail: "The right hanger, tie, hold-down and nail pattern at every connection. This is what carries the load and what the inspector signs off." },
    { factor: "Water detailing", weight: "High", detail: "Housewrap lapped correctly, flashing at every opening, a drained wall cavity and a roof that sheds. Water is what destroys a frame, not time." },
    { factor: "Engineered wood done to the design", weight: "High", detail: "Joists set to the span table, web stiffeners and squash blocks where specified, beams and posts on their designed bearing, holes only where the chart allows." },
    { factor: "Air sealing", weight: "Medium", detail: "A continuous air barrier, sealed penetrations and tight plates. It is cheap to do during framing and expensive to fix after drywall." },
    { factor: "Site care and cleanup", weight: "Medium", detail: "Lumber kept dry and off the ground, cuts swept, waste binned, and the frame left ready for the next trade. A wet frame is a call-back." }
  ];
  var CARPENTRY_STEPS = [
    { n: 1, t: "Plans, permit and layout", d: "Reviewed drawings, building permit and plan review, lot and foundation checked for square and elevation, and the layout chalked and snapped before any lumber is cut." },
    { n: 2, t: "Sill and floor system", d: "Sill gasket and anchor bolts, rim board, engineered joists set to the manufacturer\u2019s layout, squash blocks, bridging and subfloor glued and nailed." },
    { n: 3, t: "Walls and shear bracing", d: "Plates laid out, walls framed and stood, corners braced and plumbed, sheathing nailed to the shear pattern, and hold-downs installed at the ends of every braced panel." },
    { n: 4, t: "Beams, headers and posts", d: "LVL, PSL or glulam beams and posts set on their designed bearing, headers sized for the opening, and the connections made with the specified hangers and structural screws." },
    { n: 5, t: "Roof structure", d: "Trusses set, braced and sheeted, or rafters cut and framed to the plan: ridge, hips, valleys, lookouts and the roof sheathing nailed to the pattern." },
    { n: 6, t: "Sheathing, wrap and flashing", d: "Wall sheathing completed, housewrap lapped shingle-style, windows and doors flashed at the sill, jamb and head, and the roof underlayment run." },
    { n: 7, t: "Stairs and openings", d: "Stairs framed to a consistent rise and run, floor openings trimmed and guarded, and the rough openings checked for the doors and windows that are coming." },
    { n: 8, t: "Fire blocking and air sealing", d: "Concealed spaces blocked at floors and ceilings, penetrations sealed, and the air barrier made continuous before the insulation and drywall." },
    { n: 9, t: "Framing inspection", d: "The municipal framing inspection: spans, connectors, bracing, notching and boring, fire blocking and the engineer\u2019s stamps all checked and signed off." },
    { n: 10, t: "Handover to the trades", d: "Frame straightened and swept, temporary heat and weather protection sorted, and the site handed to the electricians, plumbers and HVAC crew with the as-built layout." }
  ];

