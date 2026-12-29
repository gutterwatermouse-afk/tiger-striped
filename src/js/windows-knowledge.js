  // files/js/windows-knowledge.js
  var WINDOWS_BRANDS = [
    {
      rank: 1,
      brand: "All Weather Windows",
      lines: "Vinyl, triple-pane, patio doors",
      score: 9.3,
      verdict: "The Alberta default",
      why: "Built in Edmonton and sold through dealers across the province, so a replacement unit is measured, built and delivered on a western Canadian lead time rather than a container schedule. The triple-pane vinyl line is what most Alberta retrofits end up specifying, and parts and service are local.",
      watch: "Dealer pricing moves a lot between outlets. Get the same unit number quoted twice before assuming a price is the market.",
      type: "Vinyl and hybrid windows, patio doors"
    },
    {
      rank: 2,
      brand: "Durabuilt Windows & Doors",
      lines: "Vinyl, hybrid wood-interior, doors",
      score: 9.1,
      verdict: "Best hybrid line",
      why: "An Edmonton manufacturer with a strong hybrid window \u2014 vinyl outside, a finished wood interior that takes stain and paint like a wood window. It is the sensible middle for a older home where the interior trim matters and clad wood is too expensive.",
      watch: "Custom colours and non-standard sizes add weeks. Confirm the ship date before the crew is booked.",
      type: "Vinyl, hybrid and door systems"
    },
    {
      rank: 3,
      brand: "Lux Windows & Glass",
      lines: "Vinyl, patio sliders, custom shapes",
      score: 8.9,
      verdict: "Calgary and the south",
      why: "A Calgary fabricator that covers southern Alberta well, including the hail belt where a window has to survive impact as well as cold. Patio sliders and larger openings are its strength, and a local shop measures and remakes quickly if a unit is wrong.",
      watch: "Hail resistance is a glass and frame package, not a brand promise. Ask for the impact rating in writing.",
      type: "Vinyl windows, sliding and hinged doors"
    },
    {
      rank: 4,
      brand: "JELD-WEN",
      lines: "Vinyl, fibreglass, steel and fibre doors",
      score: 8.7,
      verdict: "The widest catalogue",
      why: "One supplier for windows, entry doors and patio doors, which keeps a whole-house order on one delivery and one warranty process. The fibreglass frame window is a genuine step up in stability over vinyl in Alberta temperature swings.",
      watch: "The builder-grade lines sold through big-box stores are not the dealer lines. Compare the unit number, the glass package and the warranty, not the badge on the showroom wall.",
      type: "Vinyl, fibreglass, wood and steel systems"
    },
    {
      rank: 5,
      brand: "Pella",
      lines: "Aluminum-clad wood, vinyl, entry systems",
      score: 8.6,
      verdict: "Best clad wood",
      why: "The aluminum-clad wood window is the long-life option: a wood interior that can be finished to the house, and an aluminum exterior that does not care about -35 \xB0C or a chinook. On a heritage or high-value home it is often the only window that looks right.",
      watch: "It is the most expensive line in this book and it needs a real carpenter to install. Do not put it in with a retrofit crew that only fits vinyl.",
      type: "Aluminum-clad wood and premium systems"
    },
    {
      rank: 6,
      brand: "Marvin",
      lines: "Clad wood, bay and bow, custom",
      score: 8.5,
      verdict: "Custom and bay windows",
      why: "Where a bay, bow or arched opening is the point of the room, Marvin builds the shape and the proportion. The units are made to order, so the opening is measured, templated and confirmed before anything is cut.",
      watch: "Custom means custom lead time \u2014 often ten to fourteen weeks. Never promise a bay window on a four-week schedule.",
      type: "Made-to-order wood and clad units"
    },
    {
      rank: 7,
      brand: "Ply Gem",
      lines: "Builder vinyl, entry doors",
      score: 8.2,
      verdict: "The value vinyl",
      why: "A dependable builder-grade vinyl window for rentals, infill and price-sensitive replacements. It meets the code and the energy rating, and it keeps a whole-house order inside a tight budget.",
      watch: "Builder vinyl is thinner and less rigid. On a large opening or a windy exposure, step up to a reinforced frame rather than widening the same unit.",
      type: "Builder vinyl and entry doors"
    },
    {
      rank: 8,
      brand: "Gentek",
      lines: "Vinyl windows, siding and trim",
      score: 8,
      verdict: "One-stop exterior",
      why: "Gentek supplies windows, siding, soffit and trim, so an exterior job can be ordered from one catalogue and colour-matched across the wall, the window and the eavestrough. That consistency is worth real money on a full envelope.",
      watch: "Colour matching across product lines is close, not exact, and it changes with the finish. Approve samples in daylight before the order goes in.",
      type: "Vinyl windows and exterior products"
    },
    {
      rank: 9,
      brand: "Therma-Tru",
      lines: "Fibreglass and steel entry doors",
      score: 8.6,
      verdict: "Best entry door",
      why: "The fibreglass entry door is the answer to an Alberta door problem: it does not dent like steel, it does not swell like wood, and it holds a stain or paint finish through freeze-thaw. Prehung units come square, which is most of the installation.",
      watch: "The door is only as good as the threshold and the sill pan. Water at the threshold rots the subfloor, not the door.",
      type: "Entry, patio and storm doors"
    }
  ];
  var WINDOWS_TYPES = [
    { name: "Vinyl slider \xB7 double-pane", best: "Rentals, basements, budget replacements", range: "$450\u2013$750 / opening", note: "The cheapest path to a working window. Slider sashes leak more air than a casement, so seal and foam carefully." },
    { name: "Vinyl casement or awning \xB7 triple-pane", best: "Living areas, wind exposure, energy upgrades", range: "$850\u2013$1,600 / opening", note: "A crank window seals against a compression gasket, which is why it performs better than a slider in a Calgary wind." },
    { name: "Vinyl double-hung \xB7 triple-pane", best: "Older homes where the look must stay", range: "$900\u2013$1,600 / opening", note: "Tilt-in sashes for cleaning, and the closest modern match to the double-hung windows most Alberta houses were built with." },
    { name: "Hybrid wood-interior \xB7 triple-pane", best: "Character homes, stained interior trim", range: "$1,300\u2013$1,900 / opening", note: "A finished wood interior on a vinyl exterior. The interior finish is factory-applied, so it arrives ready rather than needing a painter." },
    { name: "Fibreglass or aluminum-clad wood", best: "Long-life, high-value and heritage homes", range: "$1,500\u2013$2,600 / opening", note: "The frame does not expand and contract like vinyl. It is the last window the house will need, and the price reflects that." },
    { name: "Bay or bow window", best: "Living and dining rooms, front elevations", range: "$2,000\u2013$5,000 / opening", note: "Three or more units, a roof, a seat and structural support. Measure the projection and confirm the header before ordering." },
    { name: "Steel or fibreglass entry door \xB7 prehung", best: "Front, side and garage entries", range: "$1,200\u2013$3,500 / door", note: "Fibreglass resists dents and swelling; steel is cheaper but dents. The threshold, sill pan and weatherstrip decide whether it leaks." },
    { name: "Patio sliding or hinged door", best: "Decks, walkouts, basement entries", range: "$2,000\u2013$4,500 / opening", note: "A slider is one large moving panel on a track; a hinged patio door seals better. Egress and safety glazing both apply." }
  ];
  var WINDOWS_GLASS = [
    { pack: "Double-pane, clear", er: "Lowest", note: "Code-minimum in most replacements. Fine on a mild exposure, weak on a north wall in Edmonton." },
    { pack: "Double-pane, Low-E, argon", er: "Mid", note: "The value package. Reflects heat back into the room and cuts summer gain without darkening the glass much." },
    { pack: "Triple-pane, Low-E, argon", er: "High", note: "The Alberta default for a heated house. Heavier, so the frame and hinges have to be rated for the weight." },
    { pack: "Triple-pane, Low-E, krypton", er: "Highest", note: "The thinnest high-performance package \u2014 used where the frame depth will not take argon triple glazing." },
    { pack: "Laminated impact glass", er: "High", note: "Hail-rated glass that holds together instead of shattering. Worth pricing in the Calgary hail belt." }
  ];
  var WINDOWS_MEASURE = [
    { step: "Count the openings first", detail: "Every window, patio door and entry door is one opening. Count them room by room; the count is what the crew is paid per unit and what the homeowner is quoted per unit." },
    { step: "Measure width and height three times", detail: "Top, middle and bottom for width; left, middle and right for height. Order to the smallest of each so the unit fits a racked opening rather than being forced." },
    { step: "Check the frame depth", detail: "Measure from the exterior face of the sheathing to the interior wall finish. A triple-pane unit needs more depth than the double-pane it replaces, and a shallow wall needs an extension jamb." },
    { step: "Decide retrofit or full-frame", detail: "Retrofit keeps the existing frame and trim and is faster and cheaper. Full-frame removes the frame, allows new flashing and insulation, and adds roughly 15\u201325% to the job." },
    { step: "Look at the exterior trim", detail: "Brickmould, stucco return, vinyl siding J-channel or a wood casing each need a different capping detail. Photograph every opening before it is ordered." },
    { step: "Check the egress opening", detail: "A bedroom needs a clear opening of at least 0.35 m\xB2 with no dimension under 380 mm, and the sill no higher than 1,000 mm above the floor. Measure the clear opening, not the frame." },
    { step: "Confirm the swing and the sill", detail: "A door needs the swing, the handing, the threshold height and the exterior landing. A door that opens over a step is a trip hazard and a code problem." },
    { step: "Record the exposure", detail: "Which way the opening faces, and whether it takes wind, hail or afternoon sun. It decides the glass package and whether impact glass is worth pricing." }
  ];
  var WINDOWS_MATERIALS_GUIDE = [
    { part: "Window or door unit", job: "The rated product: frame, sashes, glass, hardware and screen", note: "Check the NAFS label and the ENERGY STAR rating on the unit itself, not just the quote." },
    { part: "Exterior capping (aluminum coil)", job: "Closes the exterior trim so water runs off and the frame is not exposed", note: "Lap the head cap over the jamb caps, never the other way round." },
    { part: "Sill pan and flashing tape", job: "Turns water out at the sill and seals the head and jambs to the weather barrier", note: "The sill pan is the single most skipped part of a window install, and the cause of most leaks." },
    { part: "Low-expansion foam", job: "Insulates and air-seals the gap between the frame and the rough opening", note: "Window foam only. Expanding door foam can bow a vinyl frame and jam the sash." },
    { part: "Interior casing and jamb extension", job: "Finishes the interior reveal and covers the gap to the drywall", note: "Measure the reveal after the unit is set, not before \u2014 the wall is never as square as the drawing." },
    { part: "Exterior sealant", job: "Seals the capping joints and the frame-to-wall junction", note: "A continuous bead, tooled, over a clean and dry surface. Sealant over dust fails in one winter." },
    { part: "Shims, screws and anchors", job: "Levels and fixes the unit in the opening", note: "Shim at the jambs and the sill, not under the middle of the sill where it bows the frame." },
    { part: "Screens and hardware", job: "Insect screens, locks, cranks and limiting devices", note: "Check every sash operates and every lock engages before the crew leaves." },
    { part: "Header or lintel reinforcement", job: "Carries the load where an opening is widened or a bay is added", note: "Engineered, not guessed. A widened opening needs a permit and a design." },
    { part: "Old unit removal and disposal", job: "Takes the old window or door out and off site", note: "Glass and frames are separate waste streams; the bin has to be arranged before the day." }
  ];
  var WINDOWS_STEPS = [
    { n: 1, t: "Measure every opening on site", d: "Width, height and depth, three times each, with photographs of the interior and exterior trim. This is the order, so it is done by the person who will install it." },
    { n: 2, t: "Confirm the product and the glass package", d: "Frame material, glazing, screens, hardware, colour, and the NAFS and energy ratings. The proposal names the unit, not just the brand." },
    { n: 3, t: "Order and verify on delivery", d: "Check every unit against the order sheet before it comes off the truck: size, handing, glass, colour, screens and labels. A wrong unit found on the wall is a remake." },
    { n: 4, t: "Protect the room and remove the old unit", d: "Drop sheets, floor protection and a contained work area. Cut the old sealant, take the sashes out, and lift the frame without damaging the surrounding wall." },
    { n: 5, t: "Inspect the rough opening", d: "Look for rot, water staining, failed flashing and gaps in the sheathing. Repair before the new unit goes in \u2014 covering a wet opening is how a wall fails later." },
    { n: 6, t: "Set, shim and level the unit", d: "Dry-fit, shim at the jambs and sill, check the diagonal for square, and fix through the frame or the flanges as the manufacturer requires." },
    { n: 7, t: "Flash and seal the envelope", d: "Sill pan first, then jamb and head flashing lapped over the weather barrier, then foam and a continuous exterior sealant bead. This is the waterproofing, not the trim." },
    { n: 8, t: "Cap exterior and case interior", d: "Aluminum capping on the outside, jamb extension and casing on the inside, with the reveal consistent from opening to opening." },
    { n: 9, t: "Adjust, test and clean", d: "Operate every sash and door, engage every lock, fit the screens and limiting devices, clean the glass, and remove the protective film." },
    { n: 10, t: "Hand over the paperwork", d: "Warranty documents, the product labels, care instructions and the permit inspection where one was required. The job record keeps the unit numbers and the date." }
  ];
  var WINDOWS_RULES = [
    { title: "Egress from every sleeping room", body: "The National Building Code \u2013 2023 Alberta Edition requires a clear opening of at least 0.35 m\xB2, no dimension under 380 mm, and a sill no more than 1,000 mm above the floor. Replacing a bedroom window with a smaller unit can make the room non-compliant." },
    { title: "Safety glazing where people can hit it", body: "Glass within 500 mm of a door, and glass in a low wall or beside a stair, has to be safety glazed \u2014 tempered or laminated. A full-height sidelight beside an entry door is the classic case." },
    { title: "A rated product, not just a window", body: "Every unit carries a NAFS performance label (AAMA/WDMA/CSA 101/I.S.2/A440) stating its design pressure and class. A unit without a label is not a rated product, whatever the showroom says." },
    { title: "The air barrier has to stay continuous", body: "Foam, tape and sealant are the air barrier at the frame. A window installed with gaps and a bead of caulk over the trim leaks air and water, and shows up as condensation and ice on the interior frame." },
    { title: "Permits where the opening changes", body: "A straight replacement into the same opening usually needs no permit. Widening an opening, adding a bay, cutting a new window or changing egress does, and the work has to be inspected under the Alberta Safety Codes Act." },
    { title: "Fall protection on the second storey", body: "Alberta occupational health and safety rules require fall protection above three metres and a safe work platform. Window installs are a common fall-injury job, and the plan belongs in the job file." }
  ];
  var WINDOWS_COSTS = [
    { item: "Vinyl window, double-pane, retrofit", low: 450, high: 1200, unit: "per opening" },
    { item: "Vinyl casement, triple-pane", low: 850, high: 1600, unit: "per opening" },
    { item: "Hybrid or fibreglass window", low: 1300, high: 1900, unit: "per opening" },
    { item: "Aluminum-clad wood window", low: 1500, high: 2600, unit: "per opening" },
    { item: "Bay or bow window", low: 2e3, high: 5e3, unit: "per opening" },
    { item: "Steel entry door, prehung", low: 1200, high: 2600, unit: "per door" },
    { item: "Fibreglass entry door, prehung", low: 1800, high: 3500, unit: "per door" },
    { item: "Patio sliding door", low: 2e3, high: 4500, unit: "per opening" },
    { item: "Full-frame instead of retrofit", low: 15, high: 25, unit: "% added" },
    { item: "Whole house, 10\u201316 openings", low: 6500, high: 2e4, unit: "per house" }
  ];
  var WINDOWS_FACTS = [
    { k: "Typical opening", v: "About 18 sq ft of frame and glass" },
    { k: "Typical house", v: "12\u201316 window openings, plus doors" },
    { k: "Materials share", v: "About 51% of the installed price" },
    { k: "Installation share", v: "About 26% of the installed price" },
    { k: "Trim and finishing", v: "About 11% of the installed price" },
    { k: "Triple vs double pane", v: "Adds 15\u201325% to the window cost" },
    { k: "Typical lead time", v: "4\u20138 weeks; custom bays 10\u201314" },
    { k: "Warranty on a good unit", v: "20\u201325 years, non-prorated" }
  ];
  var WINDOWS_QUALITY = [
    { factor: "Air and water sealing at the frame", weight: "Highest", detail: "Foam, sill pan, flashing and a continuous sealant bead. It decides whether the window performs, far more than the glass package does." },
    { factor: "Square, level and plumb", weight: "Highest", detail: "A racked window binds, leaks air and cracks glass. The diagonal check takes ten seconds and prevents a call-back." },
    { factor: "The rated product matches the order", weight: "High", detail: "Unit number, glass, handing, screens and labels checked on delivery. Substituting a builder unit for the specified one is a common shortcut." },
    { factor: "Interior finish", weight: "Medium", detail: "Consistent reveals, casing that meets the drywall cleanly, and no foam or tape visible at the reveal." },
    { factor: "Exterior capping and trim", weight: "Medium", detail: "Lapped the right way, sealed, and colour-matched. Bad capping is visible from the street and traps water." },
    { factor: "Site protection and cleanup", weight: "Medium", detail: "Floors covered, dust contained, old units removed and the room left clean. It is what the homeowner remembers." }
  ];
  var ALBERTA_WINDOW_COMPANIES = [
    { name: "All Weather Windows", city: "Edmonton", covers: "Province-wide dealer network", note: "Vinyl and triple-pane, built in Alberta" },
    { name: "Durabuilt Windows & Doors", city: "Edmonton", covers: "Northern and central Alberta", note: "Hybrid wood-interior windows and doors" },
    { name: "Lux Windows & Glass", city: "Calgary", covers: "Southern Alberta", note: "Vinyl, patio sliders and custom shapes" },
    { name: "Pella Alberta", city: "Calgary / Edmonton", covers: "Province-wide", note: "Aluminum-clad wood and entry systems" },
    { name: "JELD-WEN dealers", city: "Province-wide", covers: "Every Alberta market", note: "Windows, fibreglass and steel doors" },
    { name: "Ply Gem dealers", city: "Province-wide", covers: "Every Alberta market", note: "Builder vinyl and entry doors" },
    { name: "Gentek dealers", city: "Province-wide", covers: "Every Alberta market", note: "Windows, siding and exterior trim" },
    { name: "Therma-Tru dealers", city: "Province-wide", covers: "Every Alberta market", note: "Fibreglass and steel entry doors" }
  ];
  var WINDOWS_FAQ = [
    { q: "Do I need a permit to replace a window?", a: "A straight replacement into the same opening usually needs no building permit in Alberta. Widening an opening, cutting a new one, adding a bay, or changing an egress window does, and that work is inspected. Confirm with the local authority before the order is placed." },
    { q: "What is the difference between retrofit and full-frame?", a: "Retrofit sets a new unit inside the existing frame and keeps the interior trim, which is faster and cheaper. Full-frame removes the frame and trim, allows new flashing and insulation around the whole opening, and adds roughly 15\u201325% to the cost. On an older wall with failing flashing, full-frame is the better job." },
    { q: "Is triple-pane worth it in Alberta?", a: "On a heated house in Edmonton or Calgary, triple-pane is the sensible default: it adds 15\u201325% to the window cost and cuts heat loss and interior condensation noticeably at -30 \xB0C. On a mild exposure or a rental, a good double-pane Low-E argon unit is still a real improvement over a 1990s window." },
    { q: "Why do window quotes vary so much?", a: "Because they are often not the same product. Check the unit number, the frame material, the glass package, the installation method (retrofit or full-frame), whether capping and casing are included, and the warranty. A quote $2,000 lower is usually a lower grade window or a retrofit where the other quote was full-frame." },
    { q: "How long does a whole house take?", a: "A 12\u201316 opening house is normally two to four days of installation once the units are on site, plus the lead time to build them \u2014 usually four to eight weeks, longer for custom shapes. Interior casing and paint touch-up follow the same week." },
    { q: "Can windows be installed in winter?", a: "Yes, with care. The opening is the problem, not the window: crews work one or two openings at a time, keep the house closed, and avoid sealants below their rated temperature. Very cold snaps are usually scheduled around rather than worked through." },
    { q: "Why is there condensation on the inside of new windows?", a: "A new, tight window shows condensation that an old leaky one hid, because the humidity inside the house is now meeting cold glass. It is usually an indoor humidity and ventilation issue, not a failed window. A hygrometer and a bath fan solve more of these than a replacement does." },
    { q: "What warranty should I expect?", a: "A quality vinyl or hybrid unit carries 20\u201325 years on the frame and glass, non-prorated and transferable, plus a workmanship warranty from the installer \u2014 typically 2\u20135 years on the installation and sealing. Get both in writing; the manufacturer warranty does not cover a bad install." }
  ];

