  // files/js/takeoff.js
  var TAKE = {
    shingleSqFtPerBundle: 33.33,
    starterLfPerBundle: 105,
    ridgeCapLfPerBundle: 25,
    underlaymentSqFtPerRoll: 1e3,
    bundlesPerUnderlaymentRoll: 30,
    iceWaterSqFtPerRoll: 200,
    /* Legacy linear figure kept for compatibility; quantities use the 6 ft band and
       200 sq ft roll area below. */
    iceWaterLfPerRoll: 66.7,
    iceBandFt: 6,
    dripEdgeFtPerPiece: 10,
    dripEdgeLapFt: 0.17,
    valleyFtPerPiece: 10,
    ridgeVentFtPerSection: 4,
    nailsPerSquare: 320,
    nailsPerBox: 7200,
    bundlesPerNailBox: 67,
    capNailsPerBox: 3100
  };
  var ROOF_TYPES = [
    { id: "gable", label: "Gable \u2014 two slopes, no hips", waste: 0.05 },
    { id: "hip", label: "Hip \u2014 slopes on all four sides", waste: 0.05 },
    { id: "complex", label: "Cut-up \u2014 dormers, valleys, additions", waste: 0.05 }
  ];
  var wasteFor = (type) => ROOF_TYPES.find((t) => t.id === type)?.waste ?? 0.05;
  var isReroof = (job2) => /re-?roof|tear[- ]?off|strip(ped|ping)?\b|replace(ment)?\b/i.test(`${job2?.title || ""} ${job2?.notes || ""}`);
  var SHINGLE_COVERAGE = {
    "BP \xB7 Mystique 42": 33.33,
    "BP \xB7 Vangard 42 IR": 33.33,
    "IKO \xB7 Dynasty": 33.33,
    "IKO \xB7 Nordic": 33.33,
    "GAF \xB7 Timberline HDZ": 33.33,
    "GAF \xB7 Timberline UHDZ": 33.33,
    "Owens Corning \xB7 Duration": 33.33,
    "Owens Corning \xB7 Duration STORM": 33.33,
    "Malarkey \xB7 Highlander": 33.33,
    "Malarkey \xB7 Vista AR": 33.33
  };
  var coverageSqFt = (product) => {
    const key = Object.keys(SHINGLE_COVERAGE).find((k) => String(product || "").startsWith(k));
    return key ? SHINGLE_COVERAGE[key] : TAKE.shingleSqFtPerBundle;
  };
  var pitchFactor = (pitch) => {
    const rise = clamp(Math.round((Number(pitch) || 6) * 10) / 10, 2, 12) / 12;
    return Math.sqrt(1 + rise * rise);
  };
  var MATERIALS = [
    { id: "shingle", label: "Architectural shingle bundles", unit: "bundle", cost: 42.5, basis: "33.3 sq ft per bundle \xB7 3 per square" },
    { id: "starter", label: "Starter strip", unit: "bundle (105 LF)", cost: 44, basis: "105 LF per bundle \xB7 eaves + rakes" },
    { id: "ridgeCap", label: "Hip & ridge cap", unit: "bundle (25 LF)", cost: 48, basis: "25 LF per bundle \xB7 ridge + hips \xB7 10% cut" },
    { id: "underlayment", label: "Synthetic underlayment", unit: "roll (10 squares)", cost: 118, basis: "1 roll per 10 squares of roof deck \xB7 10% laps" },
    { id: "iceWater", label: "Ice & water shield", unit: "roll (200 sq ft)", cost: 125, basis: "6 ft eave band and valleys \xB7 10% laps \xB7 200 sq ft per roll" },
    { id: "drip", label: "Drip edge", unit: "10 ft piece", cost: 18.5, basis: '10 ft pieces \xB7 2" lap \xB7 eaves + rakes' },
    { id: "valleyMetal", label: "Valley metal (W-valley)", unit: "10 ft length", cost: 39, basis: "10 ft lengths \xB7 valley length + 10%" },
    { id: "stepFlashing", label: "Step flashing / wall flashing", unit: "10 ft length", cost: 26, basis: "1 length per 10 LF of sidewall \xB7 not used on re-roofs" },
    { id: "ridgeVent", label: "Ridge vent", unit: "4 ft section", cost: 27, basis: "4 ft sections \xB7 one per ridge length" },
    { id: "nails", label: "Roofing nails", unit: "box (7,200)", cost: 89, basis: "1 box per 67 bundles \xB7 320 nails per square" },
    { id: "capNails", label: "Cap nails (underlayment)", unit: "box (3,100)", cost: 32, basis: "1 box per 10 squares" },
    { id: "pipeBoots", label: "Pipe boots", unit: "each", cost: 22, basis: "One per roof penetration" },
    { id: "staticVent", label: "Static roof vent", unit: "each", cost: 34, basis: "Optional \xB7 low-profile intake or exhaust vent" },
    { id: "gooseneckVent", label: "Gooseneck roof vent", unit: "each", cost: 68, basis: "Optional \xB7 one per exhaust location" },
    { id: "plumbingFlashing3", label: "3 in plumbing flashing", unit: "each", cost: 18, basis: "Optional \xB7 one per 3 in pipe penetration" },
    { id: "plumbingFlashing4", label: "4 in plumbing flashing", unit: "each", cost: 22, basis: "Optional \xB7 one per 4 in pipe penetration" },
    { id: "sealant", label: "Roofing sealant", unit: "tube", cost: 14, basis: "1 tube per 6 penetrations" }
  ];
  var roofFinishLineSpecs = (finish, ctx2 = {}) => {
    const mat = Number(finish.pricing.material) || 0;
    const areaOrder = Number(ctx2.areaOrder) || 2500;
    const squares = Number(ctx2.squares) || Math.max(1, areaOrder / 100);
    const edgeLF = Number(ctx2.edgeLF) || 160;
    const capLF = Number(ctx2.capLF) || 60;
    const spec = {};
    if (finish.family === "metal") {
      spec.shingle = { label: "Standing seam metal panels", unit: "sq ft", qty: Math.ceil(areaOrder), cost: round2(mat / 100), basis: `${finish.label} \xB7 covering material CAD ${Math.round(mat)} per square` };
      spec.starter = { label: "Eave closure / starter trim", unit: "10 ft piece", qty: Math.max(1, Math.ceil(edgeLF / 10)), cost: 36, basis: "Matching eave closure and starter trim" };
      spec.ridgeCap = { label: "Ridge & hip cap", unit: "10 ft length", qty: Math.max(1, Math.ceil(capLF / 10)), cost: 54, basis: "10 ft lengths \xB7 ridge + hips" };
      spec.underlayment = { label: "High-temp metal underlayment", unit: "roll (10 squares)", qty: Math.max(1, Math.ceil(squares / 10)), cost: 165, basis: "High-temperature membrane rated for metal roofs" };
      spec.drip = { label: "Eave / gable edge trim", unit: "10 ft piece", qty: Math.max(2, Math.ceil(edgeLF * 1.05 / 10)), cost: 24, basis: "10 ft trim \xB7 eaves + rakes" };
      spec.valleyMetal = { label: "Valley metal (W-valley)", unit: "10 ft length", qty: Math.max(1, Math.ceil((ctx2.roof?.valleyLF || 1) * 1.1 / 10)), cost: 48, basis: "10 ft lengths \xB7 valley length + 10%" };
      spec.stepFlashing = { label: "Step flashing / wall flashing", unit: "10 ft length", qty: Math.max(1, Math.ceil((ctx2.roof?.sidewallLF || 10) / 10)), cost: 32, basis: "1 length per 10 LF of sidewall" };
      spec.ridgeVent = { label: "Ridge vent", unit: "4 ft section", qty: Math.max(1, Math.ceil((ctx2.roof?.ridgeLF || 10) / 4)), cost: 32, basis: "4 ft sections \xB7 one per ridge length" };
      spec.nails = { label: "Roofing screws & clips", unit: "box (250)", qty: Math.max(1, Math.ceil(squares * 1.1)), cost: 95, basis: "Hidden clips and fasteners for standing seam" };
      spec.capNails = { label: "Cap nails (underlayment)", unit: "box (3,100)", qty: Math.max(1, Math.ceil(squares / 10)), cost: 38, basis: "1 box per 10 squares" };
      spec.pipeBoots = { label: "Metal pipe flashing boot", unit: "each", qty: Number(ctx2.qty?.pipeBoots) || 1, cost: 48, basis: "One per roof penetration" };
      spec.sealant = { label: "Neutral-cure metal sealant", unit: "tube", qty: Number(ctx2.qty?.sealant) || 1, cost: 19, basis: "Approved for metal flashings" };
    } else if (finish.family === "tile") {
      spec.shingle = { label: "Clay barrel tiles", unit: "sq ft", qty: Math.ceil(areaOrder), cost: round2(mat / 100), basis: `${finish.label} \xB7 covering material CAD ${Math.round(mat)} per square` };
      spec.starter = { label: "Starter course tiles", unit: "tile", qty: Math.max(1, Math.ceil(edgeLF * 0.9)), cost: 4.5, basis: "Starter row along eave and rake" };
      spec.ridgeCap = { label: "Ridge & hip tiles", unit: "tile", qty: Math.max(1, Math.ceil(capLF)), cost: 9, basis: "Ridge and hip tiles \xB7 1 per LF" };
      spec.underlayment = { label: "Tile underlayment (2 layers)", unit: "roll (10 squares)", qty: Math.max(2, Math.ceil(squares / 10) * 2), cost: 132, basis: "Two layers under clay barrel tile" };
      spec.drip = { label: "Drip edge / eave trim", unit: "10 ft piece", qty: Math.max(2, Math.ceil(edgeLF * 1.05 / 10)), cost: 24, basis: "10 ft pieces \xB7 eaves + rakes" };
      spec.valleyMetal = { label: "Valley metal (W-valley)", unit: "10 ft length", qty: Math.max(1, Math.ceil((ctx2.roof?.valleyLF || 1) * 1.1 / 10)), cost: 46, basis: "10 ft lengths \xB7 valley length + 10%" };
      spec.stepFlashing = { label: "Step flashing / wall flashing", unit: "10 ft length", qty: Math.max(1, Math.ceil((ctx2.roof?.sidewallLF || 10) / 10)), cost: 30, basis: "1 length per 10 LF of sidewall" };
      spec.ridgeVent = { label: "Ridge / eave vent", unit: "4 ft section", qty: Math.max(1, Math.ceil((ctx2.roof?.ridgeLF || 10) / 4)), cost: 30, basis: "4 ft sections \xB7 one per ridge length" };
      spec.nails = { label: "Tile screws & clips", unit: "box (250)", qty: Math.max(1, Math.ceil(squares)), cost: 110, basis: "Mechanical fastening for clay tile" };
      spec.capNails = { label: "Cap nails (underlayment)", unit: "box (3,100)", qty: Math.max(1, Math.ceil(squares / 10)), cost: 35, basis: "1 box per 10 squares" };
      spec.pipeBoots = { label: "Tile pipe flashing boot", unit: "each", qty: Number(ctx2.qty?.pipeBoots) || 1, cost: 38, basis: "One per roof penetration" };
      spec.sealant = { label: "Exterior sealant (tile)", unit: "tube", qty: Number(ctx2.qty?.sealant) || 1, cost: 18, basis: "Compatible with tile and metal flashings" };
    } else if (finish.family === "slate") {
      spec.shingle = { label: "Natural slate", unit: "square", qty: round2(areaOrder / 100), cost: mat, basis: `${finish.label} \xB7 covering material CAD ${Math.round(mat)} per square` };
      spec.starter = { label: "Starter slates", unit: "slate", qty: Math.max(2, Math.ceil(edgeLF / 2)), cost: 8, basis: "Double starter course at eave" };
      spec.ridgeCap = { label: "Ridge slates / saddles", unit: "slate", qty: Math.max(1, Math.ceil(capLF / 2)), cost: 14, basis: "Ridge and hip finish \xB7 1 per 2 LF" };
      spec.underlayment = { label: "Slate underlayment (2 layers)", unit: "roll (10 squares)", qty: Math.max(2, Math.ceil(squares / 10) * 2), cost: 148, basis: "Two layers under natural slate" };
      spec.drip = { label: "Copper drip edge", unit: "10 ft piece", qty: Math.max(2, Math.ceil(edgeLF * 1.05 / 10)), cost: 32, basis: "Copper edge metal \xB7 eaves + rakes" };
      spec.valleyMetal = { label: "Copper valley metal", unit: "10 ft length", qty: Math.max(1, Math.ceil((ctx2.roof?.valleyLF || 1) * 1.1 / 10)), cost: 78, basis: "Copper valley \xB7 10 ft lengths + 10%" };
      spec.stepFlashing = { label: "Copper step flashing", unit: "10 ft length", qty: Math.max(1, Math.ceil((ctx2.roof?.sidewallLF || 10) / 10)), cost: 48, basis: "1 length per 10 LF of sidewall" };
      spec.ridgeVent = { label: "Ridge vent", unit: "4 ft section", qty: Math.max(1, Math.ceil((ctx2.roof?.ridgeLF || 10) / 4)), cost: 32, basis: "4 ft sections \xB7 one per ridge length" };
      spec.nails = { label: "Slate nails (copper / stainless)", unit: "box (2,500)", qty: Math.max(1, Math.ceil(squares / 4)), cost: 145, basis: "Two corrosion-resistant nails per slate" };
      spec.capNails = { label: "Cap nails (underlayment)", unit: "box (3,100)", qty: Math.max(1, Math.ceil(squares / 10)), cost: 36, basis: "1 box per 10 squares" };
      spec.pipeBoots = { label: "Slate pipe flashing", unit: "each", qty: Number(ctx2.qty?.pipeBoots) || 1, cost: 52, basis: "One per roof penetration" };
      spec.sealant = { label: "Neutral-cure sealant (slate / copper)", unit: "tube", qty: Number(ctx2.qty?.sealant) || 1, cost: 19, basis: "Approved for slate and copper" };
    } else if (finish.family === "cedar") {
      spec.shingle = { label: "Cedar shakes", unit: "bundle (25 sq ft)", qty: Math.ceil(areaOrder / 25), cost: round2(mat / 4), basis: "4 bundles per square \xB7 + waste" };
      spec.starter = { label: "Cedar starter course", unit: "bundle (25 lf)", qty: Math.max(1, Math.ceil(edgeLF / 25)), cost: 44, basis: "Double starter course at eave" };
      spec.ridgeCap = { label: "Cedar ridge cap", unit: "bundle (25 lf)", qty: Math.max(1, Math.ceil(capLF / 25)), cost: 52, basis: "25 LF per bundle \xB7 ridge + hips" };
      spec.underlayment = { label: "Cedar breather / underlayment", unit: "roll (10 squares)", qty: Math.max(1, Math.ceil(squares / 10)), cost: 142, basis: "Ventilated underlayment for cedar" };
      spec.drip = { label: "Drip edge", unit: "10 ft piece", qty: Math.max(2, Math.ceil(edgeLF * 1.05 / 10)), cost: 24, basis: "10 ft pieces \xB7 eaves + rakes" };
      spec.valleyMetal = { label: "Valley metal (W-valley)", unit: "10 ft length", qty: Math.max(1, Math.ceil((ctx2.roof?.valleyLF || 1) * 1.1 / 10)), cost: 46, basis: "10 ft lengths \xB7 valley + 10%" };
      spec.stepFlashing = { label: "Step flashing / wall flashing", unit: "10 ft length", qty: Math.max(1, Math.ceil((ctx2.roof?.sidewallLF || 10) / 10)), cost: 30, basis: "1 length per 10 LF of sidewall" };
      spec.ridgeVent = { label: "Ridge vent", unit: "4 ft section", qty: Math.max(1, Math.ceil((ctx2.roof?.ridgeLF || 10) / 4)), cost: 32, basis: "4 ft sections \xB7 one per ridge length" };
      spec.nails = { label: "Cedar nails (stainless / HDG)", unit: "box (3,000)", qty: Math.max(1, Math.ceil(squares / 4)), cost: 98, basis: "Two corrosion-resistant nails per shake" };
      spec.capNails = { label: "Cap nails (underlayment)", unit: "box (3,100)", qty: Math.max(1, Math.ceil(squares / 10)), cost: 30, basis: "1 box per 10 squares" };
      spec.pipeBoots = { label: "Cedar pipe flashing boot", unit: "each", qty: Number(ctx2.qty?.pipeBoots) || 1, cost: 42, basis: "One per roof penetration" };
      spec.sealant = { label: "Cedar-safe exterior sealant", unit: "tube", qty: Number(ctx2.qty?.sealant) || 1, cost: 18, basis: "Compatible with cedar and metal" };
    }
    return spec;
  };
  var roofingMaterialCosts = (product, finishId = null) => {
    const finish = typeof roofFinishOfJob === "function" ? (finishId ? roofFinishInfo(finishId) : roofFinishForProduct(product)) : null;
    if (!finish || finish.family === "asphalt") return Object.fromEntries(applyBrandPricing("roofing", product, MATERIALS).map((m) => [m.id, m.cost]));
    const specs = roofFinishLineSpecs(finish, { areaOrder: 2500, squares: 22, edgeLF: 160, capLF: 60, roof: { valleyLF: 12, sidewallLF: 20, ridgeLF: 30 }, qty: { pipeBoots: 3, sealant: 1 } });
    return Object.fromEntries(applyBrandPricing("roofing", product, MATERIALS.map((m) => ({ ...m, ...(specs[m.id] || {}) }))).map((m) => [m.id, m.cost]));
  };
  var hash = (value) => [...String(value || "WO")].reduce((h, ch) => h * 31 + ch.charCodeAt(0) >>> 0, 7);
  var roofFromArea = (areaSqft, type = "gable", pitch = 6, seed2 = "WO") => {
    const area = Math.max(100, Math.round(Number(areaSqft) || 2e3));
    const slope = pitchFactor(pitch);
    const planArea = area / slope;
    const width = Math.sqrt(planArea / 1.6);
    const length = planArea / width;
    /* The ridge runs along the length. A gable rake climbs from the eave to the
       ridge across half the width on the slope, so its length is half the width
       times the pitch factor, not the length times the pitch factor. Eaves run
       along both long walls. */
    const rakeLen = (width / 2) * slope;
    /* A hip or valley runs on a 45 degree diagonal in plan, so its sloped length is
       the plan diagonal times sqrt((1 + slope^2) / 2), not the plan diagonal alone. */
    const diag = Math.sqrt((1 + slope * slope) / 2);
    const perimeter = 2 * (width + length);
    const kind = ROOF_TYPES.some((t) => t.id === type) ? type : "gable";
    let eavesLF;
    let rakesLF = 0;
    let ridgeLF;
    let hipLF = 0;
    let valleyLF = 0;
    if (kind === "gable") {
      eavesLF = 2 * length;
      rakesLF = 2 * rakeLen;
      ridgeLF = length;
    } else if (kind === "hip") {
      eavesLF = perimeter;
      ridgeLF = Math.max(4, length - width);
      hipLF = 4 * (width / 2) * Math.SQRT2 * diag;
    } else {
      eavesLF = perimeter;
      rakesLF = 2 * rakeLen * 0.8;
      ridgeLF = length * 0.55;
      hipLF = 4 * (width / 2) * Math.SQRT2 * diag;
      valleyLF = 2 * width * 0.45 * Math.SQRT2 * diag;
    }
    const penetrations = Math.max(2, Math.round(area / 850));
    const sidewalls = Math.max(6, Math.round(area / 900 * 6));
    return {
      areaSqft: area,
      pitch: clamp(Math.round((Number(pitch) || 6) * 10) / 10, 2, 12),
      type: kind,
      eavesLF: Math.round(eavesLF),
      rakesLF: Math.round(rakesLF),
      ridgeLF: Math.round(ridgeLF),
      hipLF: Math.round(hipLF),
      valleyLF: Math.round(valleyLF),
      sidewallLF: sidewalls,
      penetrations,
      seed: String(seed2 || "WO")
    };
  };
  var RUN_KEYS = ["eavesLF", "valleyLF", "hipLF", "ridgeLF", "rakesLF", "sidewallLF"];
  var withRuns = (roof, runs = {}) => {
    if (!roof) return roof;
    const out = { ...roof };
    RUN_KEYS.forEach((k) => {
      if (runs[k] == null || runs[k] === "") return;
      const v = Number(runs[k]);
      if (Number.isFinite(v) && v >= 0) out[k] = Math.round(v);
    });
    return out;
  };
  var measureRoof = (job2) => {
    if (job2?.roof?.areaSqft) return job2.roof;
    if (Number(job2?.areaSqft) > 0) return roofFromArea(job2.areaSqft, job2.roofType, job2.pitch, job2.id || job2.address || "WO");
    const bundles = Math.max(3, Math.round(Number(job2?.bundles) || 90));
    const h = hash(job2?.id || job2?.address || "WO");
    const pick3 = h % 10;
    const type = job2?.roofType || (pick3 < 5 ? "gable" : pick3 < 8 ? "hip" : "complex");
    const waste = job2?.wastePct != null ? clamp(Number(job2.wastePct) / 100, 0, 0.4) : wasteFor(type);
    /* A stored bundle count already includes waste, so remove it before the takeoff applies it again. */
    const area = Math.round(bundles * coverageSqFt(job2?.product) / (1 + waste));
    return roofFromArea(area, type, job2?.pitch || 6, job2?.id || job2?.address || "WO");
  };
  var roofDetails = (areaSqft, atticSqft = null) => {
    const area = Math.max(100, Number(areaSqft) || 0);
    const attic = Math.max(100, Number(atticSqft) || area);
    return {
      pipeBoots: Math.max(2, Math.round(area / 850)),
      staticVents: Math.max(1, Math.ceil(attic / 300)),
      goosenecks: Math.max(1, Math.round(area / 2e3))
    };
  };
  var takeoff = (job2, bundlesOverride = null) => {
    const roof = measureRoof(job2);
    const waste = job2?.wastePct != null ? clamp(Number(job2.wastePct) / 100, 0, 0.4) : wasteFor(roof.type);
    const areaSqft = Math.max(100, Number(roof.areaSqft) || 0);
    const areaOrder = areaSqft * (1 + waste);
    const sqFtPerBundle = coverageSqFt(job2?.product);
    const typed = Number(bundlesOverride) > 0 ? Math.max(3, Math.round(Number(bundlesOverride))) : 0;
    const bundles = typed || Math.max(3, Math.ceil(areaOrder / sqFtPerBundle));
    const squares = typed ? round2(typed * sqFtPerBundle / 100) : round2(areaOrder / 100);
    const edgeLF = roof.eavesLF + roof.rakesLF;
    const capLF = roof.ridgeLF + roof.hipLF;
    const reroof = isReroof(job2);
    const details = job2?.details && typeof job2.details === "object" ? job2.details : Array.isArray(job2?.roofOutline?.ring) ? roofDetails(areaSqft, roof.footprintSqFt || job2.roofOutline.footprintSqFt) : null;
    const qty = {
      shingle: bundles,
      starter: Math.max(1, Math.ceil(edgeLF / TAKE.starterLfPerBundle)),
      ridgeCap: Math.max(1, Math.ceil(capLF * 1.1 / TAKE.ridgeCapLfPerBundle)),
      /* Underlayment covers the roof deck, not the shingle cut waste, and takes 10%
         for side laps and end laps. */
      underlayment: Math.max(1, Math.ceil(areaSqft * 1.1 / TAKE.underlaymentSqFtPerRoll)),
      /* Ice and water shield runs a 6 ft band up the eaves and along the valleys, plus
         10% for laps. */
      iceWater: Math.max(1, Math.ceil(((roof.eavesLF * TAKE.iceBandFt) + ((roof.valleyLF || 0) * Math.max(3, TAKE.iceBandFt))) * 1.1 / TAKE.iceWaterSqFtPerRoll)),
      drip: Math.max(2, Math.ceil(edgeLF * 1.05 / (TAKE.dripEdgeFtPerPiece - TAKE.dripEdgeLapFt))),
      valleyMetal: roof.valleyLF > 0 ? Math.ceil(roof.valleyLF * 1.1 / TAKE.valleyFtPerPiece) : 0,
      stepFlashing: reroof || !(roof.sidewallLF > 0) ? 0 : Math.ceil(roof.sidewallLF / 10),
      ridgeVent: roof.ridgeLF > 0 ? Math.max(1, Math.ceil(roof.ridgeLF / TAKE.ridgeVentFtPerSection)) : 0,
      nails: Math.max(1, Math.ceil(bundles / TAKE.bundlesPerNailBox)),
      capNails: Math.max(1, Math.ceil(squares / 10)),
      pipeBoots: Math.max(1, details?.pipeBoots || roof.penetrations),
      staticVent: details?.staticVents || 0,
      gooseneckVent: details?.goosenecks || 0,
      sealant: Math.max(1, Math.ceil((details?.pipeBoots || roof.penetrations) / 6))
    };
    const finish = typeof roofFinishOfJob === "function" ? roofFinishOfJob(job2) : null;
    const finishSpecs = finish && finish.family !== "asphalt" ? roofFinishLineSpecs(finish, { areaOrder, squares, edgeLF, capLF, roof, qty }) : null;
    const baseLines = MATERIALS.map((m) => {
      /* Order the calculated quantity for every line. The earlier seeded
         variation could drop a line below its rounded-up minimum, which would
         under-order material on the purchase order and the job cost. */
      const base = { ...m, qty: Math.max(0, Math.round(qty[m.id] ?? 0)) };
      return finishSpecs && finishSpecs[m.id] ? { ...base, ...finishSpecs[m.id] } : base;
    });
    const lines = applyBrandPricing("roofing", job2?.product, baseLines);
    return {
      roof,
      waste,
      squares,
      bundles,
      areaSqft,
      areaOrder: Math.round(areaOrder),
      sqFtPerBundle,
      finish: finish ? finish.id : "charcoal",
      finishName: finish ? finish.label : "Architectural asphalt shingle",
      rateFactor: finish ? finish.rateFactor : 1,
      lines,
      matQty: Object.fromEntries(lines.map((m) => [m.id, m.qty])),
      total: materialTotal(lines)
    };
  };
  var materialTotal = (lines) => round2(lines.reduce((sum8, line2) => sum8 + line2.qty * line2.cost, 0));
  var woMaterials = (wo) => MATERIALS.map((m) => {
    const base = { ...m, qty: Math.max(0, wo?.matQty?.[m.id] ?? 0) };
    if (typeof roofFinishOfJob !== "function") return base;
    try {
      const finish = roofFinishOfJob(wo || {});
      if (!finish || finish.family === "asphalt") return base;
      const roof = wo && wo.roof ? wo.roof : null;
      const waste = 1 + Math.max(0, Number(wo?.wastePct ?? 5) || 0) / 100;
      const specs = roofFinishLineSpecs(finish, {
        areaOrder: (Number(wo?.areaSqft) || 0) * waste,
        squares: Math.max(1, (Number(wo?.areaSqft) || 0) * waste / 100),
        edgeLF: roof ? (roof.eavesLF || 0) + (roof.rakesLF || 0) : 160,
        capLF: roof ? (roof.ridgeLF || 0) + (roof.hipLF || 0) : 60,
        roof, qty: null
      });
      return specs && specs[m.id] ? { ...base, ...specs[m.id] } : base;
    } catch (err) {
      return base;
    }
  });
  var roofRuns = (job2) => {
    const t = takeoff(job2);
    const r = t.roof;
    const qty = (id) => t.lines.find((l) => l.id === id)?.qty ?? 0;
    const capLF = r.ridgeLF + (r.hipLF || 0);
    const iceLF = r.eavesLF + (r.valleyLF || 0);
    const reroof = isReroof(job2);
    return {
      takeoff: t,
      iceWaterLf: iceLF,
      rows: [
        { label: "Eaves", key: "eavesLF", lf: r.eavesLF, rule: `6 ft eave band into ice & water \xD7 1.1 laps \xF7 ${TAKE.iceWaterSqFtPerRoll} sq ft per roll`, material: "Ice & water shield", qty: qty("iceWater"), unit: "rolls" },
        { label: "Valleys", key: "valleyLF", lf: r.valleyLF || 0, rule: `6 ft valley width into ice & water \xD7 1.1 laps \xF7 ${TAKE.iceWaterSqFtPerRoll} sq ft per roll`, material: "Ice & water shield", qty: qty("iceWater"), unit: "rolls" },
        { label: "Ice & water run", lf: iceLF, rule: `6 ft eave band and valleys \xD7 1.1 laps \xF7 ${TAKE.iceWaterSqFtPerRoll} sq ft per roll`, material: "Ice & water shield", qty: qty("iceWater"), unit: "rolls" },
        { label: "Hip & ridge", lf: capLF, rule: `\xF7 ${TAKE.ridgeCapLfPerBundle} LF per cap bundle \xB7 10% cut`, material: "Hip & ridge cap", qty: qty("ridgeCap"), unit: "bundles" },
        { label: "Hips", key: "hipLF", lf: r.hipLF || 0, rule: "added to the ridge for the cap bundles \u2014 zero on a gable roof", material: "Hip & ridge cap", qty: qty("ridgeCap"), unit: "bundles" },
        { label: "Ridge only", key: "ridgeLF", lf: r.ridgeLF, rule: `\xF7 ${TAKE.ridgeVentFtPerSection} ft sections`, material: "Ridge vent", qty: qty("ridgeVent"), unit: "sections" },
        { label: "Rakes", key: "rakesLF", lf: r.rakesLF || 0, rule: '10 ft pieces, 2" lap, with the eaves', material: "Drip edge", qty: qty("drip"), unit: "pieces" },
        { label: "Sidewalls", key: "sidewallLF", lf: r.sidewallLF || 0, rule: reroof ? "not ordered on a re-roof" : "\xF7 10 LF per length", material: "Step / wall flashing", qty: qty("stepFlashing"), unit: "lengths" }
      ]
    };
  };

