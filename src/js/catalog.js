  // files/js/catalog.js
  var catalogueFor = (trade) => {
    const base = trade === "roofing" ? MATERIALS : tradeMaterials(trade) || [];
    return [...base, ...ALBERTA_EXTRAS[trade] || []];
  };
  var RULES = {
    roofing: [
      [/^shingle/, "Shingles"],
      [/^(starter|ridgeCap)/, "Starter & ridge cap"],
      [/^(underlayment|iceWater)/, "Underlayment & ice"],
      [/^(drip|valleyMetal|stepFlashing)/, "Flashing & edge metal"],
      [/^(ridgeVent|pipeBoots|staticVent|gooseneckVent|plumbingFlashing)/, "Ventilation & boots"],
      [/^(nails|capNails|sealant)/, "Fasteners & sealant"]
    ],
    siding: [
      [/siding(Panel|Backer)/, "Siding & insulation"],
      [/siding(Starter|J|Corner|CornerIn|Trim|Surround|Crown|Ftrim)/, "Trim & corners"],
      [/siding(Soffit|SoffitSolid|Fascia)/, "Soffit & fascia"],
      [/siding(Wrap|Drip)/, "Weather barrier & flashing"],
      [/siding(Nails|Caulk|Adhesive|Block)/, "Fasteners & accessories"]
    ],
    stone: [
      [/stone(Veneer|Corner)/, "Stone & corners"],
      [/stone(Lath|LathFasteners|Ties)/, "Lath & ties"],
      [/stone(Scratch|Mortar|Joint|Sealant|Sealer|Cleaner)/, "Mortar & finish"],
      [/stone(Screed|Flashing|Membrane|Casing)/, "Flashing & trim"]
    ],
    solar: [
      [/solarPanel/, "Panels"],
      [/solar(Inverter|Optimizer|Monitoring|Battery)/, "Power & monitoring"],
      [/solar(Rail|MidClamp|EndClamp|Mount|FlashKit)/, "Racking & mounting"],
      [/solar(Dc|Conduit|Rsd|Disconnect|Ac|Junction|Sealant|Permit|Labels)/, "Electrical & permits"]
    ],
    hvac: [
      [/hvac(Furnace|AirHandler|Coil|Condenser|HeatPump)/, "Heating & cooling equipment"],
      [/hvac(Plenum|Trunk|Pipe|Flex|Takeoff|Boot|Register|Return)/, "Ductwork & registers"],
      [/hvac(Thermostat|Condensate|Whip|LineSet)/, "Controls & connections"],
      [/hvac(Vent|Gas|GasValve|Pad|Sealant|Hangers|FilterRack|Permit)/, "Venting, gas & mounting"]
    ],
    electrical: [
      [/elec(Panel|Breakers|Afci|Gfci|Bonding)/, "Service & protection"],
      [/elec(Wire14|Wire12|Wire143|Boxes|Conduit|Connectors|Brackets)/, "Wiring & boxes"],
      [/elec(Receptacles|Switches|Dimmers|PotLights|Smoke|BathFan|Dryer|Range|EvCharger|Evems|Exterior)/, "Devices & fixtures"],
      [/elec(Permit|Labels)/, "Permits & labels"]
    ],
    plumbing: [
      [/plumb(Heater|HeaterElectric|Tankless|HeatPump)/, "Water heating"],
      [/plumb(Pex12|Pex34|Fittings|Stubs|Stops|Supplies|Valves|Prv|Expansion)/, "Supply & valves"],
      [/plumb(Abs3|AbsFittings|Pvc2|Traps|Flange|Backwater)/, "Drain, waste & vent"],
      [/plumb(Tpr|Pan|Venting|Consumables|Permit)/, "Safety, venting & permit"]
    ],
    steam: [
      [/steam(Boiler|SteamBoiler|Indirect|Radiator)/, "Boiler & emitters"],
      [/steam(Pex|Manifold|Actuator|Pump|Expansion|Air|Glycol|Header|Insulation)/, "Loops & hydraulics"],
      [/steam(Control|Thermostat|ZoneValve|SnowSensor)/, "Controls & zones"],
      [/steam(Vent|Gas|Lwco|Relief|Fill|Condensate|Hangers|Consumables|Trap|Permit)/, "Venting, safety & permit"]
    ],
    carpentry: [
      [/carp(Stud26|Stud24|SteelStud|Track|Joist|DeckJoist|DeckBoard|DeckPost|Railing|Truss|Rafter|Lvl|Psl|Glulam|Clt)/, "Framing lumber & beams"],
      [/carp(OsbWall|OsbFloor|Zip|Wrap)/, "Sheathing & weather barrier"],
      [/carp(Hangers|Anchors|Fasteners|Concrete)/, "Connectors & fasteners"],
      [/carp(Permit|Disposal)/, "Permit & site"]
    ],
    drywall: [
      [/dry(Board12|Board58|BoardMR|BoardSound)/, "Gypsum board"],
      [/dry(Screws|Adhesive)/, "Fasteners & adhesive"],
      [/dry(Mud|Tape|Bead|Sanding|FireCaulk|Acoustic|Texture)/, "Taping & finishing"],
      [/dry(Lift|Disposal)/, "Lift, bin & cleanup"]
    ],
    welding: [
      [/weld(Steel|Pipe|Alu|Stainless)/, "Base metal"],
      [/weld(Electrode|Wire|TigRod|Gas|Tungsten)/, "Filler & gas"],
      [/weld(Disc|PPE|Consumables)/, "Consumables & PPE"],
      [/weld(CWB|NDT|Machine|Mobilise|Paint)/, "Testing, machine & mobilise"]
    ]
  };
  var materialGroup = (trade, id) => {
    const rules = RULES[trade] || [];
    const hit = rules.find(([re]) => re.test(String(id || "")));
    return hit ? hit[1] : "Other materials";
  };
  var optionForMaterial = (trade, m) => ({
    value: m.id,
    label: m.label,
    group: materialGroup(trade, m.id),
    note: `${m.unit} \xB7 ${money(m.cost)}`
  });
  var materialOptionsFor = (trade, baseId) => {
    const rows = catalogueFor(trade);
    const group = baseId ? materialGroup(trade, baseId) : "";
    return rows.filter((m) => !group || materialGroup(trade, m.id) === group).map((m) => optionForMaterial(trade, m));
  };
  var materialById = (trade, id) => catalogueFor(trade).find((m) => m.id === id) || null;
  var productGroup = (label) => {
    const head = String(label || "").split(" \xB7 ")[0].trim();
    return head || "Products";
  };
  var productOptions = (trade, finishId) => {
    if (trade === "roofing" && typeof roofFinishBrandOptions === "function") {
      return roofFinishBrandOptions(finishId || "charcoal").map((b) => ({
        value: b.value,
        label: b.label,
        group: b.group || productGroup(b.label),
        note: b.note || brandNote(trade, b.value)
      }));
    }
    return (tradeOf(trade).products || []).map((label) => ({
      value: label,
      label,
      group: productGroup(label),
      note: brandNote(trade, label)
    }));
  };
  var EQUIPMENT = {
    roofing: [
      ["Tear-off & debris", ["Shingle tear-off machine", "Dump trailer", "Magnet sweeper", "Waste conveyor"]],
      ["Lifting & access", ["Ladder hoist", "Roof ladder", "Scaffolding", "Loading conveyor"]],
      ["Fastening & air", ["Coil roofing nailer", "Cap nailer", "Air compressor", "Hose & regulator kit"]],
      ["Safety & layout", ["Fall-arrest harness", "Guardrail system", "Laser roof measure", "Pitch & angle gauge"]]
    ],
    siding: [
      ["Cutting & forming", ["Siding brake", "Vinyl snips", "Circular saw", "Hole saw kit"]],
      ["Lifting & access", ["Pump jack", "Scaffolding", "Ladder stabiliser", "Material hoist"]],
      ["Fastening & sealing", ["Siding nailer", "Caulking gun", "Staple gun", "Air compressor"]],
      ["Safety & layout", ["Fall-arrest harness", "Guardrail system", "Laser level", "Stud finder"]]
    ],
    stone: [
      ["Mixing & cutting", ["Mortar mixer", "Masonry saw", "Angle grinder", "Diamond blade kit"]],
      ["Lifting & access", ["Stone lift", "Scaffolding", "Material hoist", "Mortar board stand"]],
      ["Fastening & finishing", ["Hammer drill", "Lath stapler", "Pointing trowel kit", "Joint raker"]],
      ["Safety & layout", ["Silica dust extractor", "Respirator", "Fall-arrest harness", "Laser level"]]
    ],
    solar: [
      ["Lifting & roof access", ["Panel lift", "Roof ladder", "Scaffolding", "Fall-arrest harness"]],
      ["Electrical testing", ["Multimeter", "Clamp meter", "IV curve tracer", "Insulation tester"]],
      ["Installation tools", ["Impact driver", "Crimping tool", "MC4 tool kit", "Rail cutting saw"]],
      ["Safety & commissioning", ["Rapid-shutdown tester", "Arc-flash PPE", "Drone roof scan", "Thermal camera"]]
    ],
    hvac: [
      ["Lifting & rigging", ["Furnace lift", "Appliance dolly", "Scaffolding", "Material hoist"]],
      ["Sheet metal", ["Sheet metal brake", "Aviation snips", "Duct crimper", "Rotary shear"]],
      ["Refrigeration & testing", ["Vacuum pump", "Recovery machine", "Manifold gauges", "Leak detector"]],
      ["Safety & controls", ["Combustion analyser", "CO monitor", "Respirator", "Thermostat programmer"]]
    ],
    electrical: [
      ["Access & lifting", ["Scaffolding", "Ladder", "Material lift", "Cable puller"]],
      ["Wiring & conduit", ["Fish tape", "Conduit bender", "Cable stripper", "Hole saw kit"]],
      ["Testing & safety", ["Multimeter", "Clamp meter", "Insulation tester", "Arc-flash PPE"]],
      ["Layout & finishing", ["Laser level", "Stud finder", "Label printer", "Crimping tool"]]
    ],
    plumbing: [
      ["Pipe cutting & joining", ["PEX expander", "Copper press tool", "Pipe cutter", "Soldering kit"]],
      ["Drain & vent", ["Drain snake", "Camera inspection reel", "Auger", "Pipe wrench set"]],
      ["Testing & water", ["Pressure test pump", "Leak detector", "Water meter key", "Dehumidifier"]],
      ["Access & safety", ["Scaffolding", "Appliance dolly", "Respirator", "Ppe kit"]]
    ],
    steam: [
      ["Boiler & rigging", ["Boiler lift", "Appliance dolly", "Pipe vise", "Chain hoist"]],
      ["Pipe & loop tools", ["Press tool", "PEX expander", "Pipe cutter", "Tube bender"]],
      ["Testing & controls", ["Combustion analyser", "Manifold gauges", "Multimeter", "Thermal camera"]],
      ["Safety & access", ["CO monitor", "Respirator", "Scaffolding", "Arc-flash PPE"]]
    ],
    carpentry: [
      ["Framing & cutting", ["Circular saw", "Miter saw", "Framing nailer", "Reciprocating saw"]],
      ["Lifting & access", ["Scaffolding", "Material lift", "Ladder", "Beam hoist"]],
      ["Layout & fastening", ["Laser level", "Rotary laser", "Impact driver", "Air compressor"]],
      ["Safety & site", ["Fall-arrest harness", "Dust extractor", "PPE kit", "Jobsite lighting"]]
    ],
    drywall: [
      ["Lifting & access", ["Drywall lift", "Scaffolding", "Stilts", "Material lift"]],
      ["Cutting & fastening", ["Drywall router", "Screw gun", "Utility knife", "Drywall square"]],
      ["Finishing", ["Mud mixer", "Automatic taper", "Sanding pole", "Corner tool kit"]],
      ["Safety & cleanup", ["Dust extractor", "Respirator", "Jobsite lighting", "Disposal bin"]]
    ],
    welding: [
      ["Welding machines", ["MIG welder", "TIG welder", "Stick welder", "Engine-driven welder"]],
      ["Cutting & prep", ["Plasma cutter", "Abrasive saw", "Angle grinder", "Beveling tool"]],
      ["Testing & positioning", ["NDT kit", "Weld gauge", "Pipe rotator", "Alignment clamps"]],
      ["Safety & rigging", ["Welding helmet", "Fume extractor", "Fire blanket", "Chain hoist"]]
    ]
  };
  var equipmentOptions = (trade) => [...EQUIPMENT[trade] || EQUIPMENT.roofing, ...ALBERTA_EQUIPMENT[trade] || []].flatMap(([group, items]) => items.map((label) => ({
    value: label,
    label,
    group,
    note: "Equipment"
  })));

