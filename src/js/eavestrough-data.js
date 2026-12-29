  // files/js/eavestrough-data.js
  var EAVESTROUGH_PRODUCTS = [
    { label: '5" seamless aluminum \xB7 .027 \xB7 26 ga', brand: "Aluminum", tier: "Builder", rate: 12.5, labour: 4.25, coil: 2.9 },
    { label: '5" seamless aluminum \xB7 .032 \xB7 heavier gauge', brand: "Aluminum", tier: "Standard", rate: 14.5, labour: 5.25, coil: 3.5 },
    { label: '6" seamless aluminum \xB7 .032 \xB7 large roof', brand: "Aluminum", tier: "Standard", rate: 17.5, labour: 6, coil: 4.3 },
    { label: '5" pre-painted steel \xB7 hail resistant', brand: "Steel", tier: "Premium", rate: 18, labour: 6.25, coil: 5.6 },
    { label: '6" pre-painted steel \xB7 large roof', brand: "Steel", tier: "Premium", rate: 21, labour: 7, coil: 6.8 },
    { label: '5" half-round aluminum \xB7 heritage profile', brand: "Aluminum", tier: "Premium", rate: 17.5, labour: 6.25, coil: 4.6 },
    { label: '6" copper K-style \xB7 premium', brand: "Copper", tier: "Premium", rate: 38, labour: 8.5, coil: 20 },
    { label: '5" vinyl sectional \xB7 budget', brand: "Vinyl", tier: "Builder", rate: 9.5, labour: 2.5, coil: 2.2 }
  ];
  var EAVESTROUGH_MATERIALS = [
    { id: "eavCoil", label: "Seamless trough coil", unit: "linear ft", cost: 2.9, basis: "The measured run, formed on site \xB7 cost follows the profile" },
    { id: "eavHangers", label: "Hidden hangers & screws", unit: "each", cost: 1.1, basis: 'One hanger per 2 LF, at 24" on centre' },
    { id: "eavDownspout", label: "Downspout", unit: "linear ft", cost: 3.2, basis: "About 10 LF per downspout, one per 40 LF of trough" },
    { id: "eavElbows", label: "Downspout elbows", unit: "each", cost: 6.5, basis: "Two per downspout \u2014 top and bottom" },
    { id: "eavOutlet", label: "Drop outlet", unit: "each", cost: 7.5, basis: "One per downspout, cut into the trough" },
    { id: "eavEndCaps", label: "End caps", unit: "each", cost: 4, basis: "Two per run end, sealed" },
    { id: "eavCorners", label: "Corners (inside & outside)", unit: "each", cost: 9, basis: "One per corner, mitred on site" },
    { id: "eavSealant", label: "Seam sealant", unit: "tube", cost: 11.5, basis: "One tube per 50 LF, every joint and end cap" },
    { id: "eavScrews", label: "Fasteners & touch-up paint", unit: "box", cost: 24, basis: "One box per 200 LF" },
    { id: "eavGuards", label: "Leaf guards (optional)", unit: "linear ft", cost: 6.5, basis: "Optional add \u2014 price per foot of trough covered" },
    { id: "eavDisposal", label: "Old trough removal & disposal", unit: "linear ft", cost: 0.5, basis: "The old run cut down and taken away" },
    { id: "eavPermit", label: "Permit allowance", unit: "allowance", cost: 0, basis: "No permit for a like-for-like replacement; add where drainage changes" }
  ];
  var sum = (rows) => round2(rows.reduce((n4, r) => n4 + (Number(r.qty) || 0) * (Number(r.cost) || 0), 0));
  var buildMats = (templates, qty, overrides = {}) => templates.map((m) => ({ ...m, cost: overrides[m.id] ?? m.cost, qty: Math.max(0, Math.round((qty[m.id] || 0) * 100) / 100) }));
  function eavestroughTakeoff({ areaSqft, product, seed: seed2 = "" }) {
    const p = EAVESTROUGH_PRODUCTS.find((x) => x.label === product) || EAVESTROUGH_PRODUCTS[0];
    const lf = Math.max(20, Math.min(1200, Math.round(Number(areaSqft) || 180)));
    const downspouts = Math.max(2, Math.ceil(lf / 40));
    const qty = {
      eavCoil: lf,
      eavHangers: Math.ceil(lf / 2),
      eavDownspout: downspouts * 10,
      eavElbows: downspouts * 2,
      eavOutlet: downspouts,
      eavEndCaps: Math.max(2, Math.ceil(lf / 50)),
      eavCorners: Math.max(2, Math.ceil(lf / 45)),
      eavSealant: Math.max(1, Math.ceil(lf / 50)),
      eavScrews: Math.max(1, Math.ceil(lf / 200)),
      eavGuards: 0,
      eavDisposal: lf,
      eavPermit: 0
    };
    const orderSeed = seed2 || `${lf}-${product || ""}`;
    const fixed = ["eavCoil", "eavDisposal", "eavGuards", "eavPermit"];
    const ordered = { ...qty };
    Object.keys(qty).forEach((id) => {
      if (fixed.includes(id)) return;
      ordered[id] = varyQty(qty[id], orderSeed, id);
    });
    const materials = buildMats(EAVESTROUGH_MATERIALS, ordered, { eavCoil: p.coil });
    return {
      units: lf,
      squares: lf,
      areaSqft: lf,
      wastePct: 5,
      product: p.label,
      downspouts,
      materials,
      materialsTotal: sum(materials)
    };
  }
  var eavestroughBaseRate = (product) => EAVESTROUGH_PRODUCTS.find((p) => p.label === product)?.rate ?? 12.5;
  var eavestroughLabourBase = (product) => EAVESTROUGH_PRODUCTS.find((p) => p.label === product)?.labour ?? 4.75;

