  // files/js/painting-knowledge.js
  var PAINTING_BRANDS = [
    { rank: 1, brand: "Benjamin Moore", lines: "Regal, Aura, Advance, exterior", score: 9.4, verdict: "The finish standard", why: "Colour depth, touch-up and a finish that levels out are why it is the default on a high-end interior. Advance waterborne alkyd gives trim the hard, non-yellowing finish oil used to.", watch: "It costs more per gallon and rewards proper prep. On a rough or chalky exterior it is wasted money without washing and priming.", type: "Premium interior and exterior" },
    { rank: 2, brand: "Sherwin-Williams", lines: "Duration, Emerald, SuperPaint", score: 9.2, verdict: "Best exterior", why: "Duration and Emerald hold colour and chalk resistance through Alberta sun and freeze-thaw, and the exterior line touches up without flashing. The contractor account pricing is the reason so many crews standardise on it.", watch: "Sheen and colour can vary between product lines with the same name. Keep the product code on the job record.", type: "Interior and exterior systems" },
    { rank: 3, brand: "Cloverdale Paint", lines: "EcoLogic, Weatherguard, trim", score: 9, verdict: "The Alberta brand", why: "A western Canadian manufacturer with stores across the province, so a colour matched today can be re-matched in two years, and the exterior line is formulated for this climate.", watch: "Store tinting equipment varies. Buy enough for the whole job in one order, and keep a quart for touch-up.", type: "Interior and exterior" },
    { rank: 4, brand: "PPG / Dulux", lines: "Diamond, Life Master, exterior", score: 8.8, verdict: "The reliable middle", why: "Dependable coverage at a mid price, widely stocked, and the exterior line performs well on siding and stucco when the prep is right. Good value on a rental or a large flat wall.", watch: "The budget lines within the brand cover thinner. Price the coat count, not just the gallon.", type: "Interior and exterior" },
    { rank: 5, brand: "Behr", lines: "Marquee, Premium Plus", score: 8.4, verdict: "The retail option", why: "Easy to buy on a weekend and adequate for a single room. Marquee covers in one coat on a colour change, which is genuinely useful on a quick turnover.", watch: "One-coat products do not replace prep or priming on bare drywall, glossy trim or a repaired patch.", type: "Retail interior and exterior" },
    { rank: 6, brand: "General Paint", lines: "Interior, exterior, industrial", score: 8.3, verdict: "Contractor value", why: "A Canadian line with strong contractor pricing and a solid exterior enamel. It is the practical choice for a large rental portfolio or a whole-building repaint.", watch: "Colour range is narrower than the premium brands. Match from a physical sample, not a screen.", type: "Contractor interior and exterior" }
  ];
  var PAINTING_TYPES = [
    { name: "Interior walls \xB7 two coats", best: "Living areas, bedrooms, hallways", range: "$3.50\u2013$5.00 / sq ft", note: "The default interior scope: fill, sand, caulk, one coat on patches then two finish coats." },
    { name: "Interior ceilings \xB7 two coats flat", best: "Whole-house repaint", range: "$3.25\u2013$4.50 / sq ft", note: "Flat white hides the unevenness a sheen would show; ceilings are slow because of the overhead work." },
    { name: "Trim, doors and casings \xB7 enamel", best: "Where the detail is", range: "$5.50\u2013$7.50 / sq ft", note: "Waterborne alkyd gives a hard, washable finish that does not yellow like oil." },
    { name: "New drywall \xB7 prime plus two coats", best: "Renovations and basements", range: "$4.75\u2013$6.25 / sq ft", note: "Bare board drinks the first coat. A dedicated drywall primer is not optional, it is the difference between two coats and four." },
    { name: "Exterior siding \xB7 wash plus two coats", best: "Vinyl, hardboard and wood siding", range: "$5.25\u2013$7.25 / sq ft", note: "Wash, scrape, caulk, spot-prime and two coats. Prep is most of the labour and all of the life." },
    { name: "Exterior stucco \xB7 elastomeric", best: "Stucco and masonry", range: "$6.50\u2013$9.00 / sq ft", note: "A thick elastomeric film bridges hairline cracks and sheds Alberta weather." },
    { name: "Basement walls and ceiling", best: "Finished basements", range: "$3.50\u2013$4.75 / sq ft", note: "Low ceilings and mechanical obstructions slow the work; flat finishes hide the framing." }
  ];
  var PAINTING_PREP = [
    { step: "Wash the surface", detail: "Exterior walls are washed and rinsed \u2014 paint does not bond to chalk, dust or pollen. Interior walls are wiped for grease, especially in kitchens." },
    { step: "Scrape and sand", detail: "Loose and flaking paint comes off, edges are feathered, and glossy trim is dulled so the new coat can grip." },
    { step: "Fill and caulk", detail: "Nail holes, dents and cracks filled, and every joint and gap caulked with a paintable caulk before any paint goes on." },
    { step: "Spot-prime", detail: "Bare wood, repaired patches, knots and stains get primer. Skipping this is why a repair shows through a fresh wall in a month." },
    { step: "Mask and protect", detail: "Floors, fixtures, hardware and adjacent surfaces masked. A clean line is cheaper than a repair." },
    { step: "Check the weather", detail: "Exterior paint needs the surface and air between roughly 10 \xB0C and 30 \xB0C, rising, out of direct sun and out of rain for the recoat window." }
  ];
  var PAINTING_STEPS = [
    { n: 1, t: "Walk the job and measure", d: "Measure each surface, note the substrate, the existing finish and the repairs needed. The square footage and the prep drive the price." },
    { n: 2, t: "Agree the scope and the product", d: "Which surfaces, how many coats, which sheen, which brand and colour. Written down, because \u201Ctwo coats\u201D means nothing without the product." },
    { n: 3, t: "Protect the property", d: "Furniture moved or covered, floors masked, hardware removed or taped, plants covered outside." },
    { n: 4, t: "Prepare the surface", d: "Wash, scrape, sand, fill, caulk and spot-prime. This is the step that decides how long the paint lasts." },
    { n: 5, t: "Prime where it is needed", d: "Bare drywall, bare wood, stain-blocking over water marks and knots, and a bonding primer on a glossy or chalky surface." },
    { n: 6, t: "Cut in the edges", d: "Brush the corners, ceilings and trim lines first, then roll into the wet edge so there is no lap mark where the two meet." },
    { n: 7, t: "Roll or spray the field", d: "Even coverage, consistent pressure, and enough paint on the roller to lay it off without a stipple. Spray only with the masking and ventilation to match." },
    { n: 8, t: "Second coat after the recoat window", d: "Follow the product\u2019s recoat time \u2014 too soon and the film lifts, too late and it will not bond. Check coverage in raking light." },
    { n: 9, t: "Detail and touch up", d: "Pull the tape while the paint is still soft, paint the cut lines, touch up the edges and clean the glass and hardware." },
    { n: 10, t: "Walk it with the customer", d: "Inspect in daylight, note any touch-ups, and hand over the colour, product code, sheen and the leftover paint for future repairs." }
  ];
  var PAINTING_RULES = [
    { title: "Preparation is the job", body: "Most paint failures are prep failures: chalk, grease, moisture or loose paint under a new coat. Washing, scraping and priming cost time and are the reason a paint job lasts eight years instead of three." },
    { title: "Respect the recoat window", body: "Every product states a recoat time. Painting too soon lifts the first coat; painting too late can stop the second bonding. It is on the label for a reason." },
    { title: "Temperature and sun", body: "Exterior paint needs the air and surface roughly between 10 \xB0C and 30 \xB0C and rising, with no rain in the recoat window. Painting a sun-hot wall causes blistering and lap marks." },
    { title: "VOC limits", body: "Architectural coatings sold in Canada must meet federal VOC limits. Low-VOC products still need ventilation, and a solvent-based product needs more than a waterborne one." },
    { title: "Lead in older homes", body: "Homes built before 1990 should be checked with extra care for lead paint, and homes built before about 1960 are more likely to have it. Disturbing lead paint creates dust \u2014 test before sanding or scraping when in doubt, and follow lead-safe work practices for containment, cleanup and PPE." },
    { title: "Working at height", body: "Ladders, scaffold and fall protection above three metres. Exterior painting is a fall-injury job, and the plan belongs in the job file before the first ladder goes up." }
  ];
  var PAINTING_COSTS = [
    { item: "Interior walls, two coats", low: 3.5, high: 5, unit: "per sq ft" },
    { item: "Interior ceilings, two coats", low: 3.25, high: 4.5, unit: "per sq ft" },
    { item: "Trim, doors and casings", low: 5.5, high: 7.5, unit: "per sq ft" },
    { item: "New drywall, prime and two coats", low: 4.75, high: 6.25, unit: "per sq ft" },
    { item: "Exterior siding, two coats", low: 5.25, high: 7.25, unit: "per sq ft" },
    { item: "Exterior stucco, elastomeric", low: 6.5, high: 9, unit: "per sq ft" },
    { item: "Whole interior, typical house", low: 4500, high: 12e3, unit: "per house" },
    { item: "Exterior repaint, typical house", low: 3e3, high: 12e3, unit: "per house" }
  ];
  var PAINTING_FACTS = [
    { k: "Coverage", v: "About 350\u2013400 sq ft per gallon per coat" },
    { k: "Coats", v: "Two finish coats is the residential standard" },
    { k: "Prep share of labour", v: "Roughly 50\u201360% of the job" },
    { k: "Materials share", v: "About 10\u201315% of the installed price" },
    { k: "Exterior season", v: "Roughly May to September in Alberta" },
    { k: "Exterior recoat", v: "Typically 4\u20136 hours, per the label" },
    { k: "Interior recoat", v: "Typically 2\u20134 hours latex, longer for enamel" },
    { k: "Life of an exterior job", v: "7\u201312 years done properly" }
  ];
  var PAINTING_QUALITY = [
    { factor: "Surface preparation", weight: "Highest", detail: "Washed, scraped, filled, caulked and spot-primed. Everything else is cosmetic." },
    { factor: "Cut lines and edges", weight: "Highest", detail: "Straight, consistent lines at ceilings, trim and corners, with no paint on the glass or the floor." },
    { factor: "Coverage and uniformity", weight: "High", detail: "No thin patches, lap marks or roller stipple. Raking light shows every one of them." },
    { factor: "Product and sheen as specified", weight: "High", detail: "The brand, line, colour and sheen named on the quote \u2014 not a substitute that changes the finish." },
    { factor: "Protection and cleanup", weight: "Medium", detail: "Furniture, floors and fixtures protected, tape pulled cleanly, and the room left better than it was found." },
    { factor: "Touch-up and handover", weight: "Medium", detail: "A labelled quart of each colour left behind, with the product code and sheen written on it." }
  ];
  var ALBERTA_PAINT_COMPANIES = [
    { name: "Cloverdale Paint", city: "Province-wide", covers: "Every Alberta market", note: "Western Canadian manufacturer" },
    { name: "Benjamin Moore dealers", city: "Province-wide", covers: "Every Alberta market", note: "Premium interior and exterior lines" },
    { name: "Sherwin-Williams", city: "Province-wide", covers: "Every Alberta market", note: "Contractor pricing and exterior systems" },
    { name: "PPG / Dulux", city: "Province-wide", covers: "Every Alberta market", note: "Mid-market interior and exterior" },
    { name: "General Paint", city: "Province-wide", covers: "Every Alberta market", note: "Contractor value lines" }
  ];
  var PAINTING_FAQ = [
    { q: "How many coats do I need?", a: "Two finish coats on a prepared surface is the residential standard, plus a primer coat on bare drywall, bare wood or a strong colour change. One-coat products exist, but they assume a clean surface and a similar colour underneath." },
    { q: "Why is prep most of the price?", a: "Because it is most of the work and all of the durability. Washing, scraping, sanding, filling, caulking and priming decide whether the paint lasts three years or ten. A quote that skips it is not a cheaper paint job, it is a shorter one." },
    { q: "What sheen should I use?", a: "Flat for ceilings and low-traffic walls, eggshell or satin for living areas and hallways, semi-gloss for trim, doors and kitchens and baths where washing matters. Higher sheen shows imperfections more." },
    { q: "Can you paint in winter?", a: "Interior work yes, year-round. Exterior work needs the surface and air between roughly 10 \xB0C and 30 \xB0C and rising, so Alberta exterior painting runs from about May to September, with the north wall last." },
    { q: "Waterborne or oil for trim?", a: "A waterborne alkyd gives the hard, washable finish oil used to, without the yellowing or the long dry time. Oil still has a place on some exterior metal and bare wood, but it is no longer the default." },
    { q: "Is low-VOC paint safe indoors?", a: "Lower odour and lower emissions, but not zero. Ventilate while painting and for a day after, keep children and pets out of the room, and follow the label for dry and recoat times." },
    { q: "What about lead paint?", a: "Homes built before about 1990 need extra care, and homes built before about 1960 are more likely to have lead paint. Test before sanding or scraping when lead is possible; disturbed lead paint needs containment, HEPA cleanup and PPE. It is a different job with a different price." },
    { q: "Why does the colour look different on the wall?", a: "Paint colour shifts with light direction, sheen and the surface underneath. Approve a physical sample on the actual wall in daylight before the order is placed, not a chip or a screen." }
  ];

