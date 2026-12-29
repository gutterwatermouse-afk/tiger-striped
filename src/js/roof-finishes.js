  // files/js/roof-finishes.js
  /* The 17 roofing finishes used by the Estimate portal, work orders, Roofing portal
     and 3D Roof Studio. Planning cost bands are Alberta 2026 installed ranges per
     square (100 sq ft), before GST; confirm every job with itemized local quotes. */
  var ROOF_FINISH_FAMILIES = {
    asphalt: { id: "asphalt", label: "Architectural asphalt shingle", short: "Asphalt shingle", group: "Shingle brands" },
    metal: { id: "metal", label: "Standing seam metal", short: "Standing seam metal", group: "Metal brands" },
    tile: { id: "tile", label: "Clay barrel tile", short: "Clay tile", group: "Clay tile brands" },
    slate: { id: "slate", label: "Natural slate", short: "Natural slate", group: "Slate brands" },
    cedar: { id: "cedar", label: "Cedar shake", short: "Cedar shake", group: "Cedar brands" }
  };
  var ROOF_FINISH_BRANDS = {
    asphalt: [
      { value: "BP \u00b7 Mystique 42 \u00b7 Class 3", label: "BP \u00b7 Mystique 42 \u00b7 Class 3", tier: "Value", factor: 0.94, note: "Canadian-made architectural laminate" },
      { value: "BP \u00b7 Vangard 42 IR \u00b7 Class 4", label: "BP \u00b7 Vangard 42 IR \u00b7 Class 4", tier: "Value", factor: 1.081, note: "Class 4 impact-resistant laminate" },
      { value: "IKO \u00b7 Dynasty \u00b7 Class 3", label: "IKO \u00b7 Dynasty \u00b7 Class 3", tier: "Value", factor: 0.98, note: "Canadian-made architectural shingle" },
      { value: "IKO \u00b7 Nordic \u00b7 Class 4", label: "IKO \u00b7 Nordic \u00b7 Class 4", tier: "Standard", factor: 1.127, note: "Class 4 impact-resistant, polymer-modified" },
      { value: "GAF \u00b7 Timberline HDZ \u00b7 Class 3", label: "GAF \u00b7 Timberline HDZ \u00b7 Class 3", tier: "Standard", factor: 1.02, note: "Widely stocked architectural laminate" },
      { value: "GAF \u00b7 Timberline UHDZ \u00b7 Class 4", label: "GAF \u00b7 Timberline UHDZ \u00b7 Class 4", tier: "Premium", factor: 1.173, note: "Class 4 impact-resistant, thicker mat" },
      { value: "Owens Corning \u00b7 Duration \u00b7 Class 3", label: "Owens Corning \u00b7 Duration \u00b7 Class 3", tier: "Premium", factor: 1.09, note: "Premium architectural shingle" },
      { value: "Owens Corning \u00b7 Duration STORM \u00b7 Class 4", label: "Owens Corning \u00b7 Duration STORM \u00b7 Class 4", tier: "Premium", factor: 1.2535, note: "Class 4 impact-resistant, premium line" },
      { value: "Malarkey \u00b7 Highlander \u00b7 Class 3", label: "Malarkey \u00b7 Highlander \u00b7 Class 3", tier: "Premium", factor: 1.16, note: "Premium architectural shingle" },
      { value: "Malarkey \u00b7 Vista AR \u00b7 Class 4", label: "Malarkey \u00b7 Vista AR \u00b7 Class 4", tier: "Premium", factor: 1.334, note: "Class 4 impact-resistant, premium line" }
    ],
    metal: [
      { value: "Vicwest \u00b7 Prestige 24 ga Steel", label: "Vicwest \u00b7 Prestige 24 ga Steel", tier: "Standard", factor: 1.0, note: "Acheson, Alberta made; 3:12 minimum" },
      { value: "Vicwest \u00b7 Prestige 26 ga Steel", label: "Vicwest \u00b7 Prestige 26 ga Steel", tier: "Value", factor: 0.92, note: "Lighter gauge, lower panel cost" },
      { value: "Agway Metals \u00b7 AR-38 Standing Seam", label: "Agway Metals \u00b7 AR-38 Standing Seam", tier: "Standard", factor: 0.98, note: "24 ga; 1.5:12 minimum slope" },
      { value: "Agway Metals \u00b7 AR-50 Standing Seam", label: "Agway Metals \u00b7 AR-50 Standing Seam", tier: "Premium", factor: 1.08, note: "Low-slope profile; 0.5:12 minimum" },
      { value: "Pillars Metal \u00b7 FormaLoc 16", label: "Pillars Metal \u00b7 FormaLoc 16", tier: "Premium", factor: 1.12, note: "Calgary-made custom panel" },
      { value: "Westform \u00b7 Standing Seam", label: "Westform \u00b7 Standing Seam", tier: "Value", factor: 0.9, note: "Western Canadian value panel" }
    ],
    tile: [
      { value: "Ludowici \u00b7 Spanish 13 Barrel", label: "Ludowici \u00b7 Spanish 13 Barrel", tier: "Premium", factor: 1.25, note: "ASTM C1167 Grade 1; 900 lb/sq" },
      { value: "Ludowici \u00b7 Mission 14 Barrel", label: "Ludowici \u00b7 Mission 14 Barrel", tier: "Premium", factor: 1.3, note: "Heavier 1,250 lb/sq barrel" },
      { value: "Tejas Borja \u00b7 Clay Barrel", label: "Tejas Borja \u00b7 Clay Barrel", tier: "Standard", factor: 1.0, note: "Imported clay barrel tile" },
      { value: "US Tile \u00b7 Clay Tile (Westlake Royal)", label: "US Tile \u00b7 Clay Tile (Westlake Royal)", tier: "Standard", factor: 0.96, note: "Westlake Royal clay tile; confirm Alberta stock and frost grade", legacy: ["Westlake Royal \u00b7 Clay Tile"] },
      { value: "US Tile \u00b7 Clay Barrel (Westlake Royal)", label: "US Tile \u00b7 Clay Barrel (Westlake Royal)", tier: "Value", factor: 0.9, note: "Westlake Royal value clay barrel; confirm hail test", legacy: ["Boral \u00b7 Clay Barrel"] }
    ],
    slate: [
      { value: "Glendyne \u00b7 Natural Cleft Slate", label: "Glendyne \u00b7 Natural Cleft Slate", tier: "Standard", factor: 1.0, note: "Quebec quarry; freeze-thaw resistant" },
      { value: "North Country Slate \u00b7 Cleft Slate", label: "North Country Slate \u00b7 Cleft Slate", tier: "Premium", factor: 1.1, note: "Exclusive North American distributor for Glendyne slate" },
      { value: "Sheldon Slate \u00b7 Unfading Slate", label: "Sheldon Slate \u00b7 Unfading Slate", tier: "Premium", factor: 1.15, note: "Unfading black and blue-grey grades" },
      { value: "Buckingham Slate \u00b7 Cleft Slate", label: "Buckingham Slate \u00b7 Cleft Slate", tier: "Premium", factor: 1.2, note: "Premium unfading slate" }
    ],
    cedar: [
      { value: "Waldun \u00b7 Certi-Split Shake", label: "Waldun \u00b7 Certi-Split Shake", tier: "Premium", factor: 1.08, note: "BC mill; hand-split Certi-label shake" },
      { value: "Waldun \u00b7 Certi-Grade Shingle", label: "Waldun \u00b7 Certi-Grade Shingle", tier: "Value", factor: 0.92, note: "Sawn Certi-label shingle" },
      { value: "Cedar Shoppe \u00b7 Certi-Label Shake", label: "Cedar Shoppe \u00b7 Certi-Label Shake", tier: "Standard", factor: 1.0, note: "Retail cedar shakes; confirm freight" },
      { value: "Pacific Cedar \u00b7 Certi-Sawn Shake", label: "Pacific Cedar \u00b7 Certi-Sawn Shake", tier: "Standard", factor: 1.02, note: "Western Canadian cedar distributor" },
      { value: "West Coast Cedar \u00b7 Hand-Split Shake", label: "West Coast Cedar \u00b7 Hand-Split Shake", tier: "Premium", factor: 1.12, note: "Heavy hand-split shake" }
    ]
  };
  var ROOF_FINISHES = [
    { id: "charcoal", rank: 1, score: 9.4, family: "asphalt", label: "Charcoal architectural shingle", short: "Charcoal shingle", swatch: "#454b52", color: "#3b4148", capColor: "#262b31",
      tagline: "The balanced Alberta default: strong Class 4 brand choices at shingle cost.",
      detail: "Layered charcoal tabs with deep shadow lines. A neutral cover that hides dust well and suits most homes, from craftsman to modern.",
      bestFor: "Most pitched homes, hail-belt replacements and customers who want the best balance of upfront cost and insurance-friendly Class 4 options.",
      albertaFit: "Best all-round fit for Alberta. Choose a Class 4 line such as IKO Nordic, BP Vangard or Malarkey Vista AR for hail belt protection; keep ice and water at eaves and valleys, and ventilate the attic.",
      pros: ["Lowest installed cost of the 17 finishes", "Class 4 impact-resistant lines available in every major brand", "Fast repair, wide contractor base and easy resale"],
      cons: ["20 to 30 year realistic life, shorter under heavy hail and freeze-thaw", "Granule loss and wind-lifted tabs need inspection after storms", "Cold-weather install needs proper sealing and dry deck"],
      reason: "Ranks first because it delivers the lowest cost, ten Class 3 and Class 4 brand lines, fast Alberta supply and easy repairs. No other finish balances price, hail options and resale this well.",
      scores: { durability: 7.5, weather: 8.6, value: 10, maintenance: 8.8, looks: 8.8, install: 9.8 },
      pricing: { low: 450, typical: 650, high: 880, material: 170 }, rateFactor: 1.0,
      specs: { lifespan: "20 to 30 years", warranty: "25 to 30 yr limited material", weight: "200 to 260 lb/sq", pitch: "4:12 standard; 2:12 with special underlayment", fire: "Class A with approved assembly", hail: "Class 3 standard; Class 4 lines", wind: "Up to 210 km/h with rated fastening", maintenance: "Inspect after each hail or wind storm" },
      palette: [{ label: "Charcoal", value: "Charcoal", hex: "#454b52" }, { label: "Black", value: "Black", hex: "#24282d" }, { label: "Driftwood", value: "Driftwood", hex: "#847e74" }] },
    { id: "black", rank: 6, score: 8.4, family: "asphalt", label: "Black architectural shingle", short: "Black shingle", swatch: "#24282d", color: "#23272c", capColor: "#15181c",
      tagline: "Sharp modern black with the same value and Class 4 options as charcoal.",
      detail: "Deep black tabs with crisp shadow lines. Strong contrast on white, brick, cream stucco and natural wood trim.",
      bestFor: "Modern homes, farmhouse designs and buyers who want a crisp dark roof with shingle-level pricing.",
      albertaFit: "Works well in Alberta but darker colour runs warmer in summer and shows dust, pollen and roof chalk. Pick a Class 4 line for hail regions and keep snow guards off valleys.",
      pros: ["Bold, high-contrast curb appeal", "All major brands offer Class 4 black lines", "Same fast install and easy repair as charcoal"],
      cons: ["Shows dust and light stains sooner than mid-tones", "Higher surface heat in summer", "Needs good attic ventilation to avoid heat build-up"],
      reason: "Ranks sixth: strong looks and full Class 4 availability, but darker colour shows dust and runs warmer than charcoal or weathered grey.",
      scores: { durability: 7.5, weather: 8.4, value: 9.5, maintenance: 8.0, looks: 9.2, install: 9.8 },
      pricing: { low: 470, typical: 675, high: 910, material: 178 }, rateFactor: 1.03,
      specs: { lifespan: "20 to 30 years", warranty: "25 to 30 yr limited material", weight: "200 to 260 lb/sq", pitch: "4:12 standard; 2:12 with special underlayment", fire: "Class A with approved assembly", hail: "Class 3 standard; Class 4 lines", wind: "Up to 210 km/h with rated fastening", maintenance: "Inspect after storms; wash dust and pollen" },
      palette: [{ label: "Black", value: "Black", hex: "#24282d" }, { label: "Charcoal", value: "Charcoal", hex: "#454b52" }, { label: "Pewter", value: "Pewter", hex: "#6c7379" }] },
    { id: "weathered", rank: 3, score: 8.9, family: "asphalt", label: "Weathered grey architectural shingle", short: "Driftwood shingle", swatch: "#847e74", color: "#7a756c", capColor: "#5c574f",
      tagline: "Driftwood and heathered grey that hides dust and ages gracefully.",
      detail: "Mixed grey tabs that mimic aged cedar and soften bright sunlight. A calm mid-tone that works on almost any elevation.",
      bestFor: "Homeowners who want a softer natural look, busy streets with dust, and anyone who wants a shingle that hides granule loss.",
      albertaFit: "Excellent Alberta choice: mid-tone hides dust and pollen, forgives granule loss and stays cooler than black. Pair with Class 4 brand lines for hail belt protection.",
      pros: ["Heathered tone hides dust, pollen and light granule wear", "Class 4 lines available", "Natural look suits timber, stone and brick"],
      cons: ["Prefinished colour usually costs 5 to 10 percent more", "Some lots vary in tone between bundles", "Still a 20 to 30 year roof"],
      reason: "Ranks third: the best-looking asphalt option that still hides dust and wear, with a small colour premium and full Class 4 availability.",
      scores: { durability: 7.6, weather: 8.7, value: 9.1, maintenance: 8.5, looks: 9.3, install: 9.6 },
      pricing: { low: 490, typical: 710, high: 960, material: 188 }, rateFactor: 1.06,
      specs: { lifespan: "20 to 30 years", warranty: "25 to 30 yr limited material", weight: "200 to 260 lb/sq", pitch: "4:12 standard; 2:12 with special underlayment", fire: "Class A with approved assembly", hail: "Class 3 standard; Class 4 lines", wind: "Up to 210 km/h with rated fastening", maintenance: "Inspect after storms; yearly visual check" },
      palette: [{ label: "Driftwood", value: "Driftwood", hex: "#847e74" }, { label: "Pewter", value: "Pewter", hex: "#6c7379" }, { label: "Charcoal", value: "Charcoal", hex: "#454b52" }] },
    { id: "brown", rank: 9, score: 7.9, family: "asphalt", label: "Brown architectural shingle", short: "Bark brown shingle", swatch: "#6b4d39", color: "#5e4433", capColor: "#3e2a1f",
      tagline: "Warm bark-brown shingle that pairs with wood, brick and tan siding.",
      detail: "Warm brown layering that blends with natural siding, brick and timber trim. A traditional choice for older and craftsman homes.",
      bestFor: "Brick homes, cedar or tan siding and traditional streetscapes that need a warm roof tone.",
      albertaFit: "Solid Alberta performer. Mid-dark brown hides dust reasonably well, though south-facing slopes fade faster in strong UV. Choose Class 4 lines where hail is frequent.",
      pros: ["Warm colour suits brick and wood trim", "Good dust hiding for a darker tone", "Same low-cost install and repair as charcoal"],
      cons: ["Can look dated on modern white or grey homes", "Dark brown shows fading on south slopes", "No cost saving over charcoal"],
      reason: "Ranks ninth: dependable value and good looks on brick or wood homes, but less versatile than charcoal or weathered grey and prone to UV fade.",
      scores: { durability: 7.4, weather: 8.2, value: 9.2, maintenance: 8.2, looks: 8.2, install: 9.8 },
      pricing: { low: 450, typical: 650, high: 880, material: 170 }, rateFactor: 1.0,
      specs: { lifespan: "20 to 30 years", warranty: "25 to 30 yr limited material", weight: "200 to 260 lb/sq", pitch: "4:12 standard; 2:12 with special underlayment", fire: "Class A with approved assembly", hail: "Class 3 standard; Class 4 lines", wind: "Up to 210 km/h with rated fastening", maintenance: "Inspect after storms; check south slopes for fading" },
      palette: [{ label: "Bark brown", value: "Bark brown", hex: "#6b4d39" }, { label: "Charcoal", value: "Charcoal", hex: "#454b52" }, { label: "Driftwood", value: "Driftwood", hex: "#847e74" }] },
    { id: "pewter", rank: 11, score: 7.7, family: "asphalt", label: "Pewter architectural shingle", short: "Pewter shingle", swatch: "#6c7379", color: "#60676e", capColor: "#4b5258",
      tagline: "Cool grey slate-look shingle for modern and coastal-style homes.",
      detail: "A mid-tone grey with cool undertones. Gives a slate-inspired look at a fraction of slate's weight and cost.",
      bestFor: "Modern grey, blue-grey or white homes and buyers who want a slate look without structural upgrades.",
      albertaFit: "Good Alberta performer and lighter than black, so it stays cooler. Lighter grey can show algae streaks and rust stains; keep gutters and penetrations clean.",
      pros: ["Slate-like grey at shingle price", "Lighter colour stays cooler than charcoal or black", "Readily available from most brands"],
      cons: ["Shows stains and algae more than darker greys", "Cool tone clashes with some warm brick and wood palettes", "Still a 20 to 30 year covering"],
      reason: "Ranks eleventh: a stylish cool-grey option that stays cooler and looks like slate, but shows stains more and offers no durability gain over cheaper shingles.",
      scores: { durability: 7.4, weather: 8.2, value: 9.0, maintenance: 7.9, looks: 8.6, install: 9.8 },
      pricing: { low: 470, typical: 680, high: 915, material: 180 }, rateFactor: 1.04,
      specs: { lifespan: "20 to 30 years", warranty: "25 to 30 yr limited material", weight: "200 to 260 lb/sq", pitch: "4:12 standard; 2:12 with special underlayment", fire: "Class A with approved assembly", hail: "Class 3 standard; Class 4 lines", wind: "Up to 210 km/h with rated fastening", maintenance: "Inspect after storms; clean algae or rust stains" },
      palette: [{ label: "Pewter", value: "Pewter", hex: "#6c7379" }, { label: "Driftwood", value: "Driftwood", hex: "#847e74" }, { label: "Charcoal", value: "Charcoal", hex: "#454b52" }] },
    { id: "metal-silver", rank: 2, score: 9.1, family: "metal", label: "Galvalume standing seam metal", short: "Galvalume metal", swatch: "#c0c9ce", color: "#aab4ba", capColor: "#7b878f",
      tagline: "Bare Galvalume steel: 40 to 60 years, low upkeep and a bright modern roof.",
      detail: "Bright metallic silver-grey steel with raised standing seams and a reflective finish. No exposed fasteners through the roof field.",
      bestFor: "Long-term owners, modern and rural homes, and buildings that need low maintenance and easy snow shedding.",
      albertaFit: "Excellent Alberta life, but snow slides off in slabs: install snow guards above doors, walkways, decks and planting beds. Hail can dent panels; specify 24 ga and a tested clip system.",
      pros: ["40 to 60+ year service life with low routine upkeep", "Noncombustible metal and no field fasteners to leak", "Reflective Galvalume stays cooler than dark roofs"],
      cons: ["High upfront cost, about 2.5 times shingle", "Snow shedding hazard needs guards and planning", "Hail can dent and walking on pans is risky"],
      reason: "Ranks second: the longest practical life for the money, low maintenance and cool reflective finish, held back only by high upfront cost and snow-shedding design needs.",
      scores: { durability: 9.7, weather: 9.1, value: 7.6, maintenance: 9.6, looks: 8.9, install: 8.2 },
      pricing: { low: 1200, typical: 1650, high: 2350, material: 430 }, rateFactor: 2.55,
      specs: { lifespan: "40 to 60+ years", warranty: "30 to 50 yr finish and weather seal", weight: "110 to 160 lb/sq", pitch: "3:12 typical; some profiles to 0.5:12", fire: "Noncombustible; Class A assembly tested", hail: "Assembly-specific; steel can dent", wind: "Tested clip systems; engineer for site wind", maintenance: "Inspect seams, clips and sealant yearly" },
      palette: [{ label: "Galvalume", value: "Galvalume", hex: "#c0c9ce" }, { label: "Charcoal steel", value: "Charcoal steel", hex: "#485663" }, { label: "Forest green", value: "Forest green", hex: "#36584c" }] },
    { id: "metal-charcoal", rank: 5, score: 8.5, family: "metal", label: "Charcoal standing seam metal", short: "Charcoal metal", swatch: "#485663", color: "#39434d", capColor: "#26303a",
      tagline: "Low-sheen charcoal metal: long life with a clean modern silhouette.",
      detail: "Tall vertical ribs with a low-sheen charcoal coating and strong shadow lines. Hides road dust and blends with dark trim or brick.",
      bestFor: "Modern builds, farmhouse roofs, garages and long-term owners who want dark metal without glossy shine.",
      albertaFit: "Alberta-ready with 24 ga panels and snow guards. Dark painted steel runs warmer in sun and can show oil-canning on wide pans; buy a maker with tight tolerance and good colour warranty.",
      pros: ["40 to 60 year life and very low upkeep", "Low-sheen charcoal hides dust and looks sharp", "Painted steel resists chalking better than asphalt"],
      cons: ["About 2.7 times shingle cost", "Snow slides and needs guards", "Dark colour expands more; seams and clips must be detailed for thermal movement"],
      reason: "Ranks fifth: combines long life with excellent curb appeal and a low-sheen finish, but costs far more than shingle and needs careful dark-panel detailing.",
      scores: { durability: 9.6, weather: 9.0, value: 7.4, maintenance: 9.5, looks: 9.2, install: 8.2 },
      pricing: { low: 1250, typical: 1750, high: 2450, material: 480 }, rateFactor: 2.7,
      specs: { lifespan: "40 to 60+ years", warranty: "30 to 50 yr finish and weather seal", weight: "110 to 160 lb/sq", pitch: "3:12 typical; low-slope profiles available", fire: "Noncombustible; Class A assembly tested", hail: "Assembly-specific; steel can dent", wind: "Tested clip systems; engineer for site wind", maintenance: "Inspect seams, clips and paint yearly" },
      palette: [{ label: "Charcoal steel", value: "Charcoal steel", hex: "#485663" }, { label: "Galvalume", value: "Galvalume", hex: "#c0c9ce" }, { label: "Forest green", value: "Forest green", hex: "#36584c" }] },
    { id: "metal-copper", rank: 7, score: 8.2, family: "metal", label: "Copper-tone standing seam metal", short: "Copper-tone metal", swatch: "#c07853", color: "#b06a47", capColor: "#864c32",
      tagline: "Warm copper look on painted steel: striking, long-lived and lighter on the wallet than real copper.",
      detail: "Warm copper-tone painted steel with a soft metallic sheen and crisp raised seams. It is painted steel, not solid copper, so it prices and wears like steel.",
      bestFor: "Accent roofs, porches, bay roofs, Craftsman and Victorian homes where warm copper colour matters.",
      albertaFit: "Good Alberta performance with painted steel care. Copper-tone paint can chalk or fade on full southern exposure; clear coat care matters. Snow guards are still required.",
      pros: ["Distinctive copper look at painted-steel cost", "40 to 60 year steel panel life", "Low maintenance and easy snow shedding"],
      cons: ["Not real copper; colour can fade faster than metal", "Highest metal price for a paint finish", "Snow shedding and dent risk like other steel", "Touch-ups must match the baked colour"],
      reason: "Ranks seventh: a beautiful warm metal accent with long steel life, but the colour premium and fade risk keep it behind plain Galvalume and charcoal steel for whole roofs.",
      scores: { durability: 9.2, weather: 8.7, value: 7.0, maintenance: 9.2, looks: 9.5, install: 8.0 },
      pricing: { low: 1400, typical: 1950, high: 2700, material: 560 }, rateFactor: 3.0,
      specs: { lifespan: "40 to 60+ years", warranty: "30 to 45 yr paint and weather seal", weight: "110 to 160 lb/sq", pitch: "3:12 typical; some profiles to 0.5:12", fire: "Noncombustible; Class A assembly tested", hail: "Assembly-specific; steel can dent", wind: "Tested clip systems; engineer for site wind", maintenance: "Wash annually; check paint and snow guards" },
      palette: [{ label: "Copper-tone", value: "Copper-tone", hex: "#c07853" }, { label: "Charcoal steel", value: "Charcoal steel", hex: "#485663" }, { label: "Galvalume", value: "Galvalume", hex: "#c0c9ce" }] },
    { id: "metal-green", rank: 10, score: 7.8, family: "metal", label: "Forest green standing seam metal", short: "Forest green metal", swatch: "#36584c", color: "#2e493f", capColor: "#1f332c",
      tagline: "Deep forest green steel for country homes, barns and wooded lots.",
      detail: "Deep forest green painted steel with tall seams. A quiet traditional colour that sits well against trees and natural siding.",
      bestFor: "Country homes, barns, garages and wooded properties that want a traditional colour with metal durability.",
      albertaFit: "Works well in Alberta with 24 ga panels and guards for snow slide. Dark green paint shows fading and scratches more than light colours; choose a proven PVDF finish.",
      pros: ["Long metal life with classic country colour", "Hides dust and pollen better than light metal", "Low routine maintenance"],
      cons: ["Special-order colour can add lead time and cost", "Dark paint fades sooner on hot south slopes", "Snow shedding and dent risk"],
      reason: "Ranks tenth: durable and attractive on rural and wooded lots, but cost, special-order availability and dark-paint fade keep it mid-table.",
      scores: { durability: 9.5, weather: 8.8, value: 7.2, maintenance: 9.3, looks: 8.6, install: 8.1 },
      pricing: { low: 1320, typical: 1830, high: 2550, material: 510 }, rateFactor: 2.82,
      specs: { lifespan: "40 to 60+ years", warranty: "30 to 50 yr finish and weather seal", weight: "110 to 160 lb/sq", pitch: "3:12 typical; low-slope profiles available", fire: "Noncombustible; Class A assembly tested", hail: "Assembly-specific; steel can dent", wind: "Tested clip systems; engineer for site wind", maintenance: "Inspect paint, seams and snow guards yearly" },
      palette: [{ label: "Forest green", value: "Forest green", hex: "#36584c" }, { label: "Charcoal steel", value: "Charcoal steel", hex: "#485663" }, { label: "Galvalume", value: "Galvalume", hex: "#c0c9ce" }] },
    { id: "tile-terracotta", rank: 16, score: 6.7, family: "tile", label: "Terracotta clay barrel tile", short: "Terracotta tile", swatch: "#c25f36", color: "#b3552f", capColor: "#883f21",
      tagline: "Classic Mediterranean clay barrel with 50 to 100 year tile life.",
      detail: "Curved terracotta barrels with warm orange-red colour and deep row shadows. Colour runs through the clay body, so chips do not expose a bare substrate.",
      bestFor: "Mediterranean, Spanish and Tuscan designs, and owners who value authentic clay over hail resistance.",
      albertaFit: "Use only ASTM C1167 Grade 1 frost-resistant tile. Alberta hail can crack barrel tile and freeze-thaw punishes weak clay. Heavy at 900 to 1,350 lb/sq: engineer the framing and use mechanical fastening plus battens.",
      pros: ["Tile can last 50 to 100+ years", "Class A fire rating and colour through the body", "Unmistakable Mediterranean character"],
      cons: ["Brittle under large Alberta hail", "Very heavy; framing upgrade often needed", "Underlayment needs renewal before the tile does"],
      reason: "Ranks sixteenth: beautiful and long-lived tile, but hail fragility, structural weight and high cost make it a hard fit for most Alberta roofs.",
      scores: { durability: 8.6, weather: 5.6, value: 5.2, maintenance: 7.0, looks: 9.4, install: 4.8 },
      pricing: { low: 1200, typical: 1850, high: 3900, material: 980 }, rateFactor: 3.0,
      specs: { lifespan: "50 to 100+ years (tile); underlayment 25 to 35 yr", warranty: "Up to 75 yr clay tile", weight: "900 to 1,350 lb/sq", pitch: "4:12 typical barrel; some 5:12", fire: "Class A", hail: "Product-specific; often Class 2; thicker tile can reach Class 3 or 4", wind: "Mechanical fastening; tested assemblies available", maintenance: "Inspect and replace cracked tiles after hail" },
      palette: [{ label: "Terracotta", value: "Terracotta", hex: "#c25f36" }, { label: "Sand clay", value: "Sand clay", hex: "#cfa77a" }, { label: "Graphite clay", value: "Graphite clay", hex: "#55595d" }] },
    { id: "tile-sand", rank: 15, score: 6.9, family: "tile", label: "Sand clay barrel tile", short: "Sand clay tile", swatch: "#cfa77a", color: "#c39a6d", capColor: "#987650",
      tagline: "Buff sand clay barrels for light, warm Spanish-style roofs.",
      detail: "Soft sand-coloured clay barrels. Light, warm and well suited to Spanish, Tuscan and desert-style homes. Clay body colour resists fading.",
      bestFor: "Light stucco homes, Spanish or Tuscan styles and hot sunny courtyards.",
      albertaFit: "Same Alberta cautions as terracotta: insist on Grade 1 frost-resistant tile, engineer for 900+ lb/sq and expect hail cracks. Lighter colour hides dust less than terracotta.",
      pros: ["Reflects heat better than dark tile", "Natural clay colour will not fade", "Long tile life with Class A fire rating"],
      cons: ["Shows dust and staining on light faces", "Hail and freeze-thaw risk", "Heavy framing and specialist labour"],
      reason: "Ranks fifteenth: slightly better heat reflection and softer colour than terracotta, but the same hail, weight and cost barriers hold it back.",
      scores: { durability: 8.5, weather: 5.7, value: 5.2, maintenance: 6.9, looks: 8.9, install: 4.7 },
      pricing: { low: 1200, typical: 1820, high: 3800, material: 960 }, rateFactor: 2.95,
      specs: { lifespan: "50 to 100+ years (tile); underlayment 25 to 35 yr", warranty: "Up to 75 yr clay tile", weight: "900 to 1,350 lb/sq", pitch: "4:12 typical barrel; some 5:12", fire: "Class A", hail: "Product-specific; often Class 2; thicker tile can reach Class 3 or 4", wind: "Mechanical fastening; tested assemblies available", maintenance: "Inspect after hail; wash dust from light faces" },
      palette: [{ label: "Sand clay", value: "Sand clay", hex: "#cfa77a" }, { label: "Terracotta", value: "Terracotta", hex: "#c25f36" }, { label: "Graphite clay", value: "Graphite clay", hex: "#55595d" }] },
    { id: "tile-graphite", rank: 17, score: 6.5, family: "tile", label: "Graphite glazed clay barrel tile", short: "Graphite clay tile", swatch: "#55595d", color: "#464a4d", capColor: "#2f3235",
      tagline: "Dark glazed clay barrels for a crisp modern Mediterranean look.",
      detail: "Dark graphite clay with a slight glaze. Traditional barrel shape in a modern dark colour that reads almost slate at a distance.",
      bestFor: "Modern homes and villas where the shape of clay tile meets a dark contemporary colour.",
      albertaFit: "Toughest sell in Alberta: glaze can craze in freeze-thaw, dark surface absorbs heat and hail can chip or crack tile. Confirm frost grade, hail test and glaze warranty in writing.",
      pros: ["Distinctive dark modern clay look", "Glazed surface sheds dirt better than unglazed tile", "Class A fire and long tile life"],
      cons: ["Highest clay price band", "Glaze craze and freeze-thaw risk", "Hail chips are hard to match"],
      reason: "Ranks seventeenth: the most expensive clay variant with the most freeze-thaw and hail exposure, so it is hard to justify in Alberta over slate-look shingle or metal.",
      scores: { durability: 8.0, weather: 4.9, value: 4.4, maintenance: 6.5, looks: 8.8, install: 4.5 },
      pricing: { low: 1400, typical: 2100, high: 4200, material: 1150 }, rateFactor: 3.4,
      specs: { lifespan: "50 to 100+ years (tile); underlayment 25 to 35 yr", warranty: "Up to 75 yr tile; check glaze coverage", weight: "900 to 1,350 lb/sq", pitch: "4:12 typical barrel; some 5:12", fire: "Class A", hail: "Product-specific; confirm test report", wind: "Mechanical fastening; tested assemblies available", maintenance: "Inspect glaze, cracks and flashing after freeze and hail" },
      palette: [{ label: "Graphite clay", value: "Graphite clay", hex: "#55595d" }, { label: "Terracotta", value: "Terracotta", hex: "#c25f36" }, { label: "Sand clay", value: "Sand clay", hex: "#cfa77a" }] },
    { id: "slate", rank: 4, score: 8.7, family: "slate", label: "Natural blue-grey slate", short: "Natural slate", swatch: "#56636f", color: "#4c5965", capColor: "#333e47",
      tagline: "Stone slate that can outlast the house and shrugs off Alberta freeze-thaw.",
      detail: "Staggered natural stone pieces with fine riven texture and subtle blue-grey colour drift. Cleft slate is dimensionally stable and noncombustible.",
      bestFor: "Heritage and premium homes, long-term owners and steep roofs where 75 to 100+ year life justifies the cost.",
      albertaFit: "Excellent freeze-thaw resistance when using tested North American slate such as Glendyne. Very heavy (650 to 1,000+ lb/sq): engineer framing, use copper or compatible nails, and accept hail can crack thin pieces.",
      pros: ["75 to 100+ year natural stone life", "Noncombustible and freeze-thaw resistant", "Premium heritage look that lifts resale"],
      cons: ["Very heavy; structural review often needed", "High material and specialist labour cost", "Hail can crack slate; repairs need matching stone"],
      reason: "Ranks fourth: unmatched natural life and freeze-thaw performance in Alberta, held back by weight, specialist cost and hail cracking.",
      scores: { durability: 9.8, weather: 8.7, value: 6.7, maintenance: 9.0, looks: 9.5, install: 7.0 },
      pricing: { low: 1550, typical: 2450, high: 5200, material: 1350 }, rateFactor: 4.0,
      specs: { lifespan: "75 to 100+ years", warranty: "Up to 75 yr quarry guarantee on tested slate", weight: "650 to 1,800 lb/sq (thickness dependent)", pitch: "4:12 minimum; more headlap below 8:12", fire: "Noncombustible stone; assembly tested", hail: "Can crack thin slate; thicker grades better", wind: "Mechanical fastening and engineered assembly", maintenance: "Inspect after hail; maintain flashings and snow guards" },
      palette: [{ label: "Natural slate", value: "Natural slate", hex: "#56636f" }, { label: "Blue-black", value: "Blue-black", hex: "#4a6079" }, { label: "Mixed slate", value: "Mixed slate", hex: "#67646b" }] },
    { id: "slate-blue", rank: 12, score: 7.5, family: "slate", label: "Blue-black natural slate", short: "Blue-black slate", swatch: "#4a6079", color: "#40546a", capColor: "#2d3c4c",
      tagline: "Deep blue-black slate with crisp edges and a cool sheen.",
      detail: "Deeper blue-black slate with crisp square edges and a low, cool sheen. A formal, architectural stone look for steep roofs and mansards.",
      bestFor: "Formal homes, mansard roofs and buyers who want a darker, cleaner slate look than mixed stone.",
      albertaFit: "Strong freeze-thaw stone performance but same weight, cost and hail concerns as natural slate. Dark blue-black hides weathering well yet shows dust and efflorescence on dry days.",
      pros: ["Very long life and noncombustible", "Deep uniform colour with crisp edges", "Strong heritage and luxury resale"],
      cons: ["Heavier and pricier than standard slate", "Hail can chip or crack edges", "Needs compatible copper nails and flashing"],
      reason: "Ranks twelfth: handsome and durable, but a higher price and narrower colour appeal than natural blue-grey slate keep it mid-table.",
      scores: { durability: 9.7, weather: 8.6, value: 6.0, maintenance: 8.9, looks: 8.9, install: 6.7 },
      pricing: { low: 1650, typical: 2550, high: 5400, material: 1420 }, rateFactor: 4.15,
      specs: { lifespan: "75 to 100+ years", warranty: "Up to 75 yr quarry guarantee on tested slate", weight: "700 to 1,800 lb/sq", pitch: "4:12 minimum; more headlap below 8:12", fire: "Noncombustible stone; assembly tested", hail: "Can crack; thicker grades better", wind: "Mechanical fastening and engineered assembly", maintenance: "Inspect after hail; wash efflorescence" },
      palette: [{ label: "Blue-black", value: "Blue-black", hex: "#4a6079" }, { label: "Natural slate", value: "Natural slate", hex: "#56636f" }, { label: "Mixed slate", value: "Mixed slate", hex: "#67646b" }] },
    { id: "slate-multi", rank: 13, score: 7.3, family: "slate", label: "Multi-colour natural slate", short: "Mixed slate", swatch: "#67646b", color: "#5a5a63", capColor: "#42424a",
      tagline: "Unfading purple, green and grey pieces for a hand-laid heritage roof.",
      detail: "A soft mix of purple, green and grey stone pieces for an older, hand-laid look. Each piece carries its own natural colour variation.",
      bestFor: "Heritage restorations and period homes that want a hand-laid multi-tone stone roof.",
      albertaFit: "Durable stone for Alberta freeze-thaw when properly graded, but mixed colours make matching replacement pieces harder after hail. Heavy framing review and specialist install still apply.",
      pros: ["Unique natural colour variation", "75 to 100+ year stone life", "Noncombustible and repairable piece by piece"],
      cons: ["Hard to match colours for future repairs", "High cost and heavy framing", "Hail can crack individual slates"],
      reason: "Ranks thirteenth: charming and durable but the hardest slate to colour-match after damage and the priciest stone option.",
      scores: { durability: 9.6, weather: 8.4, value: 5.6, maintenance: 8.5, looks: 8.8, install: 6.4 },
      pricing: { low: 1750, typical: 2700, high: 5600, material: 1500 }, rateFactor: 4.4,
      specs: { lifespan: "75 to 100+ years", warranty: "Up to 75 yr quarry guarantee on tested slate", weight: "700 to 1,800 lb/sq", pitch: "4:12 minimum; more headlap below 8:12", fire: "Noncombustible stone; assembly tested", hail: "Can crack; thicker grades better", wind: "Mechanical fastening and engineered assembly", maintenance: "Inspect after hail; keep spare matching pieces" },
      palette: [{ label: "Mixed slate", value: "Mixed slate", hex: "#67646b" }, { label: "Natural slate", value: "Natural slate", hex: "#56636f" }, { label: "Blue-black", value: "Blue-black", hex: "#4a6079" }] },
    { id: "cedar", rank: 8, score: 8.0, family: "cedar", label: "Natural cedar shake", short: "Natural cedar", swatch: "#9a7150", color: "#8b6343", capColor: "#684930",
      tagline: "Hand-split cedar with warm grain, hail resilience and individual repairs.",
      detail: "Hand-split shakes with warm honey-brown grain and deep shadow gaps. Cedar adds natural insulation and weathers to silver-grey over time.",
      bestFor: "Craftsman, cottage and lodge-style homes, and owners who value natural wood and piece-by-piece repair.",
      albertaFit: "Cedar handles hail reasonably well in many grades and Alberta's dry air slows rot, but untreated cedar has no fire rating. Specify pressure-treated Certi-Guard for a tested assembly; control moss, snow and woodpeckers.",
      pros: ["Natural look and good hail resilience", "Can repair individual shakes", "Better insulation value than thin coverings"],
      cons: ["Untreated cedar is unrated for fire; treatment costs extra", "Cups, splits, moss and woodpeckers need attention", "30 to 40 year life with more upkeep than shingle"],
      reason: "Ranks eighth: good hail behaviour, repairability and strong natural charm, but fire treatment requirements and higher upkeep keep it out of the top five.",
      scores: { durability: 7.8, weather: 7.7, value: 7.6, maintenance: 7.0, looks: 9.1, install: 8.0 },
      pricing: { low: 1150, typical: 1600, high: 2400, material: 650 }, rateFactor: 2.5,
      specs: { lifespan: "30 to 40 years average", warranty: "20 to 30 yr material; treatment dependent", weight: "400 lb/sq dry, up to 640 wet", pitch: "4:12 for shakes; 3:12 for shingles", fire: "Untreated unrated; Certi-Guard needed for Class A/B/C", hail: "Good in many grades; product-specific", wind: "High wind ratings on tested shake assemblies", maintenance: "Clear needles; treat moss; inspect after storms" },
      palette: [{ label: "Natural cedar", value: "Natural cedar", hex: "#9a7150" }, { label: "Weathered cedar", value: "Weathered cedar", hex: "#8a8478" }, { label: "Cedar brown", value: "Cedar brown", hex: "#6b4d39" }] },
    { id: "cedar-grey", rank: 14, score: 7.1, family: "cedar", label: "Weathered cedar shake", short: "Weathered cedar", swatch: "#8a8478", color: "#77736b", capColor: "#5a564f",
      tagline: "Pre-aged silver-grey cedar for an established cottage look.",
      detail: "Grey weathered shakes that give a soft, aged silver tone from day one. Suits coastal, lake and older cottage designs without waiting years for natural weathering.",
      bestFor: "Cottages, lake homes and heritage-style builds that want an aged grey wood roof from day one.",
      albertaFit: "Same Alberta fire and maintenance rules as natural cedar: use treated Certi-Guard and keep moss and needles clear. Grey shakes show dark water streaks and organic growth readily.",
      pros: ["Instant weathered cottage character", "Good hail performance in many grades", "Repairable shake by shake"],
      cons: ["Shows water streaks and moss more than warm cedar", "Usually pre-aged or stained, adding cost", "Needs fire treatment for rated assemblies"],
      reason: "Ranks fourteenth: lovely aged look but higher cost, visible streaking and the same fire-treatment and upkeep burden as natural cedar.",
      scores: { durability: 7.6, weather: 7.4, value: 7.0, maintenance: 6.7, looks: 8.6, install: 7.8 },
      pricing: { low: 1220, typical: 1700, high: 2550, material: 700 }, rateFactor: 2.65,
      specs: { lifespan: "30 to 40 years average", warranty: "20 to 30 yr material; treatment dependent", weight: "400 lb/sq dry, up to 640 wet", pitch: "4:12 for shakes; 3:12 for shingles", fire: "Untreated unrated; Certi-Guard needed for Class A/B/C", hail: "Good in many grades; product-specific", wind: "High wind ratings on tested shake assemblies", maintenance: "Clear needles; treat moss; inspect for streaking" },
      palette: [{ label: "Weathered cedar", value: "Weathered cedar", hex: "#8a8478" }, { label: "Natural cedar", value: "Natural cedar", hex: "#9a7150" }, { label: "Cedar brown", value: "Cedar brown", hex: "#6b4d39" }] }
  ];
  var ROOF_FINISH_NOTES = {
    source: "Alberta 2026 planning ranges, installed per square (100 sq ft), before GST. Figures combine 2026 Alberta and Canadian cost guides; material-only bands are covering only. Confirm with itemized local quotes. Impact classes are laboratory ratings (UL 2218), not a guarantee against hail damage, and many shingle warranties exclude hail; warranty terms vary by product.",
    rates: "City base rates follow the app's Alberta shingle table and are scaled by each finish factor. Finish factors cover extra labour, batten or deck upgrades, fixings and waste typical of that system."
  };
  var roofFinishSlug = (id) => String(id || "finish").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  var roofFinishList = () => ROOF_FINISHES.slice().sort((a, b) => a.rank - b.rank);
  var roofFinishInfo = (id) => ROOF_FINISHES.find((f) => f.id === id) || ROOF_FINISHES[0];
  var roofFinishBrandList = (finishId) => ROOF_FINISH_BRANDS[roofFinishInfo(finishId).family] || ROOF_FINISH_BRANDS.asphalt;
  var roofFinishDefaultBrand = (finishId) => roofFinishBrandList(finishId)[0].value;
  var roofFinishBrandFactor = (product) => {
    const key = String(product || "");
    for (const list of Object.values(ROOF_FINISH_BRANDS)) {
      const hit = list.find((b) => b.value === key || (Array.isArray(b.legacy) && b.legacy.includes(key)));
      if (hit) return hit.factor;
    }
    return null;
  };
  var roofFinishForProduct = (product) => {
    const key = String(product || "");
    if (ROOF_FINISHES.some((f) => f.id === key)) return roofFinishInfo(key);
    for (const f of ROOF_FINISHES) {
      if (f.family !== "asphalt" && roofFinishBrandList(f.id).some((b) => b.value === key || (Array.isArray(b.legacy) && b.legacy.includes(key)))) return f;
    }
    return roofFinishInfo("charcoal");
  };
  var roofFinishOfJob = (job) => {
    if (job && ROOF_FINISHES.some((f) => f.id === job.finish)) return roofFinishInfo(job.finish);
    return roofFinishForProduct(job && job.product);
  };
  var roofFinishRateFactor = (finishId) => roofFinishInfo(finishId).rateFactor;
  var roofFinishOptions = () => roofFinishList().map((f) => ({
    value: f.id,
    label: `#${f.rank} \u00b7 ${f.label} \u00b7 ${f.score.toFixed(1)}/10`,
    group: ROOF_FINISH_FAMILIES[f.family].label,
    note: `${f.pricing.typical} /sq typical \u00b7 ${f.specs.lifespan} \u00b7 ${f.specs.hail}`
  }));
  var roofFinishBrandOptions = (finishId) => roofFinishBrandList(finishId).map((b) => ({
    value: b.value, label: b.label, group: ROOF_FINISH_FAMILIES[roofFinishInfo(finishId).family].group, note: `${b.tier} \u00b7 ${b.note}`
  }));
  var roofFinishCost = (finishId, squares, areaWastePct = 0) => {
    const f = roofFinishInfo(finishId);
    const sq = Math.max(0, Number(squares) || 0);
    const waste = 1 + Math.max(0, Number(areaWastePct) || 0) / 100;
    const low = Math.round(f.pricing.low * sq);
    const typical = Math.round(f.pricing.typical * sq);
    const high = Math.round(f.pricing.high * sq);
    const material = Math.round(f.pricing.material * sq * waste);
    return { finish: f, squares: sq, low, typical, high, material, labour: Math.max(0, typical - material), perSquare: f.pricing.typical, wastePct: Number(areaWastePct) || 0 };
  };
  var roofFinishPdfLinks = (finishId) => {
    const f = roofFinishInfo(finishId);
    const base = `/files/roof-finish-books/${String(f.rank).padStart(2, "0")}-${roofFinishSlug(f.id)}`;
    return { book: `${base}-book.pdf`, install: `${base}-install.pdf`, combined: "/files/how-to-install-17-roof-finishes.pdf" };
  };
  var ROOF_FINISH_COMBINED_PDF = "/files/how-to-install-17-roof-finishes.pdf";
  var roofFinishGuide = (finishId) => ROOF_FINISH_GUIDES[roofFinishInfo(finishId).family];
  var roofFinishInstallSteps = (finishId) => {
    const f = roofFinishInfo(finishId);
    return ROOF_FINISH_GUIDES[f.family].installSteps.map((s, i) => ({ n: i + 1, t: s.t, d: s.d, check: s.check }));
  };
  var roofFinishPalette = (product) => {
    const f = roofFinishForProduct(product);
    return f.palette && f.palette.length ? f.palette : null;
  };
