  // files/js/concrete-data.js
  var CONCRETE_PRODUCTS = [
    { label: 'Broom-finish driveway \xB7 5" reinforced', brand: "Ready-mix", tier: "Standard", rate: 13.5, labour: 4.5, thickness: 5, mix: 0.0122 },
    { label: 'Sidewalk & walkway \xB7 4"', brand: "Ready-mix", tier: "Standard", rate: 15, labour: 5, thickness: 4, mix: 98e-4 },
    { label: 'Garage pad \xB7 5" reinforced', brand: "Ready-mix", tier: "Standard", rate: 12.5, labour: 4.25, thickness: 5, mix: 0.0122 },
    { label: 'Stamped patio \xB7 4" coloured', brand: "Stamped", tier: "Premium", rate: 22, labour: 7.5, thickness: 4, mix: 98e-4 },
    { label: 'Exposed aggregate patio \xB7 4"', brand: "Exposed", tier: "Premium", rate: 18.5, labour: 6.5, thickness: 4, mix: 98e-4 },
    { label: "Footings & pad footings", brand: "Ready-mix", tier: "Standard", rate: 17, labour: 5.25, thickness: 10, mix: 0.024 }
  ];
  var CONCRETE_MATERIALS = [
    { id: "conMix", label: "Ready-mix concrete (32 MPa, air-entrained)", unit: "m\xB3", cost: 210, basis: 'Slab area \xD7 thickness \xB7 5" is about 0.0122 m\xB3 a sq ft' },
    { id: "conMesh", label: "Reinforcing mesh or rebar", unit: "sq ft", cost: 0.45, basis: "One layer on every slab; rebar in driveways and garage pads" },
    { id: "conBase", label: "Compacted granular base", unit: "tonne", cost: 38, basis: '6" of 3/4" crushed base, about 0.045 tonnes a sq ft' },
    { id: "conForms", label: "Forms, stakes & edge board", unit: "linear ft", cost: 1.9, basis: "The slab perimeter, formed and staked" },
    { id: "conVapour", label: "Vapour barrier", unit: "sq ft", cost: 0.12, basis: "Under interior slabs and garage pads" },
    { id: "conSealer", label: "Sealer", unit: "sq ft", cost: 0.25, basis: "One coat on the finished surface" },
    { id: "conCuring", label: "Curing compound & blankets", unit: "sq ft", cost: 0.1, basis: "Curing compound, or blankets in cool weather" },
    { id: "conTools", label: "Finishing tools & consumables", unit: "allowance", cost: 0.3, basis: "Floats, trowels, edgers, joints, blades" },
    { id: "conDisposal", label: "Washout & spoil disposal", unit: "sq ft", cost: 0.3, basis: "Washout bin, spoil and cleanup" },
    { id: "conPermit", label: "Permit & locates", unit: "allowance", cost: 120, basis: "One per job where the slab is new or the grade changes" }
  ];
  var sum4 = (rows) => round2(rows.reduce((n4, r) => n4 + (Number(r.qty) || 0) * (Number(r.cost) || 0), 0));
  var buildMats4 = (templates, qty, overrides = {}) => templates.map((m) => ({ ...m, cost: overrides[m.id] ?? m.cost, qty: Math.max(0, Math.round((qty[m.id] || 0) * 100) / 100) }));
  function concreteTakeoff({ areaSqft, product, seed: seed2 = "" }) {
    const p = CONCRETE_PRODUCTS.find((x) => x.label === product) || CONCRETE_PRODUCTS[0];
    const area = Math.max(50, Math.min(8e3, Math.round(Number(areaSqft) || 600)));
    const perimeter = Math.max(20, Math.ceil(Math.sqrt(area) * 4));
    const indoor = /Garage pad/i.test(p.label);
    const qty = {
      conMix: Math.ceil(area * p.mix),
      conMesh: area,
      conBase: Math.ceil(area * 0.045),
      conForms: perimeter,
      conVapour: indoor ? area : 0,
      conSealer: area,
      conCuring: area,
      conTools: 1,
      conDisposal: 1,
      conPermit: 1
    };
    const orderSeed = seed2 || `${area}-${product || ""}`;
    const fixed = ["conMix", "conMesh", "conBase", "conForms", "conVapour", "conTools", "conDisposal", "conPermit"];
    const ordered = { ...qty };
    Object.keys(qty).forEach((id) => {
      if (fixed.includes(id)) return;
      ordered[id] = varyQty(qty[id], orderSeed, id);
    });
    const materials = buildMats4(CONCRETE_MATERIALS, ordered);
    return {
      units: area,
      squares: area,
      areaSqft: area,
      wastePct: 5,
      product: p.label,
      thickness: p.thickness,
      materials,
      materialsTotal: sum4(materials)
    };
  }
  var concreteBaseRate = (product) => CONCRETE_PRODUCTS.find((p) => p.label === product)?.rate ?? 13.5;
  var concreteLabourBase = (product) => CONCRETE_PRODUCTS.find((p) => p.label === product)?.labour ?? 4.5;

