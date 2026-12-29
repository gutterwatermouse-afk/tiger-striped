  // files/js/painting-data.js
  var PAINTING_PRODUCTS = [
    { label: "Interior walls \xB7 two coats latex", brand: "Latex", tier: "Standard", rate: 4.25, labour: 2.35, paintCost: 58 },
    { label: "Interior ceilings \xB7 two coats flat", brand: "Latex", tier: "Standard", rate: 3.95, labour: 2.25, paintCost: 52 },
    { label: "Interior trim & doors \xB7 enamel", brand: "Enamel", tier: "Premium", rate: 6.75, labour: 3.9, paintCost: 78 },
    { label: "New drywall \xB7 prime plus two coats", brand: "Primer", tier: "Standard", rate: 5.5, labour: 3, paintCost: 62 },
    { label: "Exterior siding \xB7 wash plus two coats", brand: "Exterior", tier: "Standard", rate: 6.25, labour: 3.4, paintCost: 72 },
    { label: "Exterior stucco \xB7 elastomeric", brand: "Elastomeric", tier: "Premium", rate: 7.75, labour: 4.2, paintCost: 86 },
    { label: "Basement walls & ceiling \xB7 two coats", brand: "Latex", tier: "Builder", rate: 4.1, labour: 2.3, paintCost: 54 }
  ];
  var PAINTING_MATERIALS = [
    { id: "paintFinish", label: "Finish paint", unit: "gallon", cost: 58, basis: "Two coats at 350 sq ft a gallon \xB7 cost follows the line" },
    { id: "paintPrimer", label: "Primer", unit: "gallon", cost: 44, basis: "One coat at 350 sq ft a gallon where bare board or stain is present" },
    { id: "paintTape", label: "Painter\u2019s tape", unit: "roll", cost: 5, basis: "One roll per 400 sq ft of edge" },
    { id: "paintPlastic", label: "Masking plastic & paper", unit: "roll", cost: 18, basis: "One roll per 800 sq ft of floor and fixtures" },
    { id: "paintCaulk", label: "Caulk & filler", unit: "tube", cost: 9, basis: "One tube per 300 sq ft of trim and gaps" },
    { id: "paintSanding", label: "Sanding & patching", unit: "kit", cost: 12, basis: "One kit per 500 sq ft" },
    { id: "paintKit", label: "Rollers, brushes & trays", unit: "kit", cost: 26, basis: "One kit per 600 sq ft, sleeves replaced between rooms" },
    { id: "paintDrop", label: "Drop sheets", unit: "each", cost: 15, basis: "One per 1,000 sq ft" },
    { id: "paintMasking", label: "Masking film & edge tape", unit: "roll", cost: 8, basis: "One roll per 500 sq ft" },
    { id: "paintBin", label: "Bin, cleanup & disposal", unit: "allowance", cost: 85, basis: "One per job \u2014 solvent, rags, waste paint" }
  ];
  var sum2 = (rows) => round2(rows.reduce((n4, r) => n4 + (Number(r.qty) || 0) * (Number(r.cost) || 0), 0));
  var buildMats2 = (templates, qty, overrides = {}) => templates.map((m) => ({ ...m, cost: overrides[m.id] ?? m.cost, qty: Math.max(0, Math.round((qty[m.id] || 0) * 100) / 100) }));
  function paintingTakeoff({ areaSqft, product, seed: seed2 = "" }) {
    const p = PAINTING_PRODUCTS.find((x) => x.label === product) || PAINTING_PRODUCTS[0];
    const area = Math.max(50, Math.min(6e3, Math.round(Number(areaSqft) || 1200)));
    const bare = /New drywall/i.test(p.label);
    const qty = {
      paintFinish: Math.ceil(area * 2 / 350),
      paintPrimer: bare ? Math.ceil(area / 350) : 0,
      paintTape: Math.max(1, Math.ceil(area / 400)),
      paintPlastic: Math.max(1, Math.ceil(area / 800)),
      paintCaulk: Math.max(1, Math.ceil(area / 300)),
      paintSanding: Math.max(1, Math.ceil(area / 500)),
      paintKit: Math.max(1, Math.ceil(area / 600)),
      paintDrop: Math.max(1, Math.ceil(area / 1e3)),
      paintMasking: Math.max(1, Math.ceil(area / 500)),
      paintBin: 1
    };
    const orderSeed = seed2 || `${area}-${product || ""}`;
    const fixed = ["paintFinish", "paintPrimer", "paintBin"];
    const ordered = { ...qty };
    Object.keys(qty).forEach((id) => {
      if (fixed.includes(id)) return;
      ordered[id] = varyQty(qty[id], orderSeed, id);
    });
    const materials = buildMats2(PAINTING_MATERIALS, ordered, { paintFinish: p.paintCost });
    return {
      units: area,
      squares: area,
      areaSqft: area,
      wastePct: 0,
      product: p.label,
      materials,
      materialsTotal: sum2(materials)
    };
  }
  var paintingBaseRate = (product) => PAINTING_PRODUCTS.find((p) => p.label === product)?.rate ?? 4.25;
  var paintingLabourBase = (product) => PAINTING_PRODUCTS.find((p) => p.label === product)?.labour ?? 2.35;

