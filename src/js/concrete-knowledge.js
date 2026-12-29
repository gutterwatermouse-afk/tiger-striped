  // files/js/concrete-knowledge.js
  var CONCRETE_BRANDS = [
    { rank: 1, brand: "BURNCO", lines: "Ready-mix, aggregate, pumping", score: 9.2, verdict: "The Alberta supplier", why: "Plants across southern and central Alberta, air-entrained mixes designed for this climate, and the pump and short-load service a residential pour needs. Most Calgary and Edmonton flatwork comes out of a BURNCO truck.", watch: "Order by strength, air content and slump, not by \u201Cstandard mix\u201D. A 32 MPa air-entrained mix is not the same as a 25 MPa sidewalk mix.", type: "Ready-mix and aggregates" },
    { rank: 2, brand: "Lafarge Canada", lines: "Ready-mix, cement, aggregates", score: 9, verdict: "Province-wide supply", why: "A national supplier with Alberta plants and a full range of air-entrained residential mixes. Consistent slump and delivery windows make it the dependable second source on a schedule.", watch: "Delivery timing is everything on flatwork. Confirm the plant\u2019s window before the crew strips forms.", type: "Ready-mix and cement" },
    { rank: 3, brand: "Inland Concrete", lines: "Ready-mix, coloured and specialty", score: 8.9, verdict: "Best for decorative", why: "Coloured, stamped and exposed-aggregate mixes are its strength: the mix, the colour and the finish have to be designed together, and a supplier who does decorative work understands the timing.", watch: "Stamped concrete needs a retarder and a finisher who has done it. A first-time crew and a hot day produce a permanent mistake.", type: "Decorative and standard mixes" },
    { rank: 4, brand: "Heidelberg Materials", lines: "Ready-mix, cement, aggregates", score: 8.8, verdict: "Large-project supply", why: "A national network with Alberta plants and consistent quality control, strong on larger pours where several trucks have to arrive in sequence.", watch: "Residential short loads can be a lower priority on a busy day. Book the window early in the season.", type: "Ready-mix and aggregates" },
    { rank: 5, brand: "Reinforcing suppliers", lines: "Rebar, mesh, chairs, fibres", score: 8.6, verdict: "The hidden half", why: "Reinforcement is what holds a slab together when it cracks. Mesh on chairs, rebar on a grid in a driveway, and fibre in a slab that will be salted \u2014 specified with the mix, not after it.", watch: "Mesh lying on the ground does nothing. It has to be lifted into the slab on chairs, and that is a labour line, not an optional one.", type: "Rebar, mesh and fibres" }
  ];
  var CONCRETE_TYPES = [
    { name: 'Broom-finish driveway \xB7 5"', best: "Driveways, approaches, RV pads", range: "$12\u2013$16 / sq ft", note: "The standard Alberta driveway: 32 MPa air-entrained, reinforced, broom finish for winter grip." },
    { name: 'Sidewalk and walkway \xB7 4"', best: "Walks, paths, steps", range: "$13\u2013$18 / sq ft", note: "Thinner than a driveway and formed in sections, with joints that let it move." },
    { name: 'Garage pad \xB7 5"', best: "Detached garages and shops", range: "$11\u2013$15 / sq ft", note: "Sloped to the door, with a vapour barrier and a thickened edge at the opening." },
    { name: 'Stamped patio \xB7 4"', best: "Patios and entries", range: "$18\u2013$26 / sq ft", note: "Coloured, stamped and sealed. It needs a retarder, the right weather and an experienced finisher." },
    { name: "Exposed aggregate", best: "Patios where grip and finish matter", range: "$16\u2013$22 / sq ft", note: "The surface paste is retarded and washed to reveal the stone, then sealed." },
    { name: "Footings and pad footings", best: "Decks, additions, garages", range: "$14\u2013$20 / sq ft", note: "Deeper sections founded below frost, with the reinforcement and anchor details on the drawing." },
    { name: "Concrete repair and mudjacking", best: "Sunken slabs and trip hazards", range: "$600\u2013$2,000 / area", note: "Raising an existing slab is often cheaper than replacing it, and it keeps the matching finish." }
  ];
  var CONCRETE_MEASURE = [
    { step: "Measure the slab, not the yard", detail: "Length times width for each separate pour \u2014 driveway, walk, pad \u2014 and add them. The price per square foot multiplies the slab area." },
    { step: "Confirm the thickness", detail: "Four inches for a walk, five for a driveway and garage pad, deeper at footings and the garage opening. Thickness drives the concrete volume and the price." },
    { step: "Check the base and the grade", detail: "Six inches of compacted granular base, and a surface that falls about 1\u20132% away from the house. Poor drainage is the first cause of a failed slab." },
    { step: "Establish the joint layout", detail: "Control joints at roughly 8\u201310 ft, and always at a change of width or thickness. Joints are cut, not hoped for." },
    { step: "Check access for the truck", detail: "A ready-mix truck has to reach within chute or pump distance. If it cannot, the pump is a real line in the price." },
    { step: "Locate the utilities", detail: "Alberta One-Call locates before any digging, and the permit where the slab is new or the lot grade changes." },
    { step: "Photograph the before", detail: "The existing slab, the subgrade and the finish it has to match. It is the record for the quote and the job." }
  ];
  var CONCRETE_STEPS = [
    { n: 1, t: "Measure, level and set the grade", d: "Slab area, thickness, falls and the finished elevation against the door thresholds and the lot drainage." },
    { n: 2, t: "Locate utilities and confirm the permit", d: "Alberta One-Call before digging, and the building permit where the slab is new or the grade changes." },
    { n: 3, t: "Excavate and prepare the subgrade", d: "Strip the topsoil, shape the subgrade and compact it. Soft spots are removed, not covered." },
    { n: 4, t: "Place and compact the granular base", d: 'Six inches of 3/4" crushed base, placed in lifts and compacted with a plate or roller until it will not move.' },
    { n: 5, t: "Set the forms and the reinforcement", d: "Forms to the plan and the falls, mesh or rebar on chairs, and the vapour barrier under interior slabs and garage pads." },
    { n: 6, t: "Place the concrete", d: "32 MPa air-entrained mix, placed in one continuous pour where possible, consolidated with a vibrator and struck off to the forms." },
    { n: 7, t: "Finish the surface", d: "Float, then the specified finish \u2014 broom, trowel, stamped or exposed aggregate \u2014 worked at the right moment as the bleed water leaves." },
    { n: 8, t: "Cut the control joints", d: "Joints cut within about 24 hours, at 8\u201310 ft spacing, to a depth of roughly a quarter of the slab. Late joints are cracks that were cut afterwards." },
    { n: 9, t: "Cure and protect", d: "Seven days of curing compound or moist curing, protected from traffic and from freezing. Cold nights get blankets, not optimism." },
    { n: 10, t: "Strip, seal and hand over", d: "Forms removed, edges cleaned, sealer applied where specified, and the customer told when to drive on it and how to de-ice it without salt damage." }
  ];
  var CONCRETE_RULES = [
    { title: "Air-entrained concrete is not optional", body: "Freeze-thaw in Alberta destroys non-air-entrained concrete within a few winters. Specify 32 MPa with 5\u20137% air, and say it on the order and on the ticket." },
    { title: "Base and drainage decide the life", body: "Six inches of compacted granular base, and a finished fall of about 1\u20132% away from the building. A slab on soft ground or flat to the wall heaves and ponds." },
    { title: "Joints are cut on time", body: "Control joints at roughly 8\u201310 ft, cut within about 24 hours to a quarter of the slab depth. A joint cut late is a crack you paid to draw." },
    { title: "Cure for seven days", body: "Concrete reaches strength while it stays wet. Curing compound, plastic or moist curing for seven days \u2014 and no driving on it for at least that long." },
    { title: "Winter and hot-weather limits", body: "Pours below about 5 \xB0C need heated materials, blankets and a plan; pours in a hot wind need shade, retarder and speed. The mix and the schedule change with the weather." },
    { title: "Permits, locates and lot grading", body: "New slabs, grade changes and retaining structures need a permit in most Alberta municipalities, and Alberta One-Call locates come before any excavation. Lot grading bylaws control where the water goes." }
  ];
  var CONCRETE_COSTS = [
    { item: 'Broom driveway, 5"', low: 12, high: 16, unit: "per sq ft" },
    { item: 'Sidewalk, 4"', low: 13, high: 18, unit: "per sq ft" },
    { item: 'Garage pad, 5"', low: 11, high: 15, unit: "per sq ft" },
    { item: 'Stamped patio, 4"', low: 18, high: 26, unit: "per sq ft" },
    { item: "Exposed aggregate", low: 16, high: 22, unit: "per sq ft" },
    { item: "Footings and pad footings", low: 14, high: 20, unit: "per sq ft" },
    { item: "Concrete removal and disposal", low: 3, high: 8, unit: "per sq ft" },
    { item: "Mudjacking a sunken slab", low: 600, high: 2e3, unit: "per area" }
  ];
  var CONCRETE_FACTS = [
    { k: "Driveway thickness", v: "5 inches over 6 inches of base" },
    { k: "Sidewalk thickness", v: "4 inches" },
    { k: "Mix", v: "32 MPa, air-entrained, 5\u20137% air" },
    { k: "Control joints", v: "Every 8\u201310 ft, cut within 24 hours" },
    { k: "Surface fall", v: "About 1\u20132% away from the house" },
    { k: "Cure", v: "7 days before traffic" },
    { k: "Season", v: "Roughly May to October in Alberta" },
    { k: "Materials share", v: "About 40\u201350% of the installed price" }
  ];
  var CONCRETE_QUALITY = [
    { factor: "Base preparation and compaction", weight: "Highest", detail: "Six inches of compacted granular base on a shaped subgrade. Most slab failures start underneath the concrete." },
    { factor: "Mix and air content", weight: "Highest", detail: "32 MPa air-entrained concrete, ordered and ticketed as such. Non-air-entrained concrete scales apart in Alberta winters." },
    { factor: "Drainage and falls", weight: "High", detail: "About 1\u20132% away from the building, with no low spots that pond and freeze." },
    { factor: "Joints cut on time", weight: "High", detail: "Control joints at 8\u201310 ft, cut within a day, at the right depth. Cracks follow the joints you cut." },
    { factor: "Finish consistency", weight: "Medium", detail: "Even broom texture, clean edges, and a colour and finish that matches the adjacent slabs." },
    { factor: "Curing and protection", weight: "Medium", detail: "Seven days of curing and cold-night protection. It is invisible work that decides the strength." }
  ];
  var ALBERTA_CONCRETE_COMPANIES = [
    { name: "BURNCO", city: "Calgary / Edmonton", covers: "Southern and central Alberta", note: "Ready-mix, aggregates and pumping" },
    { name: "Lafarge Canada", city: "Province-wide", covers: "Every Alberta market", note: "Ready-mix, cement and aggregates" },
    { name: "Inland Concrete", city: "Calgary / Edmonton", covers: "Major centres", note: "Coloured, stamped and exposed mixes" },
    { name: "Heidelberg Materials", city: "Province-wide", covers: "Every Alberta market", note: "Ready-mix and large-project supply" }
  ];
  var CONCRETE_FAQ = [
    { q: "How thick should a driveway be?", a: "Five inches over six inches of compacted granular base for a residential driveway, with reinforcing mesh or rebar. Four inches is for a walk; six inches is for a driveway that takes a heavy truck or an RV." },
    { q: "Why does concrete crack?", a: "It shrinks as it cures, so it cracks \u2014 the job is to make it crack where you planned. Control joints cut within about 24 hours at 8\u201310 ft spacing give it a place to move. A crack outside a joint usually means late joints, no joints or a bad base." },
    { q: "Can I pour in winter?", a: "It can be done with heated materials, blankets and a protected schedule, but it is slower and more expensive, and it is not the time to learn. Most Alberta flatwork runs from May to October." },
    { q: "How long before I can drive on it?", a: "Seven days for a car, longer for a heavy vehicle, and the first winter is when the mix and the curing prove themselves. Keep de-icing salt off a new slab for the first year \u2014 sand or a chloride-free product instead." },
    { q: "Stamped or exposed aggregate?", a: "Stamped gives a pattern and colour and costs more; exposed aggregate reveals the stone for a natural, very grippy finish. Both need an experienced finisher and the right weather \u2014 a hot windy day ruins the timing." },
    { q: "Do I need a permit for a new slab?", a: "In most Alberta municipalities a new slab, a grade change or a retaining structure needs a permit, and Alberta One-Call locates are required before digging. A straight replacement of a slab in the same footprint often does not \u2014 confirm locally." },
    { q: "Can a sunken slab be raised?", a: "Often yes. Mudjacking or polyurethane lifting pumps material under the slab and raises it without replacing the concrete, which keeps the finish and is usually cheaper than a new pour." },
    { q: "Why is my new driveway turning white?", a: "Efflorescence \u2014 salts migrating to the surface as the slab dries. It is cosmetic and usually washes off with rain or a dilute vinegar wash. Persistent scaling is a different problem: it points to a non-air-entrained mix or salt applied too early." }
  ];

