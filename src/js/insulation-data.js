  // files/js/insulation-data.js
  var INSULATION_PRODUCTS = [
    { label: "Blown fibreglass \xB7 attic top-up to R-60", brand: "Fibreglass", tier: "Standard", rate: 2.85, labour: 0.95, material: 1 },
    { label: "Blown cellulose \xB7 attic top-up to R-60", brand: "Cellulose", tier: "Standard", rate: 3.25, labour: 1, material: 1.35 },
    { label: "Removal, air seal & reinsulate to R-60", brand: "Fibreglass", tier: "Premium", rate: 6.25, labour: 2.35, material: 1.05 },
    { label: "Closed-cell spray foam \xB7 2 inch", brand: "Polyurethane", tier: "Premium", rate: 6.25, labour: 2, material: 2.75 },
    { label: "Dense-pack injection \xB7 existing walls", brand: "Cellulose", tier: "Premium", rate: 4.95, labour: 1.85, material: 1.75 },
    { label: "Garage ceiling & exposed floor", brand: "Batt", tier: "Standard", rate: 3.95, labour: 1.5, material: 1.55 }
  ];
  var INSULATION_MATERIALS = [
    { id: "insMaterial", label: "Insulation", unit: "sq ft", cost: 1, basis: "The measured area at the target R-value \xB7 cost follows the line" },
    { id: "insAirSeal", label: "Air-seal foam & sealant", unit: "can", cost: 12, basis: "One can per 400 sq ft \u2014 top plates, penetrations, hatch" },
    { id: "insBaffles", label: "Ventilation baffles", unit: "each", cost: 1.2, basis: 'One per rafter bay at the eaves, every 16" on centre' },
    { id: "insHatch", label: "Attic hatch cover & weatherstrip", unit: "each", cost: 65, basis: "One per attic access, insulated and sealed" },
    { id: "insMembrane", label: "Vapour barrier & acoustical sealant", unit: "roll", cost: 48, basis: "One roll per 1,200 sq ft where the barrier is opened" },
    { id: "insPpe", label: "Respirator, suits & lighting", unit: "set", cost: 45, basis: "One set per job \u2014 blown fibre needs a respirator" },
    { id: "insDisposal", label: "Old insulation removal & disposal", unit: "sq ft", cost: 0.35, basis: "Only where the old material is removed" },
    { id: "insPermit", label: "Permit allowance", unit: "allowance", cost: 0, basis: "No permit for a top-up; add where the assembly or egress changes" }
  ];
  var sum3 = (rows) => round2(rows.reduce((n4, r) => n4 + (Number(r.qty) || 0) * (Number(r.cost) || 0), 0));
  var buildMats3 = (templates, qty, overrides = {}) => templates.map((m) => ({ ...m, cost: overrides[m.id] ?? m.cost, qty: Math.max(0, Math.round((qty[m.id] || 0) * 100) / 100) }));
  function insulationTakeoff({ areaSqft, product, seed: seed2 = "" }) {
    const p = INSULATION_PRODUCTS.find((x) => x.label === product) || INSULATION_PRODUCTS[0];
    const area = Math.max(100, Math.min(5e3, Math.round(Number(areaSqft) || 1200)));
    const removal = /Removal/i.test(p.label);
    const qty = {
      insMaterial: area,
      insAirSeal: Math.max(1, Math.ceil(area / 400)),
      insBaffles: Math.max(2, Math.ceil(area / 16)),
      insHatch: 1,
      insMembrane: Math.max(1, Math.ceil(area / 1200)),
      insPpe: 1,
      insDisposal: removal ? area : 0,
      insPermit: 0
    };
    const orderSeed = seed2 || `${area}-${product || ""}`;
    const fixed = ["insMaterial", "insDisposal", "insPpe", "insHatch", "insPermit"];
    const ordered = { ...qty };
    Object.keys(qty).forEach((id) => {
      if (fixed.includes(id)) return;
      ordered[id] = varyQty(qty[id], orderSeed, id);
    });
    const materials = buildMats3(INSULATION_MATERIALS, ordered, { insMaterial: p.material });
    return {
      units: area,
      squares: area,
      areaSqft: area,
      wastePct: 5,
      product: p.label,
      materials,
      materialsTotal: sum3(materials)
    };
  }
  var insulationBaseRate = (product) => INSULATION_PRODUCTS.find((p) => p.label === product)?.rate ?? 2.75;
  var insulationLabourBase = (product) => INSULATION_PRODUCTS.find((p) => p.label === product)?.labour ?? 0.95;

