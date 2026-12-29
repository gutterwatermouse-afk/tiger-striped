  // files/js/eavestrough-knowledge.js
  var EAVESTROUGH_BRANDS = [
    { rank: 1, brand: "Kaycan", lines: "Seamless aluminum, steel, soffit and fascia", score: 9.2, verdict: "The Alberta default", why: "The coil and accessories most Alberta trough crews form on site: consistent paint finish, a full hanger and outlet catalogue, and colour-matched soffit and fascia so the eave reads as one line.", watch: "Paint finish varies by batch. Order the fascia and trough on the same purchase order so the colours match on the wall.", type: "Aluminum and steel systems" },
    { rank: 2, brand: "Gentek", lines: "Aluminum trough, soffit, fascia, siding", score: 9, verdict: "Best colour range", why: "The same exterior palette as the siding, which matters on a full envelope job: trough, fascia and wall can be ordered in one finish instead of three shades of brown.", watch: "Seamless coil is formed by the installer, so the profile quality depends on the machine. Ask who is forming it and check a sample length.", type: "Aluminum exterior systems" },
    { rank: 3, brand: "VicWest", lines: "Pre-painted steel trough and roofing", score: 8.8, verdict: "Best hail resistance", why: "Pre-painted steel takes a hail hit that dents aluminum, which is why it is the upgrade in the Calgary hail belt. Heavier, so the hangers and fascia have to be sound before it goes up.", watch: "Steel can rust at a cut edge or a scratched face. Touch up every cut and use the matching fasteners.", type: "Steel trough and roofing" },
    { rank: 4, brand: "Copper specialists", lines: "K-style and half-round copper", score: 8.6, verdict: "The long-life option", why: "Copper does not rust, needs no paint and develops the patina heritage homes are meant to have. On a character home or a high-end build it is the only trough that looks right in twenty years.", watch: "It costs three to four times aluminum, and it has to be installed with copper or stainless fasteners \u2014 galvanic contact with steel or treated lumber corrodes it.", type: "Copper trough and downspouts" },
    { rank: 5, brand: "Vinyl systems", lines: "Sectional trough and downspouts", score: 7.6, verdict: "Budget only", why: "Cheap to buy and easy to carry, but every joint is a leak, and Alberta cold makes vinyl brittle enough to crack under a snow slide. It is a repair-grade product, not a replacement-grade one.", watch: "Joints and hangers fail first. On a house you intend to keep, aluminum is the cheaper decision over ten years.", type: "Vinyl sectional trough" }
  ];
  var EAVESTROUGH_TYPES = [
    { name: '5" seamless aluminum \xB7 .027', best: "Most Alberta homes under 2,000 sq ft of roof", range: "$11\u2013$14 / LF", note: "Formed on site in one run per wall, so the only joints are corners and outlets." },
    { name: '5" seamless aluminum \xB7 .032', best: "Exposed eaves and heavy snow load", range: "$13\u2013$16 / LF", note: "The heavier gauge resists denting and sagging; on a long run it holds its line better." },
    { name: '6" seamless aluminum', best: "Large or steep roofs, big valleys", range: "$16\u2013$20 / LF", note: "More cross-section for the water a big roof delivers in a short Chinook melt." },
    { name: "Pre-painted steel", best: "Hail-prone properties", range: "$18\u2013$24 / LF", note: "Dents less than aluminum and holds paint, but cut edges need touch-up." },
    { name: "Half-round aluminum", best: "Heritage and character homes", range: "$15\u2013$19 / LF", note: "The period profile; hangers are visible and part of the look." },
    { name: "Copper K-style or half-round", best: "Long-life, high-value homes", range: "$30\u2013$45 / LF", note: "No paint, no rust, decades of service, and copper fasteners throughout." },
    { name: '5" vinyl sectional', best: "Budget repairs only", range: "$8\u2013$11 / LF", note: "Joints every 10 ft leak, and cold makes the material brittle." }
  ];
  var EAVESTROUGH_STEPS = [
    { n: 1, t: "Measure the run and count the downspouts", d: "Trough length wall by wall along the fascia, and one downspout for roughly every 40 ft of run, plus one at each low point." },
    { n: 2, t: "Inspect the fascia and soffit", d: "Soft or rotted fascia cannot hold a hanger. Repair or replace the board before the coil is formed \u2014 the trough is only as straight as what it hangs from." },
    { n: 3, t: "Confirm the profile, colour and gauge", d: 'The proposal names 5" or 6", .027 or .032, aluminum, steel or copper, and the colour. It also names the downspout size and where each one discharges.' },
    { n: 4, t: "Remove the old trough and dispose of it", d: "Old aluminum and steel are separate scrap; the bin or trailer is arranged before the day, and the fascia is exposed for inspection." },
    { n: 5, t: "Form and dry-fit the seamless run", d: "Coil is formed on the truck to the measured lengths. Dry-fit the run on the ground, mark the corners and outlets, and check the fall." },
    { n: 6, t: "Set the hangers and the slope", d: 'Hidden hangers at 24" on centre into the fascia, with a fall of about 1/16" per foot toward the outlet. A trough that is level holds water and grows mosquitoes.' },
    { n: 7, t: "Seal the corners, caps and outlets", d: "Every joint sealed and riveted or screwed, end caps set with sealant, outlets cut clean and the downspout fitted with a top and bottom elbow." },
    { n: 8, t: "Run the downspouts and discharge", d: "Downspouts fixed to the wall, extended 4\u20136 ft from the foundation, and never discharged onto a sidewalk, a neighbour\u2019s property or a walkway that ices over." },
    { n: 9, t: "Water-test and hand over", d: "Run water at the high end and watch every joint and outlet. Clear the site, and hand over the profile, colour and warranty record." }
  ];
  var EAVESTROUGH_RULES = [
    { title: "Fall, not level", body: 'A trough needs about 1/16" of fall per foot toward the outlet. Level troughs hold water, which freezes, sags the hangers and rusts the fascia.' },
    { title: "Hangers into sound wood", body: 'Hidden hangers at 24" on centre, screwed into the fascia \u2014 not into the soffit or the shingle edge. On a rotted fascia the trough pulls away with the first snow load.' },
    { title: "Discharge away from the foundation", body: "Downspouts must carry water 4\u20136 ft from the wall. Alberta municipalities prohibit discharging onto a sidewalk, lane or neighbouring property, and a downspout that dumps at the foundation is the most common cause of wet basements." },
    { title: "Size for the roof, not the house", body: 'Five-inch trough suits most homes under about 2,000 sq ft of roof. A large, steep or multi-valley roof delivers water faster and needs 6", or more downspouts, or both.' },
    { title: "Ice and snow load", body: "Alberta ice dams form at the eave when attic heat melts snow that refreezes at the cold edge. The trough is the symptom; air sealing and insulation in the attic are the cure. Heat cable is a supplement, not a fix." },
    { title: "Fall protection and glass", body: "Working at the eave is work at height: fall protection above three metres, a stable ladder, and eye protection when cutting coil or drilling the fascia." }
  ];
  var EAVESTROUGH_COSTS = [
    { item: '5" seamless aluminum, .027', low: 11, high: 14, unit: "per LF" },
    { item: '5" seamless aluminum, .032', low: 13, high: 16, unit: "per LF" },
    { item: '6" seamless aluminum', low: 16, high: 20, unit: "per LF" },
    { item: "Pre-painted steel", low: 18, high: 24, unit: "per LF" },
    { item: "Half-round aluminum", low: 15, high: 19, unit: "per LF" },
    { item: "Copper K-style", low: 30, high: 45, unit: "per LF" },
    { item: "Leaf guards", low: 5, high: 8, unit: "per LF guarded" },
    { item: "Downspout, installed", low: 8, high: 15, unit: "per LF" },
    { item: "Typical house, 150\u2013250 LF", low: 1500, high: 4500, unit: "per house" }
  ];
  var EAVESTROUGH_FACTS = [
    { k: "Typical roof run", v: "150\u2013250 LF for a detached house" },
    { k: "Downspouts", v: "One per 35\u201340 LF of trough" },
    { k: "Fall", v: 'About 1/16" per foot' },
    { k: "Hanger spacing", v: '24" on centre' },
    { k: "Materials share", v: "About 45\u201350% of the installed price" },
    { k: "Install time", v: "One to two days for a house" },
    { k: "Aluminum life", v: "20\u201330 years with painted coil" },
    { k: "Copper life", v: "50+ years, no paint needed" }
  ];
  var EAVESTROUGH_QUALITY = [
    { factor: "Fall and hanger line", weight: "Highest", detail: "A straight run with a steady fall to the outlet. It is what keeps the trough from holding water and pulling off the fascia." },
    { factor: "Sealed joints and outlets", weight: "Highest", detail: "Corners, caps and outlets are the only joints in a seamless run \u2014 and the only places it can leak." },
    { factor: "Downspout discharge", weight: "High", detail: "Water carried 4\u20136 ft from the foundation, not dumped at the wall or onto a walk that ices." },
    { factor: "Fascia condition", weight: "High", detail: "Sound, straight fascia behind the trough. A new trough on rotten fascia fails within a season." },
    { factor: "Colour and profile consistency", weight: "Medium", detail: "Trough, fascia and soffit in one finish so the eave reads as a single line on the house." },
    { factor: "Site cleanup", weight: "Medium", detail: "Old trough, screws and coil offcuts removed, and the ground magnet-swept for screws." }
  ];
  var ALBERTA_EAVESTROUGH_COMPANIES = [
    { name: "Kaycan", city: "Calgary / Edmonton", covers: "Province-wide dealers", note: "Seamless aluminum coil and accessories" },
    { name: "Gentek", city: "Province-wide", covers: "Every Alberta market", note: "Aluminum exterior palette, trough to siding" },
    { name: "VicWest", city: "Edmonton", covers: "Western Canada", note: "Pre-painted steel trough and roofing" },
    { name: "Copper and sheet metal shops", city: "Calgary / Edmonton", covers: "Major centres", note: "Formed copper and half-round profiles" }
  ];
  var EAVESTROUGH_FAQ = [
    { q: "Seamless or sectional?", a: "Seamless is formed on site in one length per wall, so the only joints are at corners and outlets \u2014 which is why it leaks less and lasts longer. Sectional vinyl is cheaper to buy and the wrong choice for an Alberta house you intend to keep." },
    { q: 'Do I need 5" or 6" trough?', a: 'Five-inch suits most homes under about 2,000 sq ft of roof. A large, steep roof, a big valley or a long run needs 6", or more downspouts \u2014 often both. The right answer comes from the roof area, not the house size.' },
    { q: "How many downspouts?", a: "One for roughly every 35\u201340 ft of trough, plus one at each low point, and one on each side of a long wall so water never has to travel far." },
    { q: "Why does my trough overflow in a Chinook?", a: "A fast melt delivers more water than a summer rain, and a trough sized for the roof or clogged with grit cannot keep up. Clean the run, check the fall, and confirm the downspout count before upsizing the trough." },
    { q: "Are leaf guards worth it?", a: "On a lot with mature spruce or poplar, yes \u2014 they keep the run clear and pay for themselves in avoided cleaning. Micro-mesh handles fine debris; reverse-curve handles volume. Neither replaces the fall." },
    { q: "Can the downspout discharge onto the driveway?", a: "It should not drain across a sidewalk or onto a neighbour\u2019s property, and it must not dump at the foundation. Extend it 4\u20136 ft onto a splash block or into a leader that carries water away from the house." },
    { q: "Will a new trough stop ice dams?", a: "No. Ice dams come from attic heat melting snow that refreezes at the cold eave. Insulation and air sealing are the fix; a trough and heat cable only manage the water that is already there." },
    { q: "Does insurance cover hail-dented trough?", a: "Often yes, as part of a hail claim on the roof and exterior. Photograph the dents, keep the adjuster report with the job, and match the new profile and colour to the rest of the eave." }
  ];

