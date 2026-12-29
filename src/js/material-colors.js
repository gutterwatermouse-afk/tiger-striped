  // files/js/material-colors.js
  var swatch = (name, hex) => ({ value: name, label: name, hex });
  var ROOF_COLOURS = {
    GAF: [
      swatch("Charcoal", "#3b3b3c"),
      swatch("Slate", "#5a5f63"),
      swatch("Weathered Wood", "#7b6a56"),
      swatch("Hickory", "#6b5645"),
      swatch("Barkwood", "#5b4433"),
      swatch("Oyster Gray", "#9a958b"),
      swatch("Pewter Gray", "#7a7e80"),
      swatch("Golden Amber", "#8d6e4b")
    ],
    BP: [
      swatch("Charcoal", "#3d3d3e"),
      swatch("Weatherwood", "#7a6b5b"),
      swatch("Hickory", "#6d5748"),
      swatch("Oyster Gray", "#9b978d"),
      swatch("Sienna", "#805a44"),
      swatch("Black", "#262627")
    ],
    IKO: [
      swatch("Charcoal Grey", "#454648"),
      swatch("Harvard Slate", "#5f6468"),
      swatch("Weathered Wood", "#7c6c59"),
      swatch("Dove White", "#c9c6bd"),
      swatch("Brownstone", "#6a5444"),
      swatch("Dual Black", "#29292a")
    ],
    "Owens Corning": [
      swatch("Estate Gray", "#5d6163"),
      swatch("Onyx Black", "#252525"),
      swatch("Brownwood", "#675243"),
      swatch("Driftwood", "#8b8172"),
      swatch("Teak", "#7b5b42"),
      swatch("Desert Tan", "#a89275"),
      swatch("Sedona Canyon", "#8a5c45")
    ],
    Malarkey: [
      swatch("Midnight Black", "#242426"),
      swatch("Storm Gray", "#555a5e"),
      swatch("Weathered Wood", "#7a6a58"),
      swatch("Sienna", "#805541"),
      swatch("Old Oak", "#655541"),
      swatch("Natural Wood", "#8a7a62")
    ]
  };
  var SIDING_COLOURS = {
    Gentek: [
      swatch("White", "#f2f1ec"),
      swatch("Almond", "#e3dccb"),
      swatch("Desert Sand", "#cbb894"),
      swatch("Clay", "#a67c5f"),
      swatch("Sage", "#8a9a80"),
      swatch("Harbour Grey", "#7c878b"),
      swatch("Midnight Blue", "#33475c"),
      swatch("Black", "#2b2b2b")
    ],
    Royal: [
      swatch("White", "#f2f1ec"),
      swatch("Almond", "#e3dccb"),
      swatch("Beige", "#d5c7ac"),
      swatch("Clay", "#a67c5f"),
      swatch("Sage", "#8a9a80"),
      swatch("Harbour Blue", "#526d82"),
      swatch("Graphite", "#4a4d50")
    ],
    Kaycan: [
      swatch("White", "#f2f1ec"),
      swatch("Almond", "#e3dccb"),
      swatch("Desert Sand", "#cbb894"),
      swatch("Sage", "#8a9a80"),
      swatch("Blue", "#536d82"),
      swatch("Brown", "#695142"),
      swatch("Black", "#2b2b2b")
    ],
    CertainTeed: [
      swatch("White", "#f2f1ec"),
      swatch("Almond", "#e3dccb"),
      swatch("Sandstone", "#c9b695"),
      swatch("Sage", "#8a9a80"),
      swatch("Charcoal", "#4a4c4e"),
      swatch("Black", "#2b2b2b")
    ],
    Vinylbilt: [
      swatch("White", "#f2f1ec"),
      swatch("Almond", "#e3dccb"),
      swatch("Clay", "#a67c5f"),
      swatch("Sage", "#8a9a80"),
      swatch("Harbour Grey", "#7c878b"),
      swatch("Midnight Blue", "#33475c")
    ],
    "Ply Gem": [
      swatch("White", "#f2f1ec"),
      swatch("Almond", "#e3dccb"),
      swatch("Sand", "#cbb894"),
      swatch("Clay", "#a67c5f"),
      swatch("Gray", "#7c878b"),
      swatch("Black", "#2b2b2b")
    ],
    Mitten: [
      swatch("White", "#f2f1ec"),
      swatch("Almond", "#e3dccb"),
      swatch("Sand", "#cbb894"),
      swatch("Cedar", "#a67c5f"),
      swatch("Brown", "#695142"),
      swatch("Black", "#2b2b2b")
    ]
  };
  var STONE_COLOURS = {
    "Manufactured stone": [
      swatch("Aspen", "#b8ad99"),
      swatch("Buckskin", "#a78d6f"),
      swatch("Canyon", "#9a7658"),
      swatch("Fieldstone", "#8f8272"),
      swatch("Limestone", "#c4bcae"),
      swatch("Quartzite", "#b0a696"),
      swatch("Granite", "#6e6a65"),
      swatch("Slate", "#5d6367")
    ],
    "Natural stone": [
      swatch("Granite", "#6e6a65"),
      swatch("Limestone", "#c4bcae"),
      swatch("Quartzite", "#b0a696"),
      swatch("Slate", "#5d6367"),
      swatch("Sandstone", "#b5a284"),
      swatch("Marble", "#d5d3cc")
    ]
  };
  var SOLAR_COLOURS = {
    "Solar panel": [
      swatch("All black", "#1c1c1e"),
      swatch("Black frame \xB7 silver backsheet", "#33363a"),
      swatch("Black frame \xB7 white backsheet", "#4b4d4e"),
      swatch("Silver frame \xB7 white backsheet", "#c7c9c9")
    ]
  };
  var HVAC_COLOURS = {
    "HVAC equipment": [
      swatch("Powder-coated grey", "#8b8f91"),
      swatch("Graphite", "#3f4245"),
      swatch("White", "#e8e7e2"),
      swatch("Galvanized", "#b3b7b8"),
      swatch("Black", "#2a2b2c")
    ]
  };
  var ELECTRICAL_COLOURS = {
    "Electrical equipment": [
      swatch("White", "#f1f0ec"),
      swatch("Ivory", "#e8e2d3"),
      swatch("Black", "#2b2b2c"),
      swatch("Brushed nickel", "#b9bbbc"),
      swatch("Stainless", "#b5b8b9"),
      swatch("Grey", "#7d8082")
    ]
  };
  var PLUMBING_COLOURS = {
    Uponor: [
      swatch("Chrome", "#c9cdcf"),
      swatch("Brushed nickel", "#b7b9b7"),
      swatch("Matte black", "#2a2a2b"),
      swatch("White", "#eeece5"),
      swatch("Oil-rubbed bronze", "#4a3a2e")
    ],
    Copper: [
      swatch("Copper", "#b06f4c"),
      swatch("Brushed nickel", "#b7b9b7"),
      swatch("Chrome", "#c9cdcf"),
      swatch("Matte black", "#2a2a2b"),
      swatch("White", "#eeece5")
    ],
    Navien: [
      swatch("White", "#eeece5"),
      swatch("Stainless", "#b3b6b7"),
      swatch("Matte black", "#2a2a2b"),
      swatch("Chrome", "#c9cdcf")
    ],
    Rheem: [
      swatch("White", "#eeece5"),
      swatch("Stainless", "#b3b6b7"),
      swatch("Matte black", "#2a2a2b"),
      swatch("Brushed nickel", "#b7b9b7")
    ]
  };
  var STEAM_COLOURS = {
    Viessmann: [
      swatch("White jacket", "#e9e7e1"),
      swatch("Red jacket", "#9e3d35"),
      swatch("Blue jacket", "#335c7d"),
      swatch("Grey jacket", "#7f8487"),
      swatch("Black", "#2c2c2d")
    ],
    IBC: [
      swatch("White jacket", "#e9e7e1"),
      swatch("Blue jacket", "#335c7d"),
      swatch("Grey jacket", "#7f8487"),
      swatch("Black", "#2c2c2d")
    ],
    Navien: [
      swatch("White jacket", "#e9e7e1"),
      swatch("Grey jacket", "#7f8487"),
      swatch("Black", "#2c2c2d")
    ],
    "Weil-McLain": [
      swatch("Red jacket", "#9e3d35"),
      swatch("Blue jacket", "#335c7d"),
      swatch("Grey jacket", "#7f8487"),
      swatch("Black", "#2c2c2d")
    ],
    Lochinvar: [
      swatch("White jacket", "#e9e7e1"),
      swatch("Blue jacket", "#335c7d"),
      swatch("Grey jacket", "#7f8487"),
      swatch("Black", "#2c2c2d")
    ],
    Victaulic: [
      swatch("Galvanized", "#b1b5b6"),
      swatch("Red jacket", "#9e3d35"),
      swatch("Grey jacket", "#7f8487"),
      swatch("Black", "#2c2c2d")
    ]
  };
  var CARPENTRY_COLOURS = {
    "SPF #2 & Btr": [
      swatch("Natural SPF", "#d6bd92"),
      swatch("Cedar tone", "#b3835b"),
      swatch("Pressure-treated green", "#8b8b5e"),
      swatch("Primed white", "#e7e4dc"),
      swatch("Black", "#2c2c2d")
    ],
    "Steel stud": [
      swatch("Mill-finish steel", "#a8abad"),
      swatch("Galvanized", "#b8bcbd"),
      swatch("Primed grey", "#8e9193")
    ],
    Trex: [
      swatch("Composite grey", "#8b8d8c"),
      swatch("Composite brown", "#6f5542"),
      swatch("Cedar tone", "#b3835b"),
      swatch("Charcoal black", "#333536"),
      swatch("White", "#e7e4dc")
    ],
    Glulam: [
      swatch("Natural timber", "#c6a273"),
      swatch("Cedar tone", "#b3835b"),
      swatch("Clear lacquer", "#d8bd95"),
      swatch("Black stain", "#3b3531")
    ]
  };
  var DRYWALL_COLOURS = {
    "CGC Sheetrock": [
      swatch("White board", "#f1f0ec"),
      swatch("Grey fire-rated", "#9ea3a6"),
      swatch("Blue impact-rated", "#8da7bd"),
      swatch("Primed white", "#e7e4dc")
    ],
    "CGC Type X": [
      swatch("Grey fire-rated", "#9ea3a6"),
      swatch("White board", "#f1f0ec"),
      swatch("Blue impact-rated", "#8da7bd")
    ],
    "CertainTeed M2Tech": [
      swatch("Green moisture-resistant", "#9bbf9a"),
      swatch("White board", "#f1f0ec"),
      swatch("Grey fire-rated", "#9ea3a6")
    ],
    QuietRock: [
      swatch("Purple sound-dampening", "#a18eb5"),
      swatch("White board", "#f1f0ec"),
      swatch("Grey fire-rated", "#9ea3a6")
    ]
  };
  var WELDING_COLOURS = {
    "CSA W59": [
      swatch("Mill finish", "#a9acae"),
      swatch("Primed grey", "#8e9193"),
      swatch("Gloss black", "#282828"),
      swatch("Safety yellow", "#d5a52a")
    ],
    "ASME IX": [
      swatch("Mill finish", "#a9acae"),
      swatch("Primed grey", "#8e9193"),
      swatch("Gloss black", "#282828"),
      swatch("Safety yellow", "#d5a52a")
    ],
    "CSA W47.2": [
      swatch("Mill finish", "#a9acae"),
      swatch("Clear anodized", "#c1c4c5"),
      swatch("Gloss black", "#282828"),
      swatch("Custom RAL", "#6b7f95")
    ],
    "316L": [
      swatch("Mill finish", "#a9acae"),
      swatch("Brushed stainless", "#b9bcbd"),
      swatch("Gloss black", "#282828")
    ],
    "Field service": [
      swatch("Primed grey", "#8e9193"),
      swatch("Safety yellow", "#d5a52a"),
      swatch("Gloss black", "#282828")
    ],
    "Mild steel": [
      swatch("Mill finish", "#a9acae"),
      swatch("Primed grey", "#8e9193"),
      swatch("Gloss black", "#282828"),
      swatch("Custom RAL", "#6b7f95")
    ]
  };
  var TRADE_COLOURS = {
    roofing: { maker: "Roofing manufacturer", options: ROOF_COLOURS.GAF },
    siding: { maker: "Siding manufacturer", options: SIDING_COLOURS.Gentek },
    stone: { maker: "Stone manufacturer", options: STONE_COLOURS["Manufactured stone"] },
    solar: { maker: "Solar panel manufacturer", options: SOLAR_COLOURS["Solar panel"] },
    hvac: { maker: "HVAC manufacturer", options: HVAC_COLOURS["HVAC equipment"] },
    electrical: { maker: "Electrical manufacturer", options: ELECTRICAL_COLOURS["Electrical equipment"] },
    plumbing: { maker: "Plumbing manufacturer", options: PLUMBING_COLOURS.Uponor },
    steam: { maker: "Boiler manufacturer", options: STEAM_COLOURS.Viessmann },
    carpentry: { maker: "Framing material manufacturer", options: CARPENTRY_COLOURS["SPF #2 & Btr"] },
    drywall: { maker: "Gypsum manufacturer", options: DRYWALL_COLOURS["CGC Sheetrock"] },
    welding: { maker: "Welding material supplier", options: WELDING_COLOURS["CSA W59"] }
  };
  var first = (label) => String(label || "").split(" \xB7 ")[0].trim();
  var makerFor = (trade, product) => {
    const label = String(product || "");
    const brand2 = first(label);
    if (trade === "stone") return /natural/i.test(label) ? "Natural stone" : /panel/i.test(label) ? "Manufactured stone" : "Manufactured stone";
    if (trade === "solar") return brand2 || "Solar panel";
    if (trade === "hvac") return brand2 || "HVAC equipment";
    if (trade === "electrical") return ["Square D", "Siemens", "Eaton", "Schneider", "Leviton"].find((x) => label.includes(x)) || "Electrical equipment";
    if (trade === "plumbing") {
      if (/copper/i.test(label)) return "Copper";
      if (/tankless/i.test(label)) return "Navien";
      if (/heat-pump/i.test(label)) return "Rheem";
      if (/uponor|pex-a/i.test(label)) return "Uponor";
      return brand2 || "Plumbing manufacturer";
    }
    if (trade === "steam") {
      if (/Steam boiler/i.test(label)) return "Weil-McLain";
      if (/Combi/i.test(label)) return "Navien";
      if (/Snow-melt/i.test(label)) return "Lochinvar";
      if (/Commercial process/i.test(label)) return "Victaulic";
      if (/High-efficiency/i.test(label)) return "Lochinvar";
      if (/radiator/i.test(label)) return "IBC";
      if (/Glycol|Condensing boiler/i.test(label)) return "Viessmann";
      return brand2 || "Boiler manufacturer";
    }
    if (trade === "carpentry") return /basement/i.test(label) ? "Steel stud" : /deck/i.test(label) ? "Trex" : /timber/i.test(label) ? "Glulam" : "SPF #2 & Btr";
    if (trade === "drywall") return /Type X/i.test(label) ? "CGC Type X" : /Moisture/i.test(label) ? "CertainTeed M2Tech" : /Sound/i.test(label) ? "QuietRock" : "CGC Sheetrock";
    if (trade === "welding") {
      if (/Pipe spool/i.test(label)) return "ASME IX";
      if (/Aluminum/i.test(label)) return "CSA W47.2";
      if (/Stainless/i.test(label)) return "316L";
      if (/Mobile repair/i.test(label)) return "Field service";
      if (/Ornamental|Custom fabrication/i.test(label)) return "Mild steel";
      return "CSA W59";
    }
    return brand2 || "Manufacturer";
  };
  var paletteFor = (trade, maker) => {
    if (trade === "roofing") return ROOF_COLOURS[maker] || TRADE_COLOURS.roofing.options;
    if (trade === "siding") return SIDING_COLOURS[maker] || TRADE_COLOURS.siding.options;
    if (trade === "stone") return STONE_COLOURS[maker] || TRADE_COLOURS.stone.options;
    if (trade === "solar") return SOLAR_COLOURS["Solar panel"];
    if (trade === "hvac") return HVAC_COLOURS["HVAC equipment"];
    if (trade === "electrical") return ELECTRICAL_COLOURS["Electrical equipment"];
    if (trade === "plumbing") return PLUMBING_COLOURS[maker] || TRADE_COLOURS.plumbing.options;
    if (trade === "steam") return STEAM_COLOURS[maker] || TRADE_COLOURS.steam.options;
    if (trade === "carpentry") return CARPENTRY_COLOURS[maker] || TRADE_COLOURS.carpentry.options;
    if (trade === "drywall") return DRYWALL_COLOURS[maker] || TRADE_COLOURS.drywall.options;
    if (trade === "welding") return WELDING_COLOURS[maker] || TRADE_COLOURS.welding.options;
    return TRADE_COLOURS.roofing.options;
  };
  function colourOptions(trade, product) {
    const maker = makerFor(trade, product);
    const fin = trade === "roofing" && typeof roofFinishForProduct === "function" ? roofFinishForProduct(product) : null;
    const metalOrTileFinish = fin && fin.family !== "asphalt";
    const options2 = metalOrTileFinish ? (roofFinishPalette(product) || paletteFor(trade, maker)) : paletteFor(trade, maker);
    return { maker: metalOrTileFinish ? fin.label : maker, options: options2, defaultColour: options2[0]?.value || "" };
  }
  var defaultColour = (trade, product) => colourOptions(trade, product).defaultColour;
  var colourFor = (trade, product, selected) => {
    const info = colourOptions(trade, product);
    return info.options.some((o) => o.value === selected) ? selected : info.defaultColour;
  };
  var colourRow = (trade, product, selected) => {
    const info = colourOptions(trade, product);
    const value = colourFor(trade, product, selected);
    return info.options.find((o) => o.value === value) || info.options[0];
  };
  var colourChip = (trade, product, selected) => {
    const row2 = colourRow(trade, product, selected);
    if (!row2) return '<span class="tiny dim">\u2014</span>';
    return `<span style="display:inline-flex;align-items:center;gap:7px"><span style="width:13px;height:13px;border-radius:50%;background:${esc(row2.hex)};border:1px solid rgba(255,255,255,.35);flex:0 0 auto"></span><span style="font-weight:600">${esc(row2.label)}</span></span>`;
  };

