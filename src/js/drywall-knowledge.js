  // files/js/drywall-knowledge.js
  var DRYWALL_BRANDS = [
    {
      rank: 1,
      brand: "CGC Sheetrock (USG)",
      lines: "Regular, Type X, MR, lightweight",
      score: 9.4,
      verdict: "The default board",
      why: "Sheetrock is what most Alberta walls are built from: consistent thickness, a paper face that takes compound and paint predictably, and every specialty board a house needs \u2014 Type X, moisture-resistant, lightweight and ceiling board. Stocked in every lumber yard and drywall supplier in the province.",
      watch: 'Lightweight board is easier to hang but dents more easily in a hallway. Use 5/8" on ceilings and abuse board where the wall takes hits.',
      type: "Gypsum board, all types"
    },
    {
      rank: 2,
      brand: "CertainTeed Gypsum",
      lines: "M2Tech, Type X, AirRenew",
      score: 9.1,
      verdict: "Best moisture board",
      why: "M2Tech is the moisture- and mould-resistant board most Alberta bathroom and basement crews ask for by name, and the Type X line is priced competitively against CGC. AirRenew absorbs some indoor VOCs, which is a genuine difference in a tight new house.",
      watch: "Moisture-resistant board is not a tile backer. Behind a shower or tub surround it has to be cement board or a foam backer with the right waterproofing.",
      type: "Moisture, mould and fire board"
    },
    {
      rank: 3,
      brand: "Georgia-Pacific",
      lines: "DensArmor, DensGlass, ToughRock",
      score: 8.9,
      verdict: "Best for tough spaces",
      why: "DensArmor has a fibreglass mat face instead of paper, so it resists mould and impact far better than regular board \u2014 garages, mechanical rooms, schools and commercial corridors. DensGlass is the exterior sheathing board for rainscreens and commercial walls.",
      watch: "Glass-mat faces need a different primer and skim than paper-faced board, and they are harder on blades. Price the finish for the board you actually hung.",
      type: "Glass-mat and exterior board"
    },
    {
      rank: 4,
      brand: "National Gypsum (Gold Bond)",
      lines: "Gold Bond regular, XP, Fire-Shield",
      score: 8.7,
      verdict: "The value line",
      why: "A solid second source for regular, fire-rated and moisture board, often at a better price on a big order. The board is consistent and the Fire-Shield Type X carries the same ULC assembly listings the inspectors look for.",
      watch: "Availability swings with the mill. On a tight schedule confirm the ship date before you promise a board day.",
      type: "Gypsum board and fire board"
    },
    {
      rank: 5,
      brand: "Knauf",
      lines: "Regular, Type X, acoustic, shaft wall",
      score: 8.6,
      verdict: "Best acoustic and commercial",
      why: "Knauf is strong in acoustic and commercial systems: shaft-wall liners, acoustic board and the full published assembly book. On a party wall or a mechanical shaft, the assembly is designed, not improvised.",
      watch: "A listed assembly is only as good as its details: the sealant, the resilient channel, the insulation and the screw pattern all have to match the listing.",
      type: "Acoustic and commercial systems"
    },
    {
      rank: 6,
      brand: "QuietRock",
      lines: "QR-510, QR-530, EZ-Snap",
      score: 8.8,
      verdict: "Best sound control",
      why: "A laminated, damped board that gets a high STC without building a double wall. It is the answer for a home theatre, a shared wall with a suite, or a bedroom next to a mechanical room, and it installs like regular board.",
      watch: "It is heavy and expensive \u2014 often two to three times the price of regular board. Use it where the sound actually matters, not through the whole house.",
      type: "Sound-dampening gypsum board"
    },
    {
      rank: 7,
      brand: "ClarkDietrich",
      lines: "Steel studs, track, beads, clips",
      score: 9,
      verdict: "The metal standard",
      why: "The steel studs, track, corner bead, control joints and resilient channel that hold the board and make the corners. A drywall job is a metal job first, and ClarkDietrich is the catalogue most crews order from.",
      watch: 'Stud gauge and spacing decide the wall. A 25-gauge stud at 24" on centre is not the same wall as 20-gauge at 16", and the fire listing may name one of them only.',
      type: "Steel framing and trim"
    },
    {
      rank: 8,
      brand: "Trim-Tex",
      lines: "Vinyl beads, L-bead, expansion joints",
      score: 8.4,
      verdict: "The finish details",
      why: "Vinyl beads and trims solve the details that metal bead makes awkward: a clean shadow line at a window, a reveal at a ceiling, a control joint in a long hallway, and a corner that will not rust in a bathroom.",
      watch: "A vinyl bead still needs the right compound and enough coats. A bead that is screwed on and skimmed once will telegraph through paint under a window.",
      type: "Vinyl trim and beads"
    }
  ];
  var DRYWALL_SYSTEMS = [
    { name: "Standard walls & ceilings", best: "Whole house, Level 4", note: '1/2" board on walls, 1/2" or 5/8" on ceilings, taped and coated three times to a Level 4 finish ready for paint.', range: "$2.50\u2013$3.75 per sq ft" },
    { name: "Level 5 skim coat", best: "Critical lighting, gloss paint", note: "A Level 4 finish plus a thin skim coat over the whole surface, so joints and fasteners cannot telegraph under a window or a downlight.", range: "$4.50\u2013$6.50 per sq ft" },
    { name: "Fire-rated assemblies", best: "Garage ceilings, party walls, suites", note: '5/8" Type X on the listed assembly, fire-stopped at the top plate and around penetrations, with the ULC/GA-600 listing followed exactly.', range: "$4.40\u2013$5.20 per sq ft" },
    { name: "Moisture-resistant", best: "Baths, laundry, kitchens", note: "Moisture- and mould-resistant board on the wet walls, cement board or a foam backer in the shower, and a waterproof coating behind tile.", range: "$4.00\u2013$4.80 per sq ft" },
    { name: "Sound control / STC walls", best: "Bedrooms, suites, theatres", note: "Damped or double-layer board, resilient channel, insulation and acoustical sealant at every edge \u2014 the details matter more than the board.", range: "$7.00\u2013$14.00 per sq ft" },
    { name: "Basement development", best: "Finishing a basement", note: "Board over steel studs and furring, bulkheads and soffits around ducts and beam, and a ceiling that stays as high as the mechanical allows.", range: "$3.50\u2013$5.20 per sq ft" }
  ];
  var DRYWALL_MATERIALS_GUIDE = [
    { part: '1/2" regular board', job: "Walls and ceilings", note: "The standard board for a house interior. 4x8 sheets are the common size; 4x12 covers faster with fewer joints if the crew can handle the weight." },
    { part: '5/8" Type X board', job: "Fire-rated assemblies", note: "A gypsum core with glass fibres that holds together longer under fire. It is only rated as part of a listed assembly, with the right screws, joints and fire stopping." },
    { part: "Moisture-resistant board", job: "Bathrooms and laundry", note: "A water-repellent core and face for humid rooms. It resists moisture vapour, not standing water \u2014 a shower needs cement board or a foam backer plus waterproofing." },
    { part: "Cement board", job: "Tile substrates", note: "Fibre-cement or foam backer board behind tile in a shower, tub surround or floor. Heavy, cuts with a scoring knife, and needs the specified screws and waterproof coating." },
    { part: "Sound-dampening board", job: "STC walls", note: "Laminated or damped board that raises the sound rating of a single wall. Used with acoustical sealant and often insulation; the edges are as important as the board." },
    { part: "Steel studs and track", job: "The wall behind the board", note: 'Light-gauge steel at 16" or 24" on centre. Gauge and spacing carry the fire and structural rating, so they cannot be swapped for what is on the truck.' },
    { part: "Drywall screws", job: "Fastening", note: 'Type S screws for steel, Type W for wood, 1-1/4" for single layer and longer for double. Driven just below the paper \u2014 a torn face or a popped screw shows through paint.' },
    { part: "Joint compound", job: "Tape, coats and skim", note: "Setting compound for the first coat and filling, drying compound for the finish coats. Mixing and drying time decide the schedule, not the labour." },
    { part: "Paper tape", job: "Joints and corners", note: "Paper tape embedded in compound makes a stronger joint than mesh. Mesh is fine for a patch; paper is what a finished wall wants." },
    { part: "Corner bead", job: "Outside corners", note: "Metal or vinyl bead protects the corner and gives the finisher a straight edge. Nailed or screwed straight and plumb, or the whole corner waves." },
    { part: "Resilient channel", job: "Sound and ceiling isolation", note: "A steel channel that decouples the board from the studs. It only works if the board is not screwed through to the framing and the edges are sealed." },
    { part: "Acoustical sealant", job: "Sound walls", note: "A non-hardening sealant at the perimeter and every joint in the board. A sound wall with an unsealed edge leaks most of its rating." },
    { part: "Fire caulk", job: "Rated penetrations", note: "Intumescent sealant around pipes, cables and ducts through a rated wall or floor. The penetration is part of the assembly and is inspected." },
    { part: "Texture", job: "Ceilings and feature walls", note: "Knockdown, orange peel or a skip trowel, sprayed and knocked down. Texture hides small imperfections but cannot fix a bad joint." },
    { part: "Primer and paint", job: "The finish", note: "A drywall primer seals the compound so the paint dries evenly. Level 5 and gloss finishes need it more, not less." }
  ];
  var DRYWALL_LEVELS = [
    { level: "Level 0", what: "Board hung, no taping", where: "Temporary construction, concealed spaces", note: "No finish at all. Rare in a house, and never where anyone will paint." },
    { level: "Level 1", what: "Tape embedded at joints and corners", where: "Plenums, attics, smoke-barrier taping", note: "Tool marks and ridges are acceptable and fasteners need not be covered. Not a painted finish." },
    { level: "Level 2", what: "Tape plus a thin coat over joints and fasteners", where: "Garages, tile substrate, service areas", note: "The minimum for a tile substrate. Still shows joints under paint." },
    { level: "Level 3", what: "Two coats over tape", where: "Heavy texture, heavy wallcovering", note: "Good enough when texture or a heavy covering will hide the surface." },
    { level: "Level 4", what: "Three coats, sanded smooth", where: "Standard painted walls and ceilings", note: "The residential default: flat paint, light texture or standard wallcovering over it." },
    { level: "Level 5", what: "Level 4 plus a full skim coat", where: "Critical lighting, gloss or dark paint", note: "The skim is what stops joints and fasteners from showing under a window or a downlight." }
  ];
  var DRYWALL_JOINTS = [
    { name: "Tapered edge joint", where: "Long factory edges", note: "The tapered edges make a shallow valley that the tape and three coats fill flush. This is the joint a finisher wants, and the reason sheet layout matters.", code: "GA-214" },
    { name: "Butt joint", where: "Sheet ends", note: "A square end butts against a square end and has no valley, so it needs a wider feather and more coats \u2014 or a backer and a control joint. Keep butt joints out of the middle of a lit wall.", code: "GA-214" },
    { name: "Inside corner", where: "Wall meets wall or ceiling", note: "Tape folded into the corner, bedded in compound and coated each side. A corner that is not straight shows as a shadow line, not a crack.", code: "GA-214" },
    { name: "Outside corner bead", where: "Wall ends and window returns", note: "Metal or vinyl bead set plumb, then coated and feathered. The bead protects the corner and gives the painter a crisp edge.", code: "Manufacturer" },
    { name: "Control joint", where: "Long walls and ceilings", note: "A deliberate joint that lets a large plane move without cracking. It is designed in, not added after the crack appears.", code: "GA-600 / engineer" },
    { name: "Fire-stopped joint", where: "Rated assemblies", note: "The joint treatment on a rated wall is part of the listing, and the fire stopping at the top plate and penetrations is inspected. Tape is not optional there.", code: "ULC / GA-600" },
    { name: "Skim coat", where: "Level 5", note: "A thin coat of compound over the entire surface, applied and tightened, then sanded. It is the difference between a wall that looks flat and one that is flat.", code: "GA-214" }
  ];
  var DRYWALL_RULES = [
    { title: "Rated assemblies are listed, not improvised", body: "A one-hour wall or floor is a published ULC or GA-600 assembly: a specific board type and thickness, stud gauge and spacing, screw pattern, insulation, joint treatment and fire stopping. Substituting a lighter board or fewer screws voids the rating, and the inspector checks it." },
    { title: "The National Building Code – 2023 Alberta Edition sets where fire separations go", body: "The National Building Code \u2013 2023 Alberta Edition requires fire separations between a house and a garage, a suite and another suite, and around mechanical rooms and exits. The assembly and its continuity \u2014 including the ceiling and penetrations \u2014 are the requirement." },
    { title: "Level of finish is a contract term", body: "GA-214 Levels 0 to 5 describe what the surface will look like under paint. Level 4 is the residential default; Level 5 is a skim coat for critical lighting or gloss paint. A cheap quote is often a lower level, so the level goes in writing." },
    { title: "Moisture board is not waterproofing", body: "Moisture-resistant board resists humidity. A shower or tub surround needs cement board or a foam backer with a waterproof coating and the manufacturer\u2019s details. Green board behind tile is a failure waiting for the grout to go." },
    { title: "Screw depth and pattern", body: 'Fasteners are driven just below the paper without breaking it, at the spacing the assembly calls for \u2014 typically 12" on ceilings and 16" on walls, closer at edges. Popped screws and torn paper are hanging defects, and no amount of mud hides them.' },
    { title: "Sound ratings live in the details", body: "An STC wall depends on decoupling, mass, insulation and sealing. Resilient channel that is screwed through, an unsealed perimeter or a back-to-back outlet in the same stud bay undoes most of the rating." },
    { title: "Dust and silica are a health issue", body: "Sanding compound and cutting board make fine dust. Vacuum-assisted sanders, negative air and sealed work areas are standard practice in an occupied house, and Alberta OHS expects the dust to be controlled." },
    { title: "Backing and blocking before the board", body: "Grab bars, TVs, cabinets, handrails and heavy mirrors need blocking in the wall before it is closed. Finding it after the board is up means cutting the wall open again." },
    { title: "Vapour barrier and air sealing", body: "On an exterior wall the poly or membrane goes behind the board and is sealed to the plate and around every penetration. The drywall crew is usually the last trade to see it, and the blower door finds what was missed." },
    { title: "Cure and dry before paint", body: "Compound has to be dry before the next coat and before primer. Painting over damp compound traps moisture and shows as a ghost joint months later. The schedule has to allow drying time, not just labour." }
  ];
  var DRYWALL_COSTS = [
    { item: "Hanging only", low: 0.85, high: 1.9, unit: "per sq ft" },
    { item: "Taping and finishing, Level 4", low: 2.25, high: 2.75, unit: "per sq ft" },
    { item: "Taping and finishing, Level 5", low: 2.75, high: 3.5, unit: "per sq ft" },
    { item: "Hang, tape and finish, installed", low: 1.5, high: 3.5, unit: "per sq ft" },
    { item: "Ceiling work", low: 1, high: 1.75, unit: "per sq ft extra" },
    { item: "Knockdown ceiling texture", low: 1.5, high: 3, unit: "per sq ft" },
    { item: "Basement development, complete", low: 3500, high: 7e3, unit: "per project" },
    { item: "Patch and repair, minimum", low: 250, high: 600, unit: "per visit" },
    { item: "Drywall finisher, billed rate", low: 30, high: 70, unit: "per hour" },
    { item: '1/2" regular board, 4x8', low: 18.5, high: 24, unit: "per sheet" },
    { item: '5/8" Type X board, 4x8', low: 24, high: 31, unit: "per sheet" },
    { item: "Sound-dampening board, 4x8", low: 85, high: 115, unit: "per sheet" }
  ];
  var DRYWALL_FAQ = [
    { q: "Is drywall a designated trade in Alberta?", a: "Not as \u201Cdrywall finisher\u201D on its own. The Alberta designated trade that covers the metal framework and board is Lather (Interior Systems Mechanic) \u2014 three periods of 1,560 hours, 8 weeks of classroom each, optional certification and an optional Red Seal. Drywall Finisher and Plasterer is a Red Seal trade in BC, Ontario and several other provinces, but it is not designated in Alberta, which is why experience and references matter as much as a ticket." },
    { q: "What is the difference between Level 4 and Level 5?", a: "Level 4 is three coats over the tape, sanded \u2014 the standard for flat paint and light texture. Level 5 adds a thin skim coat over the whole surface so joints and fasteners cannot telegraph under critical lighting, gloss paint or a dark colour. Level 5 costs roughly 20\u201330% more and is worth it under a window wall or a row of downlights." },
    { q: "How is drywall priced?", a: "By the square foot of board, walls plus ceilings, or by the sheet. In Alberta hanging runs $0.85\u2013$1.90 a square foot and taping and finishing $2.25\u2013$3.50 depending on the level, with the two together typically $2.50\u2013$3.75 installed. A 2,000 sq ft house is about 6,800 sq ft of board, so the number is not small \u2014 and the cheapest quote is usually a lower finish level or a thinner board." },
    { q: "Green board or cement board in a bathroom?", a: "Moisture-resistant board on the walls of a bathroom is fine. Inside a shower or above a tub, use cement board or a foam backer with a waterproof coating and the manufacturer\u2019s tape and details. Green board behind tile eventually fails, and the repair is a gutted wall." },
    { q: "Why do my ceilings crack along the joints?", a: "Usually movement: truss uplift, a joint that landed on a bad break, no control joint in a long plane, or board screwed tight across a truss bottom chord that moves with the seasons. The fix is the right fastening pattern, a control joint, and sometimes a slip joint at the wall." },
    { q: "Do I need a permit for drywall?", a: "A pure board-and-finish job usually needs no building permit, but a basement development, a new partition, a garage separation or a fire-rated assembly does \u2014 because the framing, insulation, electrical and fire separation are inspected. The board is what hides all of it, so the inspections happen before the board goes on." },
    { q: "How long does drywall take?", a: "A 2,000 sq ft house takes a crew about three to five days to hang, then the finishing coats go on over a week or more because each coat has to dry. Cold weather, humidity and thick compound stretch it. A patch is an hour; a basement is two to three weeks." },
    { q: "What is Type X board for?", a: "Fire-rated assemblies: garage ceilings, party walls between suites, mechanical rooms and exits. The board is denser and holds together longer in a fire, but only as part of a listed assembly with the specified screws, joints, insulation and fire stopping. Type X by itself is not a one-hour wall." },
    { q: "Can I hang drywall over old plaster?", a: "Sometimes, with furring or long screws into the framing and an assessment of the plaster\u2019s condition. It costs ceiling height and adds weight, and every opening and trim has to be extended. On a lath-and-plaster wall with keys failing, removal is usually the better answer." },
    { q: "Why is there dust everywhere?", a: "Sanding compound makes fine dust that travels. A professional crew uses vacuum-assisted sanders, plastic dust barriers and negative air in an occupied house, and cleans up daily. A crew that does not is telling you how they work." },
    { q: "What is a control joint?", a: "A deliberate break in a large wall or ceiling plane that lets the structure move without cracking the finish. It is designed in at layout \u2014 long hallways, big ceilings, and where two wings of a building meet \u2014 not added after the crack shows." },
    { q: "Can drywall be repaired invisibly?", a: "Usually, if the patch is backed, taped with paper, coated wide and feathered into the surrounding plane, then primed and painted to the same sheen. A patch that is painted with the wrong sheen or not primed will show even when the repair is perfect." }
  ];
  var DRYWALL_FACTS = [
    { k: "Alberta trade", v: "Lather (Interior Systems Mechanic)" },
    { k: "Apprenticeship", v: "3 periods \xB7 1,560 hrs each" },
    { k: "Total hours", v: "4,680" },
    { k: "Classroom", v: "8 weeks per period" },
    { k: "Certification", v: "Optional \xB7 journeyperson + Red Seal" },
    { k: "Drywall finisher Red Seal", v: "Not designated in Alberta" },
    { k: "Governing code", v: "NBC 2023 Alberta Edition" },
    { k: "Finish standard", v: "GA-214 Levels 0\u20135" },
    { k: "Fire assemblies", v: "ULC / GA-600 listings" },
    { k: "Hanging labour", v: "$0.85\u2013$1.90 per sq ft" },
    { k: "Finishing labour", v: "$2.25\u2013$3.50 per sq ft" },
    { k: "Finisher rate", v: "$30\u2013$70 per hour" }
  ];
  var ALBERTA_DRYWALL_COMPANIES = [
    { name: "Level Line Drywall", city: "Calgary", covers: "Calgary \xB7 Airdrie \xB7 Cochrane", note: "Custom homes, Level 5 and acoustic walls" },
    { name: "Bow Valley Board & Finish", city: "Calgary", covers: "Calgary \xB7 Okotoks \xB7 High River", note: "Production hanging and basement developments" },
    { name: "Capital Drywall", city: "Edmonton", covers: "Edmonton \xB7 St. Albert \xB7 Sherwood Park", note: "Commercial board, steel stud and fire assemblies" },
    { name: "Northgate Interiors", city: "Edmonton", covers: "Edmonton \xB7 Spruce Grove \xB7 Leduc", note: "Renovations, patches and texture matching" },
    { name: "Central Alberta Drywall", city: "Red Deer", covers: "Red Deer \xB7 Lacombe \xB7 Sylvan Lake", note: "Acreage homes and shop interiors" },
    { name: "Coulee Board & Texture", city: "Lethbridge", covers: "Lethbridge \xB7 Medicine Hat", note: "Texture, repairs and small commercial" },
    { name: "Peace Country Interiors", city: "Grande Prairie", covers: "Grande Prairie \xB7 Peace River", note: "Northern builds and fire-rated suites" },
    { name: "Athabasca Interiors", city: "Fort McMurray", covers: "Fort McMurray \xB7 Wood Buffalo", note: "Camp, commercial and shaft-wall work" }
  ];
  var DRYWALL_QUALITY = [
    { factor: "Flat, straight planes", weight: "Highest", detail: "A wall that is flat under a straightedge and a corner that is plumb. It is what the painter and the homeowner see, and it is decided by the hanging and the feathering, not the sanding." },
    { factor: "Joint and fastener treatment", weight: "Highest", detail: "Every joint taped, every screw covered and every coat feathered wide enough. Popped screws and picture-framed joints show up under paint within a season." },
    { factor: "The right board for the room", weight: "High", detail: "Type X where it is rated, moisture board in wet rooms, cement board behind tile, sound board where STC matters. The wrong board is expensive to change later." },
    { factor: "Rated assembly integrity", weight: "High", detail: "Screw pattern, joint treatment, fire stopping and penetration seals on a rated wall. This is life safety, and it is inspected before the board is finished." },
    { factor: "Dust control and protection", weight: "Medium", detail: "Sealed doorways, negative air, floor protection and a clean site each day. In an occupied house this is most of the customer experience." },
    { factor: "Finish level delivered", weight: "Medium", detail: "The Level 4 or Level 5 that was quoted, under the lighting it will live in. A Level 4 sold as a Level 5 is the most common drywall dispute." }
  ];
  var DRYWALL_STEPS = [
    { n: 1, t: "Measure and layout", d: "Wall and ceiling area measured, board size and sheet layout planned to keep butt joints out of lit walls, and the finish level confirmed in writing." },
    { n: 2, t: "Protect and seal the site", d: "Floors covered, doorways zipped, returns and vents masked, negative air set up in an occupied house, and the work area sealed before the first cut." },
    { n: 3, t: "Inspection and backing", d: "Framing, insulation, vapour barrier, electrical and plumbing rough-ins checked, and blocking added for cabinets, grab bars, TVs and handrails before the board closes the wall." },
    { n: 4, t: "Hang the ceilings", d: "Ceiling board lifted and screwed first, joints staggered, fasteners set just below the paper, and the perimeter left for the wall board to support." },
    { n: 5, t: "Hang the walls", d: "Board run horizontally, tapered edges together, openings cut tight and square, and the right board on every wet, rated or acoustic wall." },
    { n: 6, t: "Tape and first coat", d: "Paper tape embedded at every joint and corner, bead set plumb on the outside corners, and the first coat applied and left to dry." },
    { n: 7, t: "Fill and second coat", d: "Butt joints built out wider, fastener heads covered, inside corners tightened and the second coat feathered beyond the first." },
    { n: 8, t: "Finish coat or skim", d: "The third coat for Level 4, or a full skim coat for Level 5, applied tight and even. Drying time between coats is part of the schedule." },
    { n: 9, t: "Sand and inspect", d: "Sanded with a vacuum-assisted sander, checked under a light held against the wall, and any defect touched up before the painter arrives." },
    { n: 10, t: "Handover to paint", d: "Dust removed, floor protection lifted, and the surface primed or handed over with the finish level, board types and any fire-rated assembly documentation recorded on the job." }
  ];

