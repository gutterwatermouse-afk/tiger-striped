  // files/js/insulation-knowledge.js
  var INSULATION_BRANDS = [
    { rank: 1, brand: "Owens Corning", lines: "Blown fibreglass, batt, attic blanket", score: 9.2, verdict: "The attic default", why: "Pink fibreglass is what most Alberta attics are topped up with: stable, non-combustible, and blown to R-60 without settling much. The full accessory line \u2014 baffles, hatch covers, markers \u2014 comes from the same supplier.", watch: "Fibreglass needs a respirator during the blow and a sealed hatch after. Loose fill also hides a recessed light or a gap in the air barrier if the attic is not checked first.", type: "Fibreglass blown and batt" },
    { rank: 2, brand: "Rockwool (Roxul)", lines: "Mineral wool batt and blown", score: 9.1, verdict: "Best fire and sound", why: "Mineral wool does not burn, resists moisture and deadens sound better than fibreglass. It is the right call around a mechanical room, a party wall or a garage ceiling under a habitable room.", watch: "It is denser and more expensive, and it takes more care to fill a cavity completely. A compressed batt is not the R-value on the label.", type: "Mineral wool batt" },
    { rank: 3, brand: "CertainTeed", lines: "Blown fibreglass, cellulose, spray foam", score: 9, verdict: "The full envelope", why: "One supplier for blown attic insulation, dense-pack cellulose and spray foam means a whole-house envelope job can be specified and warranted from one place.", watch: "Insist on the settled density and the installed R-value in writing, not the bag\u2019s nominal figure.", type: "Fibreglass, cellulose, foam" },
    { rank: 4, brand: "Johns Manville", lines: "Blown fibreglass, batt, spray foam", score: 8.8, verdict: "Solid value", why: "A dependable second source for blown and batt insulation, often at a better price on a large order. The accessory and baffle line is complete, which matters on a deep attic.", watch: "Availability moves with the mill. Confirm the ship date before the crew is booked for a single-day blow.", type: "Fibreglass and foam" },
    { rank: 5, brand: "Icynene / BASF Walltite", lines: "Closed-cell and open-cell spray foam", score: 8.9, verdict: "Best air sealing", why: "Spray foam insulates and air-seals in one step, which is why it is used at rim joists, cantilevers and difficult cavities where batts cannot fit tight. Closed-cell adds structural stiffness and a vapour barrier.", watch: "It has to be installed by a trained applicator, at the right thickness and temperature. Off-ratio foam smells and never cures properly.", type: "Spray foam systems" },
    { rank: 6, brand: "Cellulose manufacturers", lines: "Blown and dense-pack cellulose", score: 8.7, verdict: "Best recycled option", why: "Cellulose is recycled newsprint with a fire retardant, dense and good at filling irregular cavities. Dense-packed into an existing wall it cuts air movement as well as adding R-value.", watch: "It settles, so the installed depth has to account for it, and it must stay dry. A wet cellulose cavity is a mould problem.", type: "Cellulose blown and dense-pack" }
  ];
  var INSULATION_TYPES = [
    { name: "Attic top-up \xB7 blown fibreglass to R-60", best: "Most Alberta attics", range: "$1.80\u2013$3.00 / sq ft", note: "The cheapest real improvement to an older house, provided the air barrier is sealed first." },
    { name: "Attic top-up \xB7 blown cellulose to R-60", best: "Irregular attics and older homes", range: "$2.20\u2013$3.60 / sq ft", note: "Denser and better at filling around obstructions; it settles, so depth must be calculated." },
    { name: "Removal, air seal and reinsulate", best: "Wet, contaminated or badly sealed attics", range: "$4.00\u2013$7.50 / sq ft", note: "The full job: old material out, every penetration sealed, baffles and hatch done, then R-60." },
    { name: "Closed-cell spray foam \xB7 2 inch", best: "Rim joists, cantilevers, difficult cavities", range: "$4.50\u2013$7.00 / sq ft", note: "Insulation and air barrier in one, about R-12\u2013R-14 at 2 inches." },
    { name: "Dense-pack walls", best: "Finished walls with no insulation", range: "$4.00\u2013$5.50 / sq ft", note: "Blown through small holes into the cavity, then plugged and finished." },
    { name: "Garage ceiling and exposed floors", best: "Garage under a room, cantilevered floors", range: "$3.25\u2013$4.50 / sq ft", note: "Often the coldest surface in an Alberta house and the easiest to fix." }
  ];
  var INSULATION_MEASURE = [
    { step: "Measure the attic floor", detail: "Length times width between the joists, not the roof slope. That area is what the insulation covers and what the price multiplies." },
    { step: "Measure the existing depth", detail: "Depth and type decide the top-up. A ruler into the loose fill tells you the starting R-value far better than the age of the house." },
    { step: "Check the air barrier first", detail: "Top plates, wire penetrations, the chimney chase, the hatch and every pot light. Insulation over a leak does not stop the leak." },
    { step: "Check the ventilation path", detail: "Baffles must keep the eave vents open once the fill is deep. Burying the vents turns an attic into a condensation problem." },
    { step: "Look for the obstructions", detail: "Recessed lights, furnace flues, chimneys, HVAC equipment and knee walls all need clearance and their own detail." },
    { step: "Photograph the before", detail: "Depth, gaps and any moisture staining. It is the record the job and the customer both rely on." }
  ];
  var INSULATION_STEPS = [
    { n: 1, t: "Inspect the attic and measure", d: "Area, existing depth and type, air-barrier gaps, ventilation, moisture and obstructions. The scope is written from what is actually up there." },
    { n: 2, t: "Air-seal before insulating", d: "Top plates, penetrations, the hatch, the chimney chase and every pot light are sealed with foam or sealant. This is the step that stops the heat, not the R-value." },
    { n: 3, t: "Install or repair the baffles", d: "Baffles at every eave bay keep the roof vents open once the fill is deep, and a ventilation path that is buried is a ventilation path that is gone." },
    { n: 4, t: "Remove the old material where scoped", d: "Wet, contaminated or animal-soiled insulation comes out and off site before anything new goes in." },
    { n: 5, t: "Seal the hatch and the penetrations", d: "An insulated, weatherstripped hatch cover, sealed flues and a clearance detail around every heat source." },
    { n: 6, t: "Blow the insulation to the target depth", d: "Even coverage to the marked depth for R-60, with density and thickness checked as it goes rather than guessed at the end." },
    { n: 7, t: "Install the depth markers and the record", d: "Markers at the target depth, a photo of the finished depth, and the installed R-value written into the job record." },
    { n: 8, t: "Check the house, not just the attic", d: "Confirm the hatch closes, the vents are clear, and the customer knows the first cold snap is the test. Condensation at the windows is usually an indoor humidity issue." },
    { n: 9, t: "Clean up and hand over", d: "Respirators and suits out, the access sealed, the hallway and closet cleaned, and the material and R-value documents handed over." }
  ];
  var INSULATION_RULES = [
    { title: "Air sealing comes before R-value", body: "A leaky attic with R-60 still loses heat through the gaps. Top plates, penetrations and the hatch are sealed first; insulation is what keeps the heat in after that." },
    { title: "R-50 is the code floor", body: "The National Building Code \u2013 2023 Alberta Edition requires R-50 in an attic for new work. A retrofit should aim for R-60, because the marginal cost of the extra depth is small." },
    { title: "Keep the roof vents open", body: "Baffles at every eave bay, and never bury a vent. Attic ventilation is roughly 1:300 of the ceiling area; a sealed, buried attic grows condensation and ice." },
    { title: "Clearances around heat", body: "Recessed lights, furnace flues, chimneys and masonry need the clearance the manufacturer and the code require. Insulation packed against a heat source is a fire risk." },
    { title: "Vapour barrier on the warm side", body: "In an Alberta attic the vapour barrier stays on the warm side and must be continuous. Insulation installed over a broken barrier traps moisture in the assembly." },
    { title: "Rebates change \u2014 check before quoting", body: "The federal Canada Greener Homes Grant and loan are closed, and Alberta has no provincial residential envelope rebate in 2026. Other federal home-energy programs can change, so check the current federal and Alberta programs before telling a homeowner a rebate applies. Sell the work on comfort, condensation and heating bills." },
  ];
  var INSULATION_COSTS = [
    { item: "Attic top-up, fibreglass to R-60", low: 1.8, high: 3, unit: "per sq ft" },
    { item: "Attic top-up, cellulose to R-60", low: 2.2, high: 3.6, unit: "per sq ft" },
    { item: "Full removal, air seal and R-60", low: 4, high: 7.5, unit: "per sq ft" },
    { item: "Air sealing package alone", low: 0.9, high: 2, unit: "per sq ft" },
    { item: "Closed-cell spray foam, 2 inch", low: 4.5, high: 7, unit: "per sq ft" },
    { item: "Dense-pack wall injection", low: 4, high: 5.5, unit: "per sq ft" },
    { item: "Typical 1,200 sq ft attic top-up", low: 2200, high: 4300, unit: "per attic" },
    { item: "Typical full attic rebuild", low: 4800, high: 9e3, unit: "per attic" }
  ];
  var INSULATION_FACTS = [
    { k: "Alberta code minimum", v: "R-50 in an attic" },
    { k: "Retrofit target", v: "R-60 for a heated house" },
    { k: "Heat lost through an attic", v: "Often a quarter of the total" },
    { k: "Attic ventilation", v: "About 1:300 of the ceiling area" },
    { k: "Materials share", v: "About 40\u201350% of the installed price" },
    { k: "Install time", v: "A day for most attics" },
    { k: "Spray foam at 2 inch", v: "About R-12 to R-14" },
    { k: "Rebates in 2026", v: "None federal or provincial" }
  ];
  var INSULATION_QUALITY = [
    { factor: "Air sealing before insulation", weight: "Highest", detail: "Sealed top plates, penetrations and hatch. The R-value is only as good as the barrier underneath it." },
    { factor: "Even depth to the target R-value", weight: "Highest", detail: "Measured and marked as it is blown, then photographed. Thin corners are where the ice dam forms." },
    { factor: "Ventilation kept open", weight: "High", detail: "Baffles at every eave bay, vents clear, and no insulation against a heat source." },
    { factor: "Hatch and clearance details", weight: "High", detail: "An insulated, weatherstripped hatch and correct clearances around flues and lights." },
    { factor: "Moisture and old material", weight: "Medium", detail: "Wet or contaminated insulation removed, not covered, and the cause of the moisture noted." },
    { factor: "Cleanup and record", weight: "Medium", detail: "Dust contained, access sealed, and the installed R-value and product documented." }
  ];
  var ALBERTA_INSULATION_COMPANIES = [
    { name: "Owens Corning", city: "Province-wide", covers: "Every Alberta market", note: "Blown fibreglass and batt" },
    { name: "Rockwool (Roxul)", city: "Province-wide", covers: "Every Alberta market", note: "Mineral wool, fire and sound" },
    { name: "CertainTeed", city: "Province-wide", covers: "Every Alberta market", note: "Fibreglass, cellulose and foam" },
    { name: "Johns Manville", city: "Province-wide", covers: "Every Alberta market", note: "Blown, batt and foam" },
    { name: "Icynene / BASF Walltite", city: "Calgary / Edmonton", covers: "Major centres", note: "Spray foam systems and applicators" }
  ];
  var INSULATION_FAQ = [
    { q: "Is topping up the attic worth it?", a: "For most Alberta homes built before 2000, yes. It is the cheapest real improvement to comfort and heating cost, provided the air barrier is sealed first. The attic is usually where the largest heat loss is." },
    { q: "R-50 or R-60?", a: "R-50 is the code minimum for new work in the 2023 Alberta edition. A retrofit should aim for R-60: the extra depth costs very little and covers the settling that happens over the first winters." },
    { q: "Fibreglass, cellulose or foam?", a: "Blown fibreglass is the standard attic top-up. Cellulose is denser and fills irregular spaces better. Spray foam is for rim joists, cantilevers and awkward cavities where it can insulate and air-seal in one step." },
    { q: "Why seal the attic before insulating?", a: "Because heat leaves through gaps, not through the insulation itself. Sealing the top plates, wire holes, hatch and chimney chase is what stops the warm air; the insulation then keeps the attic cold, which is what you want." },
    { q: "Will it stop ice dams?", a: "It is the real fix. Ice dams form when attic heat melts snow that refreezes at the cold eave. Air sealing and insulation keep the roof deck cold and even, which is why the icicles stop forming." },
    { q: "Are there rebates in 2026?", a: "Alberta has no provincial residential envelope rebate in 2026, and the federal Canada Greener Homes Grant and loan are closed. Federal home-energy programs can change, so check the current federal and Alberta program pages before assuming a rebate is or is not available." },
    { q: "What about my finished basement ceiling?", a: "Exposed floor above a garage or a cantilever is worth insulating and air-sealing; a basement ceiling over heated space usually is not. The measurement and the price follow the area that actually separates warm from cold." }
  ];

