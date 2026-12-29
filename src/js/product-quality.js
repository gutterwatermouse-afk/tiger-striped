  // files/js/product-quality.js
  var SHINGLE_REVIEWS = [
    {
      id: "malarkey-vista",
      brand: "Malarkey",
      line: "Vista AR",
      label: "Malarkey \xB7 Vista AR",
      cls: 4,
      score: 92,
      weightLbsPerSquare: 240,
      membrane: "NEX rubberised (SBS) asphalt",
      windMph: 130,
      warranty: "50-year limited, Emerald Pro system warranty with a certified contractor",
      algae: "Scotchgard algae-resistant granules",
      summary: "The best all-round architectural shingle in this catalogue for an Alberta roof. Rubberised asphalt keeps it flexible at -20 \xB0C, Class 4 impact rating, heavy mat, and the Emerald Pro system warranty is one of the few that actually covers workmanship.",
      strengths: [
        "Class 4 impact rating \u2014 the hail claim argument, not just marketing",
        "SBS / rubberised asphalt bends instead of cracking through freeze-thaw cycles",
        "Heaviest mat of the ten lines here, so deeper shadow lines and better tear strength",
        "Scotchgard algae protection is standard, not an upsell",
        "130 mph limited wind warranty when nailed to spec",
        "Emerald Pro adds workmanship cover, which is where real claims come from"
      ],
      watchouts: [
        "Costs the most per bundle of the approved list, so it usually wins on premium and insurance-restoration jobs, not price-shopped ones",
        "Fewer certified installers than GAF or Owens Corning in most Alberta towns",
        "Colour selection is narrower than Timberline"
      ],
      bestFor: "Hail-belt homes, insurance restorations, and any roof the owner intends to keep for 25+ years."
    },
    {
      id: "gaf-uhdz",
      brand: "GAF",
      line: "Timberline UHDZ",
      label: "GAF \xB7 Timberline UHDZ",
      cls: 4,
      score: 89,
      weightLbsPerSquare: 235,
      membrane: "SBS-modified asphalt with LayerLock technology",
      windMph: 130,
      warranty: "50-year limited, Golden Pledge system warranty with a GAF Master Elite contractor",
      algae: "StainGuard Plus",
      summary: "GAF's premium line and the closest rival to Vista. Heavier than HDZ, Class 4 rated, and paired with the Golden Pledge warranty it is the strongest warranty package most homeowners will ever be offered \u2014 but only through a Master Elite installer.",
      strengths: [
        "Class 4 impact rating with a genuinely heavier mat than HDZ",
        "LayerLock nail line makes correct nailing easier to inspect and harder to get wrong",
        "Golden Pledge covers material and labour for 25 years on top of the 50-year material term",
        "Widest colour range of any line here, and the best yard availability in Alberta",
        "Strongest contractor network in the province"
      ],
      watchouts: [
        "The headline warranty only exists with a Master Elite installer \u2014 a standard GAF installer gives you material-only cover",
        "Premium price, close to Vista",
        "Some colours read darker than the sample board in flat Alberta light"
      ],
      bestFor: "Homeowners who want the strongest paper trail and the easiest warranty claim process."
    },
    {
      id: "oc-storm",
      brand: "Owens Corning",
      line: "Duration STORM",
      label: "Owens Corning \xB7 Duration STORM",
      cls: 4,
      score: 87,
      weightLbsPerSquare: 230,
      membrane: "SBS-modified asphalt with SureNail fabric strip",
      windMph: 130,
      warranty: "50-year limited, Platinum Protection system warranty with a Preferred contractor",
      algae: "StreakGuard",
      summary: "The impact version of Duration and the most installer-friendly premium shingle. The SureNail woven strip in the nailing zone is the best anti-miss-nail design on the market, which matters more on a windy prairie roof than most homeowners realise.",
      strengths: [
        "Class 4 impact rating",
        "SureNail strip gives a visible, reinforced target for every nail \u2014 fewer blown-off roofs from bad nailing",
        "Platinum Protection covers material and labour through a Preferred contractor",
        "Excellent wind performance in real storm testing",
        "Good availability through Alberta building suppliers"
      ],
      watchouts: [
        "Slightly less heavy than Vista or UHDZ",
        "Platinum warranty requires a Preferred contractor and registration inside 60 days",
        "Fewer colour choices than Timberline"
      ],
      bestFor: "Exposed sites, acreages and anywhere wind-driven rain and lift are the main worry."
    },
    {
      id: "iko-nordic",
      brand: "IKO",
      line: "Nordic",
      label: "IKO \xB7 Nordic",
      cls: 4,
      score: 80,
      weightLbsPerSquare: 225,
      membrane: "SBS-modified asphalt with ArmourZone nail strip",
      windMph: 130,
      warranty: "50-year limited, Iron Clad system warranty with an IKO certified contractor",
      algae: "Optional algae-resistant granules",
      summary: "IKO's Class 4 line and the value pick of the impact group. It gives you a hail rating and a 130 mph wind warranty at a price closer to Class 3 products, with the trade-off being a lighter mat and a thinner certified-contractor network.",
      strengths: [
        "Class 4 impact rating for near-Class-3 money",
        "ArmourZone reinforced nailing strip",
        "130 mph limited wind warranty",
        "FastLock sealant line seals down quickly in warm weather",
        "Solid choice for rentals and builder-grade portfolios that still want hail cover"
      ],
      watchouts: [
        "Lighter than the top three, so shadow lines are shallower",
        "Algae resistance is an option, not standard",
        "IKO's warranty administration is slower than GAF's or Owens Corning's in this market",
        "Certified installer coverage is patchy outside the big cities"
      ],
      bestFor: "Budget-conscious hail cover \u2014 landlords, spec homes, and insurance jobs with a fixed scope."
    },
    {
      id: "bp-vangard",
      brand: "BP",
      line: "Vangard 42 IR",
      label: "BP \xB7 Vangard 42 IR",
      cls: 4,
      score: 77,
      weightLbsPerSquare: 220,
      membrane: "SBS-modified asphalt with a woven fibreglass core",
      windMph: 130,
      warranty: "50-year limited, BP system warranty with a Master Roofer",
      algae: "Standard on IR lines",
      summary: "BP's impact line. A legitimate Class 4 product with a good wind rating, held back by lighter weight and a smaller certified network in Western Canada. Good product, thin support.",
      strengths: [
        "Class 4 impact rating",
        "130 mph limited wind warranty",
        "The 42 inch width cuts waste on wide, simple gable roofs",
        "Competitive price against IKO Nordic"
      ],
      watchouts: [
        "Lighter mat than the premium three",
        "Fewer BP-certified roofers in Alberta, so the system warranty is harder to obtain",
        "Colour and yard availability vary by region",
        "BP's brand presence here is smaller, which can slow a claim"
      ],
      bestFor: "Wide, simple roofs where the 42 inch format genuinely cuts waste and the price gap matters."
    },
    {
      id: "gaf-hdz",
      brand: "GAF",
      line: "Timberline HDZ",
      label: "GAF \xB7 Timberline HDZ",
      cls: 3,
      score: 74,
      weightLbsPerSquare: 208,
      membrane: "Standard oxidised asphalt with LayerLock",
      windMph: 130,
      warranty: "50-year limited, Golden Pledge available with Master Elite",
      algae: "StainGuard Plus",
      summary: "The best-selling shingle in North America and the safest default. Not impact rated, so it is the wrong choice for a hail claim, but as a general replacement it is well made, universally available and easy to warrant.",
      strengths: [
        "Available everywhere in Alberta, in every colour, same day",
        "LayerLock nail line and good granule coverage",
        "StainGuard Plus algae resistance is standard",
        "Huge certified installer network, which is what makes a warranty usable",
        "Best resale recognition of any shingle"
      ],
      watchouts: [
        "Class 3 only \u2014 no hail rating",
        "Standard oxidised asphalt stiffens in deep cold faster than SBS products",
        "The 50-year number is material-only unless it is a Golden Pledge job"
      ],
      bestFor: "Non-hail replacements, rentals, and any roof where availability today beats a better spec tomorrow."
    },
    {
      id: "oc-duration",
      brand: "Owens Corning",
      line: "Duration",
      label: "Owens Corning \xB7 Duration",
      cls: 3,
      score: 72,
      weightLbsPerSquare: 205,
      membrane: "Standard oxidised asphalt with SureNail strip",
      windMph: 130,
      warranty: "50-year limited, Platinum Protection available with a Preferred contractor",
      algae: "StreakGuard",
      summary: "The workhorse Owens Corning line and the best-nailing Class 3 shingle you can buy. If the roof is not in hail country, SureNail plus a Preferred contractor is a very defensible spec.",
      strengths: [
        "SureNail nailing strip is the best in the Class 3 group",
        "130 mph wind rating",
        "StreakGuard algae resistance standard",
        "Excellent warranty support when registered properly"
      ],
      watchouts: [
        "Class 3 only",
        "Lighter than the premium lines",
        "Slightly narrower colour range than GAF"
      ],
      bestFor: "Wind-exposed roofs outside the hail belt, and anyone who values a nailing system they can inspect."
    },
    {
      id: "malarkey-highlander",
      brand: "Malarkey",
      line: "Highlander",
      label: "Malarkey \xB7 Highlander",
      cls: 3,
      score: 70,
      weightLbsPerSquare: 205,
      membrane: "NEX rubberised (SBS) asphalt",
      windMph: 110,
      warranty: "50-year limited, Emerald Pro available with a certified contractor",
      algae: "Scotchgard optional",
      summary: "The value end of Malarkey, and the only Class 3 line here with rubberised asphalt. In cold weather it handles better than any other Class 3 shingle, but it gives up the hail rating and 20 mph of wind warranty.",
      strengths: [
        "SBS rubberised asphalt at a Class 3 price \u2014 the best cold-weather flexibility in its class",
        "Seals down at lower temperatures than oxidised products",
        "Malarkey's Emerald Pro system warranty is available if the installer is certified"
      ],
      watchouts: [
        "Class 3 only",
        "110 mph wind warranty, the lowest in this catalogue",
        "Algae resistance is optional",
        "Fewer colours and thinner local stock"
      ],
      bestFor: "Cold-climate roofs on a budget where hail cover is not the priority."
    },
    {
      id: "iko-dynasty",
      brand: "IKO",
      line: "Dynasty",
      label: "IKO \xB7 Dynasty",
      cls: 3,
      score: 67,
      weightLbsPerSquare: 200,
      membrane: "Standard oxidised asphalt with ArmourZone",
      windMph: 130,
      warranty: "50-year limited, Iron Clad available",
      algae: "Optional",
      summary: "A solid mid-market shingle with a good nailing strip and a 130 mph wind rating. Nothing wrong with it; nothing that makes it the best choice either.",
      strengths: [
        "130 mph wind rating at a low price",
        "ArmourZone nail strip",
        "Wide distribution in Western Canada"
      ],
      watchouts: [
        "Class 3 only",
        "Lightest mat in the catalogue at 200 lb/sq",
        "Algae resistance optional",
        "Warranty claims process is slower than the big two"
      ],
      bestFor: "Price-driven replacements where the roof is simple and hail is not a factor."
    },
    {
      id: "bp-mystique",
      brand: "BP",
      line: "Mystique 42",
      label: "BP \xB7 Mystique 42",
      cls: 3,
      score: 64,
      weightLbsPerSquare: 198,
      membrane: "Standard oxidised asphalt",
      windMph: 110,
      warranty: "50-year limited, BP system warranty with a Master Roofer",
      algae: "Optional",
      summary: "The entry point of the approved list. A serviceable Class 3 shingle with a 42 inch format, ranked last here because it carries the lightest mat and the lowest wind warranty, and BP's Alberta support is the thinnest of the five.",
      strengths: [
        "Lowest cost per square of the approved lines",
        "42 inch width reduces waste on wide roofs",
        "Fine on sheds, garages and low-slope outbuildings within spec"
      ],
      watchouts: [
        "Class 3, 110 mph wind, lightest mat \u2014 the weakest spec here",
        "Thin certified-contractor network in Alberta",
        "Algae resistance optional",
        "Not what I would put on a house in the hail belt"
      ],
      bestFor: "Outbuildings, garages and budget work where the roof is not the asset being protected."
    }
  ];
  var rankedShingles = () => SHINGLE_REVIEWS.slice().sort((a, b) => b.score - a.score);
  var ACCESSORY_REVIEWS = [
    {
      id: "underlayment",
      title: "Underlayment",
      ranked: [
        { name: "Premium synthetic (GAF TigerPaw, Owens Corning RhinoRoof, IKO Stormtite)", verdict: "Best", why: "Woven polypropylene, roughly 10 squares per roll, slip-resistant when wet, does not tear at 4 \xB0C and will not wrinkle the way felt does. This is the only sensible choice for an Alberta re-roof." },
        { name: "Standard synthetic", verdict: "Good", why: "Works and is code-compliant, but thinner and slicker underfoot. Fine on simple gable roofs with a good crew." },
        { name: "#30 asphalt felt", verdict: "Acceptable", why: "Heavier than 15 lb and still legal, but it creases in cold, tears at the eaves and absorbs moisture. Only where synthetic is unavailable." },
        { name: "#15 asphalt felt", verdict: "Avoid on a new roof", why: "Tears if you look at it wrong, wrinkles in sun, and offers almost no secondary water resistance. It is a 1960s product." }
      ]
    },
    {
      id: "icewater",
      title: "Ice and water shield",
      ranked: [
        { name: "Granulated high-temperature SBS membrane (Grace, GAF WeatherWatch)", verdict: "Best", why: "SBS rubberised asphalt with a polyethylene carrier. Stays stuck from -40 \xB0C to +90 \xB0C, seals around nails, and the granulated surface stops it sticking to itself on the roll." },
        { name: "Standard smooth SBS membrane", verdict: "Good", why: "Same chemistry without granules \u2014 perfectly serviceable, just fussier to handle in heat." },
        { name: 'Cheap PE-backed "peel and stick"', verdict: "Avoid", why: "Thin adhesive that lets go at the eaves in the first hard freeze. This is the most common shortcut on cheap re-roofs." }
      ]
    },
    {
      id: "nails",
      title: "Nails",
      ranked: [
        { name: '1-1/4" hot-dip galvanised coil, 6 per shingle', verdict: "Best", why: "Hot-dip galvanising survives decades of wet-dry cycling. Six nails on an architectural shingle, on the nail line, flush with the surface." },
        { name: "Electro-galvanised coil nails", verdict: "Acceptable", why: "Common and cheaper, but the zinc coating is thinner and rusts sooner, especially on south slopes." },
        { name: 'Staples or 3/4" roofing nails', verdict: "Never", why: "Voids the wind warranty and pulls through the mat. Also high-nailing: one inch too high cuts wind resistance by roughly half." }
      ]
    },
    {
      id: "ridgevent",
      title: "Ridge vent",
      ranked: [
        { name: "Shingle-over rigid ridge vent with external baffle (Cobra Snow Country, VentSure)", verdict: "Best", why: "Rigid, snow-shedding, balanced intake and exhaust. The external baffle stops wind-driven rain and blowing snow, which is exactly the Alberta failure mode." },
        { name: "Roll-out ridge vent", verdict: "Good", why: "Cheap and fast, but it crushes and clogs with snow and has less baffling." },
        { name: "Box vents and mushroom vents", verdict: "Only when the ridge is unavailable", why: "They work if the net free area is right, but they look worse and short-circuit if soffit intake is blocked." }
      ]
    },
    {
      id: "dripedge",
      title: "Drip edge",
      ranked: [
        { name: "26 gauge galvanised steel", verdict: "Best", why: "Thick enough to survive a ladder hit and does not crease. Eave leg under the membrane, rake leg over the underlayment." },
        { name: "28 gauge galvanised", verdict: "Good", why: "Standard builder grade; fine if handled carefully." },
        { name: "Thin aluminium / vinyl", verdict: "Avoid", why: "Dents, kinks and lifts, and the paint fails within a decade. Vinyl is not a drip edge." }
      ]
    },
    {
      id: "sealant",
      title: "Sealant and flashing cement",
      ranked: [
        { name: "Polyurethane sealant (NP1, Sikaflex)", verdict: "Best", why: "Stays elastic for decades, adheres to metal and asphalt, and tolerates movement. Use it at wall terminations, boots and counter-flashing." },
        { name: "Silicone", verdict: "Good on metal only", why: "Adheres poorly to asphalt and cannot be painted over." },
        { name: "Asphalt plastic cement", verdict: "Last resort", why: "Cracks within a few seasons. It is a patch, not a detail." }
      ]
    },
    {
      id: "starter",
      title: "Starter course",
      ranked: [
        { name: "Perforated starter strip with sealant (GAF Pro-Start, OC Starter Strip)", verdict: "Best", why: "Factory sealant line and a straight, aligned edge for the first course. Fast, and it seals down properly." },
        { name: "Universal starter", verdict: "Good", why: "Fine when it has a sealant line." },
        { name: "Cut shingles turned upside down", verdict: "Acceptable at best", why: "No sealant, uneven edge, and the first course of field shingles never locks down the way it should." }
      ]
    }
  ];
  var bullets = (arr) => arr.map((x) => `\u2022 ${x}`).join("\n");
  var RANKING = () => {
    const ranked = rankedShingles();
    return `Here is the quality order for the ten approved lines, best first. The score is mine, built from hail rating (25), asphalt chemistry (20), weight (15), wind rating (15), warranty strength (10), algae resistance (8) and local supply (7).

${ranked.map((r, i) => `${i + 1}. ${r.label} \u2014 Class ${r.cls}, ${r.weightLbsPerSquare} lb/sq, ${r.windMph} mph, score ${r.score}/100
   ${r.summary.split(". ")[0]}.`).join("\n")}

The short version:
\u2022 Best overall: Malarkey Vista AR
\u2022 Best warranty package: GAF Timberline UHDZ with Golden Pledge
\u2022 Best built for wind: Owens Corning Duration STORM
\u2022 Best hail cover per dollar: IKO Nordic
\u2022 Best Class 3 default: GAF Timberline HDZ
\u2022 Weakest of the approved list: BP Mystique 42

Ask me about any brand by name and I will give you the deep version \u2014 strengths, watch-outs and what it is actually for.`;
  };
  var BRAND_ALIASES = [
    { brand: "GAF", match: /\bgaf\b|timberline/ },
    { brand: "Owens Corning", match: /owens|corning|\boc\b|duration/ },
    { brand: "Malarkey", match: /malarkey|vista|highlander/ },
    { brand: "IKO", match: /\biko\b|dynasty|nordic/ },
    { brand: "BP", match: /\bbp\b|mystique|vangard/ }
  ];
  var brandsIn = (q) => {
    const found = BRAND_ALIASES.filter((b) => b.match.test(q)).map((b) => b.brand);
    return [...new Set(found)];
  };
  var brandAnswer = (brand2) => {
    const lines = SHINGLE_REVIEWS.filter((r) => r.brand === brand2).sort((a, b) => b.score - a.score);
    const best = lines[0];
    const worst = lines[lines.length - 1];
    return `${brand2} \u2014 deep dive

${lines.map((r) => `${r.label} (Class ${r.cls}, score ${r.score}/100)
${r.summary}

Strengths:
${bullets(r.strengths)}

Watch-outs:
${bullets(r.watchouts)}

Best for: ${r.bestFor}`).join("\n\n\u2014\u2014\u2014\n\n")}

\u2014\u2014\u2014
Brand verdict: ${best.label} is the one to specify. ${worst.label} is the price play. Overall brand strength: ${brand2 === "GAF" ? "the widest network and best warranty administration in Alberta, which matters more than a point of weight" : brand2 === "Owens Corning" ? "excellent engineering \u2014 SureNail is the best nailing system on the market \u2014 with strong warranty support when registered" : brand2 === "Malarkey" ? "the best cold-weather chemistry and the heaviest mats, held back only by a smaller installer and colour network" : brand2 === "IKO" ? "the value play: good ratings at a lower price, with slower claims and thinner certified coverage" : "serviceable product with the weakest local support of the five, best kept to outbuildings and budget work"}.`;
  };
  var compareAnswer = (brands) => {
    const rows = SHINGLE_REVIEWS.filter((r) => brands.includes(r.brand)).sort((a, b) => b.score - a.score);
    if (!rows.length) return RANKING();
    const head = brands.length >= 2 ? `${brands.join(" vs ")} \u2014 head to head` : `${brands[0]} \u2014 how the lines stack up`;
    return `${head}

${rows.map((r) => `${r.label}
\u2022 Hail: Class ${r.cls}
\u2022 Weight: ${r.weightLbsPerSquare} lb/sq
\u2022 Membrane: ${r.membrane}
\u2022 Wind: ${r.windMph} mph
\u2022 Algae: ${r.algae}
\u2022 Warranty: ${r.warranty}
\u2022 Score: ${r.score}/100
\u2022 ${r.summary}`).join("\n\n")}

What actually separates them:
\u2022 Hail rating first \u2014 in Alberta a Class 3 roof is a repair bill after a bad storm, a Class 4 roof is a claim argument.
\u2022 Membrane chemistry second \u2014 SBS rubberised asphalt is the difference between a shingle that flexes at -20 \xB0C and one that cracks.
\u2022 Weight third \u2014 more asphalt means deeper lines and better tear strength.
\u2022 Warranty last, and only if the installer is certified for it. A 50-year material warranty from a non-certified crew is a brochure, not coverage.

My call: ${rankedShingles().find((r) => brands.includes(r.brand))?.label} of the ones you asked about.`;
  };
  var HOW_TO_JUDGE = () => `How to judge a shingle in five minutes, in this order:

1. Hail rating (UL 2218). Class 4 beats Class 3. Class 4 is tested with a 2 inch steel ball at 20 ft; Class 3 with 1.75 inch. Anything unrated is not a hail product.
2. Asphalt chemistry. SBS / rubberised (Malarkey NEX, GAF UHDZ, OC STORM) stays flexible in cold. Standard oxidised asphalt is stiffer and cracks sooner through freeze-thaw.
3. Weight per square. 200\u2013215 lb/sq is normal architectural; 230+ is premium. Ask for the spec sheet \u2014 the number is printed.
4. Nailing system. A reinforced visible nail line (SureNail, LayerLock, ArmourZone) is not marketing: high nails are the number one cause of wind claims.
5. Wind rating. ASTM D3161 Class F (110 mph) minimum, 130 mph on premium lines, installed to the mill's pattern.
6. Algae resistance. Copper-infused granules; standard on premium, optional elsewhere. Matters on north slopes.
7. Warranty type. Material-only versus a system warranty covering labour and workmanship: Golden Pledge, Platinum Protection, Emerald Pro, Iron Clad. Registration windows are short \u2014 usually 30\u201360 days.
8. Who installs it. A great shingle on a bad deck is a bad roof. Deck fastening, ice and water at the eaves and valleys, drip edge and flashing decide more outcomes than the brand on the wrapper.

Weight, chemistry and hail class are the three numbers I would put on a quote. Everything else is paperwork and colour.`;
  var WARRANTY_GUIDE = () => `Warranties, stripped of the marketing:

\u2022 Limited material warranty (the 50-year number). Covers the shingle, not the labour, and is prorated in most cases. It is the number on the wrapper, not the number that helps you.
\u2022 System warranty \u2014 Golden Pledge (GAF), Platinum Protection (Owens Corning), Emerald Pro (Malarkey), Iron Clad (IKO), BP system warranty. These cover material and labour, usually 25 years on workmanship, and they require a certified installer plus registration inside the window (commonly 30\u201360 days).
\u2022 Workmanship is where claims actually come from: nails, flashing, valleys, ice dam backup. A Class 4 shingle installed badly still leaks.
\u2022 Transferability matters at resale \u2014 most system warranties transfer once, with notice, inside a set period.
\u2022 Keep the paper: bundle labels, the contract, photos of the deck and the finished roof, and the registration confirmation. A claim without documentation turns into an argument.

The honest ranking of warranty strength in this catalogue: GAF Golden Pledge and Malarkey Emerald Pro first, Owens Corning Platinum next, IKO Iron Clad and BP after that. All of them depend on the installer being certified \u2014 check that before you compare fine print.`;
  var IMPACT_GUIDE = () => `Hail and impact ratings, in plain terms:

\u2022 UL 2218 is the test: a steel ball dropped from 20 ft. Class 1 is 1.25 inch, Class 2 is 1.5 inch, Class 3 is 1.75 inch, Class 4 is 2 inch. No visible damage at the test point is a pass.
\u2022 In Alberta's hail belt, Class 3 is the practical minimum and Class 4 is what insurers increasingly ask about. A Class 4 roof does not make a storm harmless, but it keeps the shingle out of the claim.
\u2022 The rating must cover the whole assembly. Shingles, underlayment, ice and water and flashing each need to be rated or listed for the system, or the warranty gets carved up.
\u2022 Class 4 lines in this catalogue: Malarkey Vista AR, GAF Timberline UHDZ, Owens Corning Duration STORM, IKO Nordic, BP Vangard 42 IR.
\u2022 Class 3: GAF Timberline HDZ, Owens Corning Duration, Malarkey Highlander, IKO Dynasty, BP Mystique 42.
\u2022 Premium impact lines usually cost 10\u201320% more per square. One hail claim usually costs more than that difference.

If the address is in Calgary, Airdrie, Red Deer, Okotoks or anywhere along the hail corridor, I would not spec a Class 3 shingle on a house the owner plans to keep.`;
  var ACCESSORIES = (q) => {
    const hit = ACCESSORY_REVIEWS.find((a) => q.includes(a.id) || q.includes(a.id.replace("icewater", "ice and water")) || a.id === "icewater" && /ice|eave/.test(q) || a.id === "dripedge" && /drip/.test(q) || a.id === "ridgevent" && /vent/.test(q) || a.id === "nails" && /nail/.test(q) || a.id === "sealant" && /sealant|caulk|cement/.test(q) || a.id === "starter" && /starter/.test(q) || a.id === "underlayment" && /underlay/.test(q));
    if (hit) {
      return `${hit.title} \u2014 ranked best to worst

${hit.ranked.map((x, i) => `${i + 1}. ${x.name} \u2014 ${x.verdict}
   ${x.why}`).join("\n\n")}

The accessories are where cheap roofs hide. Shingles are visible on the quote; underlayment, ice and water, nails and drip edge are not.`;
    }
    return `Accessories decide more roofs than shingles do. Ranked by category:

${ACCESSORY_REVIEWS.map((a) => `${a.title}
${a.ranked.map((x, i) => `  ${i + 1}. ${x.name} \u2014 ${x.verdict}`).join("\n")}`).join("\n\n")}

Ask me about any one of them \u2014 underlayment, ice and water, nails, ridge vent, drip edge, sealant or starter \u2014 for the full reasoning.`;
  };
  var productQualityAnswer = (q = "") => {
    const brands = brandsIn(q);
    const wantsAccessory = /underlay|ice and water|ice & water|eave membrane|nail|ridge vent|vent |drip edge|sealant|caulk|starter/.test(q);
    const wantsWarranty = /warrant|guarantee|claim/.test(q);
    const wantsImpact = /hail|impact|class 3|class 4|class 3|storm/.test(q);
    const wantsHow = /how do you (judge|tell|know)|what makes|criteria|what should i look|spec sheet/.test(q);
    if (brands.length >= 2) return compareAnswer(brands);
    if (brands.length === 1) return brandAnswer(brands[0]);
    if (wantsAccessory) return ACCESSORIES(q);
    if (wantsWarranty) return WARRANTY_GUIDE();
    if (wantsImpact) return IMPACT_GUIDE();
    if (wantsHow) return HOW_TO_JUDGE();
    return RANKING();
  };

