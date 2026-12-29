  // files/js/vinyl-siding.js
  var SIDING_FACTS = [
    { k: "Standard", v: "ASTM D3679 (vinyl siding) \xB7 CSA A14 (Canada)" },
    { k: "Wind", v: "ASTM D5206 test; most premium lines pass 180\u2013240 mph equivalent when nailed correctly" },
    { k: "Colour", v: "ASTM D6864 measures fade and chalk; premium lines hold colour far longer than builder grade" },
    { k: "Thickness", v: '0.040" builder \xB7 0.042\u20130.044" standard \xB7 0.046"+ premium \xB7 insulated panels are thicker still' },
    { k: "Coverage", v: "2 squares (200 sq ft) per carton of standard panels" },
    { k: "Lengths", v: `12'6" panels, starter, J-channel, fascia and utility trim; corners 10 ft` },
    { k: "Expansion", v: 'Vinyl moves with temperature; nail in the slot centres and leave 1/4"\u20133/8" at every stop' },
    { k: "Cold", v: "Panels get brittle below about -10 \xB0C; cutting or forcing them cold cracks the lock" }
  ];
  var SIDING_BRANDS = [
    {
      rank: 1,
      brand: "CertainTeed",
      lines: "Monogram 46, Cedar Impressions, Board & Batten",
      score: 94,
      thickness: '0.044"\u20130.046"',
      verdict: "Best overall",
      why: 'Monogram 46 is the reference premium lap in Canada: 0.046" panel, deep shadow lines, a wind rating that clears 200 mph, and a colour system that survives prairie sun. Cedar Impressions is the best-looking shake-style vinyl on the market, with moulded grain you can read from the sidewalk.',
      watch: "Premium price, and Cedar Impressions needs a wider nailing hem allowance and careful layout at gables."
    },
    {
      rank: 2,
      brand: "Kaycan",
      lines: 'Double 4", Double 5", Board & Batten',
      score: 89,
      thickness: '0.042"\u20130.046"',
      verdict: "Excellent value premium",
      why: "A Canadian mill with thick panels, tight lock seams and strong colour depth. It nails flat in cold weather and is one of the few brands that holds a straight shadow line on a long wall.",
      watch: "Colour range is narrower than CertainTeed and some accessories ship in longer lead times."
    },
    {
      rank: 3,
      brand: "Royal Building Products",
      lines: "Standard lap, Board & Batten, insulated",
      score: 86,
      thickness: '0.040"\u20130.046"',
      verdict: "Solid workhorse",
      why: 'Widely stocked across Alberta, consistent panel quality, and a genuine step up in the 0.044"+ lines. Good accessory system, so corners and trim match the panels.',
      watch: 'The 0.040" builder line is thin \u2014 it telegraphs wall unevenness and dents more.'
    },
    {
      rank: 4,
      brand: "Gentek",
      lines: "Canadian Select, Premium, insulated",
      score: 83,
      thickness: '0.040"\u20130.044"',
      verdict: "Best budget choice",
      why: "The most common builder-grade siding in Western Canada, and the Canadian Select line is honest for the money: colour is through-pigmented, panels are straight, and replacement pieces are easy to find years later.",
      watch: '0.040" panels are the floor of acceptable. On a high-sun or windy exposure, spend up to 0.044".'
    },
    {
      rank: 5,
      brand: "Vinylbilt",
      lines: "Insulated lap, shake, board & batten",
      score: 81,
      thickness: '0.044"\u20130.046" + foam',
      verdict: "Best insulated option",
      why: "Canadian-made insulated panels with a laminated foam back that adds R-2.5 to R-4, stiffens the panel and deadens hail noise. On a cold-wall house it is the most comfortable siding you can buy.",
      watch: "Heavier and more expensive; needs a straight substrate and the right nailing pattern for the extra weight."
    },
    {
      rank: 6,
      brand: "Ply Gem / Mitten",
      lines: "Insulated lap and board & batten",
      score: 78,
      thickness: '0.042"\u20130.046" + foam',
      verdict: "Good, less consistent",
      why: "Both make competent insulated siding with good R-values. Where they are strong on price they give up a little on colour depth and accessory fit.",
      watch: "Availability in Alberta varies by line; check that corners and trim come in the same colour run."
    }
  ];
  var SIDING_PROFILES = [
    { name: 'Double 4" lap', note: 'The classic. 4" exposure, busiest shadow line, cheapest per square, best for older homes.' },
    { name: 'Double 5" lap', note: 'The Alberta default. 5" exposure reads cleaner on a two-storey wall and covers faster.' },
    { name: 'Triple 3"', note: "Fine, dense lines for a heritage look. More panels per square, more labour." },
    { name: "Board & batten", note: "Vertical panels with a batten stripe. Modern farmhouse look; needs strapping or a flat wall." },
    { name: "Shake / scallop", note: "Moulded cedar shake or scallop. The most convincing vinyl texture; best on gables and porches." },
    { name: "Insulated lap", note: "Foam-backed panel, R-2.5 to R-5.5, stiffer, quieter in hail, hides wall waviness." }
  ];
  var SIDING_QUALITY = [
    { factor: "Panel thickness", detail: 'Below 0.040" is builder grade and dents. 0.044" is the sensible minimum for Alberta; 0.046"+ is premium and stays flat on a long wall.', weight: "Highest" },
    { factor: "Colour system", detail: 'Through-pigmented colour resists scratching; a laminated cap sheet resists fade and chalk. Ask for the ASTM D6864 result, not the word "premium".', weight: "High" },
    { factor: "Wind rating", detail: "ASTM D5206 results of 180 mph+ mean the lock and hem survive a foothills gust \u2014 but only if it is nailed in the slot, not tight.", weight: "High" },
    { factor: "Lock and hem", detail: "A double or triple lock holds the course tight. A single thin lock pops in wind and shows every stud.", weight: "High" },
    { factor: "Nailing hem", detail: "A wide hem with long slots lets the panel move. Short slots and tight nails are why vinyl buckles in July.", weight: "Medium" },
    { factor: "Accessory system", detail: "Corners, J-channel, starter and fascia in the same colour run and profile. Mismatched trim is what makes a siding job look cheap.", weight: "Medium" },
    { factor: "Substrate", detail: "Straight sheathing, house wrap and proper flashing matter more than the panel brand. Vinyl hides nothing.", weight: "Highest" },
    { factor: "Warranty terms", detail: "Lifetime limited on premium lines, 50 years on many standard ones, with 10\u201325 years of fade coverage and one transfer.", weight: "Medium" }
  ];
  var SIDING_INSTALL = [
    "House wrap over the sheathing, lapped shingle-style, with flashing at every opening before a single panel goes on.",
    "Starter strip dead level around the base \u2014 the whole wall follows it.",
    'Nail in the centre of the slot, one nail per stud, leaving 1/4"\u20133/8" of movement at each end and at every stop.',
    'Leave a 3/8" gap where panels meet corners, J-channel and trim so the vinyl can expand in sun.',
    'Overlap panels 1" and stagger the seams; keep the lock fully engaged \u2014 a half-clicked seam shows as a shadow line.',
    'Keep the panel at least 6" above grade and 1" below the eave line so water never wicks behind it.',
    "Cut with a fine-tooth blade or shears; never cut cold panels below about -10 \xB0C.",
    "Caulk only where a gap is a water path \u2014 not the panel ends, which must move."
  ];
  var SIDING_CLIMATE = [
    { title: "Freeze-thaw", body: "Alberta swings 30 \xB0C in a day. Panels need real expansion room or they oil-can and crack at the nail slot. This is the number one vinyl failure here, and it is an install problem, not a brand problem." },
    { title: "Hail", body: "Vinyl dents and can crack in a hard hail event; it is not a Class 4 impact product. Fibre cement or engineered wood resist hail better. Insulated vinyl hides small dents and deadens the noise." },
    { title: "Sun and fade", body: "Dark colours absorb heat and move more; they also show fade first. In Alberta, stick to mid-tones on south and west walls unless the line carries a strong ASTM D6864 result." },
    { title: "Wind", body: "Foothills gusts find every loose nail. A 180 mph+ panel nailed in the slot beats a thicker panel nailed tight." },
    { title: "Cold installs", body: "Below about -10 \xB0C vinyl gets brittle. Store panels warm, cut indoors where possible, and never force a cold lock." },
    { title: "Snow load and ice", body: "Keep the bottom course clear of drifting snow and grade; trapped snow against a panel line is where rot and insects start." }
  ];
  var SIDING_COMPARE = [
    { product: 'Vinyl (0.046")', cost: "$700\u2013$1,100 / square", life: "25\u201340 years", hail: "Dents, may crack", upkeep: "Wash yearly", best: "Best value, fastest install" },
    { product: "Vinyl insulated", cost: "$1,100\u2013$1,600 / square", life: "30\u201345 years", hail: "Dents, quieter", upkeep: "Wash yearly", best: "Cold walls, noise, straightness" },
    { product: "Fibre cement", cost: "$1,200\u2013$2,000 / square", life: "40\u201350 years", hail: "Chips, resists impact", upkeep: "Paint every 10\u201315 years", best: "Hail, fire, premium look" },
    { product: "Engineered wood", cost: "$1,000\u2013$1,600 / square", life: "25\u201335 years", hail: "Good", upkeep: "Paint every 8\u201312 years", best: "Paintable texture" },
    { product: "Aluminium / steel", cost: "$1,400\u2013$2,400 / square", life: "40+ years", hail: "Dents (steel less)", upkeep: "Rarely", best: "Fire zones, long life" },
    { product: "Manufactured stone", cost: "$18\u2013$40 / sq ft", life: "50+ years", hail: "Excellent", upkeep: "None", best: "Accents, foundations, fireplaces" }
  ];
  var SIDING_COSTS = [
    { item: "Vinyl siding installed (builder grade)", low: 5.5, high: 7.5, unit: "sq ft" },
    { item: 'Vinyl siding installed (premium 0.046")', low: 7.5, high: 11, unit: "sq ft" },
    { item: "Insulated vinyl installed", low: 11, high: 16, unit: "sq ft" },
    { item: "Soffit and fascia", low: 6, high: 12, unit: "sq ft" },
    { item: "Manufactured stone veneer installed", low: 18, high: 40, unit: "sq ft" },
    { item: "Tear-off of old siding", low: 1.5, high: 3.5, unit: "sq ft" }
  ];
  var SIDING_FAQ = [
    { q: "Is thicker vinyl actually better?", a: 'Yes, up to a point. Thickness buys stiffness, straighter walls and dent resistance. Going from 0.040" to 0.046" is a real upgrade; going past 0.046" without fixing the substrate is money wasted, because the wall underneath still shows.' },
    { q: "Will vinyl survive an Alberta winter?", a: 'The panel will. The installation is what fails: nails driven tight, no expansion gap, or panels cut cold. Nailed in the slot with 3/8" of room, a quality panel handles -40 \xB0C.' },
    { q: "Does insulated siding really add R-value?", a: "It adds R-2.5 to R-5.5 of continuous insulation outside the sheathing, which also cuts thermal bridging at studs. It is not a substitute for wall insulation, but it is the cheapest R you will ever add to an existing wall." },
    { q: "Can vinyl be repaired?", a: "Yes \u2014 a panel can be unlocked and replaced without redoing the wall, which is why keeping a few spare panels from the same colour run matters. Colour runs drift, so spares are worth storing." },
    { q: "What about hail claims?", a: "Vinyl dents and cracks are commonly covered, but a full replacement is often cheaper than matching panels years later. Document the storm date and photograph every elevation." },
    { q: "Should I choose vinyl or fibre cement?", a: "Vinyl wins on price, speed and repairability; fibre cement wins on hail, fire and paint life. On an Alberta bungalow with a simple wall, premium vinyl is hard to beat. On a hail-exposed two-storey, fibre cement often pays back." }
  ];

