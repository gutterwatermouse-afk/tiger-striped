  // files/js/stone-knowledge.js
  var STONE_FACTS = [
    { k: "Units", v: "ASTM C1670 (manufactured stone veneer units)" },
    { k: "Installation", v: "ASTM C1780 \xB7 TMS 402 adhered veneer" },
    { k: "Mortar", v: "ASTM C270 Type S or N, pre-blended for veneer" },
    { k: "Weight", v: "MSV is roughly 1/3 the weight of full-bed natural stone" },
    { k: "Coverage", v: "Most MSV covers 4.5\u20138 sq ft per box; panels cover 2\u20134 sq ft each" },
    { k: "Clearance", v: '4" above grade, 2" above roofing, 8" from soil in planters' },
    { k: "Temperature", v: "Install at 5 \xB0C and rising; protect from freezing for 48 hours" },
    { k: "Drainage", v: "WRB + lath + scratch coat + weep screed at every base" }
  ];
  var STONE_BRANDS = [
    {
      rank: 1,
      brand: "Cultured Stone (Boral)",
      lines: "Country Ledgestone, Dressed Fieldstone, Southern Ledgestone",
      score: 95,
      type: "Manufactured",
      verdict: "Best overall",
      why: "The company that invented manufactured stone, and still the reference for cast detail and colour depth. Country Ledgestone is the most specified ledge profile in North America, the corners are moulded properly, and the colour runs are consistent box to box \u2014 which is what makes a wall read as real stone.",
      watch: "Premium price and heavy boxes; order 10% extra for cuts and keep the lot numbers together."
    },
    {
      rank: 2,
      brand: "Eldorado Stone",
      lines: "Ledgecut, RoughCut, Stacked Stone, Hillstone",
      score: 92,
      type: "Manufactured",
      verdict: "Best contemporary look",
      why: "Sharper, more architectural profiles than the traditional casters. Ledgecut 33 gives a clean linear face that suits modern Alberta builds, and the colour system holds up to sun without going chalky.",
      watch: "The crisp profiles show layout mistakes \u2014 plan the field before you set the first stone."
    },
    {
      rank: 3,
      brand: "Coronado Stone Products",
      lines: "Ledgestone, Fieldstone, Castle Rock",
      score: 89,
      type: "Manufactured",
      verdict: "Strong all-rounder",
      why: "Heavy, well-moulded units with good face variation and a broad colour range. Corners are sold as proper returns rather than mitred field stone, which is how a corner should be built.",
      watch: "Availability in Western Canada varies by colour; confirm the run before promising a date."
    },
    {
      rank: 4,
      brand: "Stone Design",
      lines: "Canadian manufactured ledge and fieldstone",
      score: 86,
      type: "Manufactured",
      verdict: "Best Canadian supply",
      why: "Made in Canada, so freight and lead times are shorter and colour matching on a repair is easier. Good density and a consistent bed depth, which makes the scratch coat and setting bed behave predictably in cold weather.",
      watch: "Smaller colour palette than the US brands."
    },
    {
      rank: 5,
      brand: "Fusion Stone",
      lines: "Pre-mortared panel system (Canadian)",
      score: 83,
      type: "Panel system",
      verdict: "Fastest install",
      why: "Real stone faces bonded to a panel with the mortar already in the joints. A crew can clad a wall in a fraction of the time, and there is no scratch coat to cure \u2014 which matters when the weather window is short.",
      watch: "Panel joints must be planned, and it is less forgiving on an uneven wall than individual stone."
    },
    {
      rank: 6,
      brand: "Natural thin veneer",
      lines: "Thin granite, limestone, quartzite",
      score: 88,
      type: "Natural",
      verdict: "Best real stone",
      why: 'Actual stone, cut 3/4"\u20131-1/4" thick. Nothing manufactured matches the depth of colour, and it is hail-proof. It costs more and every piece is different, so the labour is slower.',
      watch: "Weight, cost and variation: order 15% extra and expect to sort the faces."
    }
  ];
  STONE_BRANDS.sort((a, b) => b.score - a.score);
  STONE_BRANDS.forEach((b, i) => { b.rank = i + 1; });
  var STONE_TYPES = [
    { name: "Ledgestone", note: "Long, low, split-face pieces laid in courses. The most popular profile in Alberta; hides wall unevenness well." },
    { name: "Country / fieldstone", note: "Rounded, irregular shapes with soft colour mixes. Traditional look for foundations, chimneys and entry columns." },
    { name: "Dressed ashlar / limestone", note: "Sawn, square edges in even courses. Sharp and contemporary; requires a very flat substrate and careful coursing." },
    { name: "Stacked stone", note: "Tight, dry-stack joints with almost no mortar showing. Dramatic, but the joints need packing by hand." },
    { name: "Cobble / tumbled", note: "Soft, rounded faces for a heritage feel. Best on low walls and garden features." },
    { name: "Panel systems", note: "Pre-mortared panels for speed. Good for large flat walls where the pattern can be planned." }
  ];
  var STONE_QUALITY = [
    { factor: "Unit density", detail: "A dense, well-cured unit resists freeze-thaw spalling. Ask for the ASTM C1670 freeze-thaw result, not a brochure claim.", weight: "Highest" },
    { factor: "Face variation", detail: "Real stone is inconsistent. A mould with more masters means fewer repeats across the wall and a wall that reads as stone from ten feet.", weight: "High" },
    { factor: "Corner system", detail: "Proper moulded corners and returns, not mitred field pieces. This is where cheap stone shows first.", weight: "High" },
    { factor: "Colour consistency", detail: "Box-to-box colour and lot matching. Mixed lots on one wall are visible in daylight and impossible to hide.", weight: "High" },
    { factor: "Bed depth", detail: 'A consistent 3/4"\u20131-1/4" bed sits properly in the mortar. Thin or uneven beds crack and fall off.', weight: "Medium" },
    { factor: "Water absorption", detail: "Lower absorption plus a drained wall beats any sealer. Sealer is maintenance, not waterproofing.", weight: "High" }
  ];
  var STONE_INSTALL = [
    "Weather-resistive barrier over the sheathing, lapped and taped, with flashing at every opening and roof line.",
    'Weep screed at the base, 4" above grade, so water drains out of the wall instead of sitting behind the stone.',
    '2.5 lb metal lath, lapped 2" and fastened through the WRB into framing \u2014 never into foam only.',
    'Scratch coat 3/8" thick, scored, cured 48 hours before any stone goes on.',
    "Mortar setting bed with full coverage on the back of every unit; press and slide, do not butter the edges only.",
    'Keep joints 3/8"\u20131/2" and tool them before the mortar sets; never smear mortar across the face.',
    "Control joints where the substrate moves, and never bridge a change of material without flashing.",
    "Install at 5 \xB0C and rising and protect the wall from freezing for 48 hours."
  ];
  var STONE_CLIMATE = [
    { title: "Freeze-thaw", body: "Water behind the veneer is what destroys it, not cold. A drained wall \u2014 WRB, lath, scratch coat, weep screed \u2014 survives; a glued-on wall with no drainage spalls within a few seasons." },
    { title: "Efflorescence", body: "White salt bloom is common in the first year as the cement cures. It brushes off; if it keeps returning, water is getting in somewhere." },
    { title: "Hail", body: "Manufactured and natural stone handle hail far better than vinyl or aluminium. This is the wall you want on a hail-exposed elevation." },
    { title: "Salt and road spray", body: 'Keep stone at least 4" above grade and away from direct de-icing salt spray; sealed or not, salt eats mortar joints.' },
    { title: "Winter installation", body: "Mortar does not cure below freezing. Cold-weather work needs heated enclosures, warm water and antifreeze admixtures \u2014 or wait." },
    { title: "Sun and colour", body: "Cast stone holds colour well; natural stone varies by lot. Plan the wall from the boxes, not from a single sample." }
  ];
  var STONE_COMPARE = [
    { product: "Manufactured stone veneer", cost: "$18\u2013$40 / sq ft", life: "50+ years", freeze: "Excellent when drained", upkeep: "Rinse; seal optional", best: "Value and looks" },
    { product: "Panel stone system", cost: "$16\u2013$28 / sq ft", life: "40+ years", freeze: "Good", upkeep: "Rinse", best: "Speed on big walls" },
    { product: "Natural thin veneer", cost: "$30\u2013$60 / sq ft", life: "75+ years", freeze: "Excellent", upkeep: "None", best: "Real stone character" },
    { product: "Brick veneer", cost: "$15\u2013$30 / sq ft", life: "75+ years", freeze: "Excellent", upkeep: "None", best: "Traditional, structural" },
    { product: "Fibre cement panel", cost: "$12\u2013$22 / sq ft", life: "40 years", freeze: "Good", upkeep: "Paint", best: "Modern flat walls" },
    { product: "Vinyl siding", cost: "$5.50\u2013$16 / sq ft", life: "25\u201340 years", freeze: "Good if installed right", upkeep: "Wash", best: "Budget" }
  ];
  var STONE_COSTS = [
    { item: "Manufactured stone veneer installed", low: 18, high: 32, unit: "sq ft" },
    { item: "Premium manufactured (Cultured Stone, Eldorado)", low: 24, high: 40, unit: "sq ft" },
    { item: "Panel stone system installed", low: 16, high: 28, unit: "sq ft" },
    { item: "Natural thin veneer installed", low: 30, high: 60, unit: "sq ft" },
    { item: "Stone columns and entry surrounds", low: 350, high: 900, unit: "linear ft" },
    { item: "Removal of existing cladding", low: 2, high: 5, unit: "sq ft" }
  ];
  var STONE_FAQ = [
    { q: "Is manufactured stone as good as real stone?", a: "For a wall, usually yes. A good cast unit is dense, frost-resistant and lighter, and the face detail is convincing. Natural thin veneer wins on depth of colour and bragging rights; manufactured wins on weight, cost and consistency." },
    { q: "Does stone veneer need a drainage plane?", a: "Yes \u2014 this is the whole ballgame in Alberta. WRB, lath, scratch coat and a weep screed at the base let water out. Stone stuck to a flat wall with no drainage is a future repair." },
    { q: "How much does a stone front cost?", a: "A typical entry and foundation band of 600\u2013900 sq ft runs $10,800\u2013$36,000 installed at $18\u2013$40 per sq ft, depending on profile, height and how many corners it carries." },
    { q: "Can stone go over vinyl siding?", a: "Not directly. The siding comes off, the sheathing gets a WRB and lath, and the stone is built from there. Stone over siding traps water and fails." },
    { q: "How cold is too cold to install?", a: "Below 5 \xB0C, mortar stops gaining strength and freezes. Cold-weather work needs heat, warm water and admixtures, or the wall waits for spring." },
    { q: "Will it crack?", a: "Units do not usually crack \u2014 the joints and the substrate do. Control joints, proper lath fastening and full mortar coverage prevent almost all of it." }
  ];

