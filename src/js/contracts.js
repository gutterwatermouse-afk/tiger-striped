  // files/js/contracts.js
  var CONTRACT_TEMPLATE_VERSION = "2026-12-19";
  var DOC_PORTALS = {
    roofing: "Tiger Striped",
    siding: "Tiger Striped",
    stone: "Tiger Striped",
    solar: "Tiger Striped",
    hvac: "Tiger Striped",
    electrical: "Tiger Striped",
    plumbing: "Tiger Striped",
    steam: "Tiger Striped",
    carpentry: "Tiger Striped",
    drywall: "Tiger Striped",
    welding: "Tiger Striped",
    windows: "Tiger Striped",
    eavestrough: "Tiger Striped",
    painting: "Tiger Striped",
    insulation: "Tiger Striped",
    concrete: "Tiger Striped"
  };
  var DOC_TITLES = {
    roofing: "RESIDENTIAL ROOFING CONTRACT",
    siding: "RESIDENTIAL SIDING CONTRACT",
    stone: "MASONRY STONE VENEER CONTRACT",
    solar: "RESIDENTIAL SOLAR PV CONTRACT",
    hvac: "RESIDENTIAL HEATING & COOLING CONTRACT",
    electrical: "RESIDENTIAL ELECTRICAL CONTRACT",
    plumbing: "RESIDENTIAL PLUMBING CONTRACT",
    steam: "HYDRONIC & STEAM PIPING CONTRACT",
    carpentry: "RESIDENTIAL FRAMING & CARPENTRY CONTRACT",
    drywall: "DRYWALL SUPPLY & FINISH CONTRACT",
    welding: "STEEL FABRICATION & WELDING CONTRACT",
    windows: "RESIDENTIAL WINDOWS & DOORS CONTRACT",
    eavestrough: "RESIDENTIAL EAVESTROUGH CONTRACT",
    painting: "RESIDENTIAL PAINTING CONTRACT",
    insulation: "RESIDENTIAL INSULATION & AIR SEALING CONTRACT",
    concrete: "RESIDENTIAL CONCRETE FLATWORK CONTRACT"
  };
  var docTrade = (w) => DOC_PORTALS[w?.trade] ? w.trade : "roofing";
  var docPortal = (w) => DOC_PORTALS[docTrade(w)];
  var productOf = (w) => String(w?.product || "").trim() || tradeOf(docTrade(w)).products?.[0] || "the specified product";
  var pitchText = (w) => `${Number(w.pitch) || 6}/12 pitch`;
  var gstOn = (amount) => round2(Number(amount || 0) * 0.05);
  var qtyText = (w) => `${numFmt(w.bundles)} ${tradeOf(docTrade(w)).unitMany}`;
  var contractCompany = () => {
    const st = typeof get === "function" ? get() : null;
    const p = st?.profile || {};
    const rawPhone = String(p.phone || "").trim();
    const phone = rawPhone && !/[\u2022\u25cf]/.test(rawPhone) ? rawPhone : "1-587-914-6423";
    const email = String(p.contactEmail || "office@tigerstriped.ca").trim() || "office@tigerstriped.ca";
    const city = String(p.city || "").trim() || "Calgary";
    let address = String(p.address || "").trim();
    if (address && city && !new RegExp(city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i").test(address)) address += `, ${city}`;
    if (address && !/\b(Alberta|AB)\b/i.test(address)) address += ", Alberta";
    if (!address) address = `${city}, Alberta, Canada`;
    return {
      name: String(p.company || st?.roofing?.companyName || "Tiger Striped").trim() || "Tiger Striped",
      address,
      phone,
      email,
      city,
      gst: String(p.gstNo || "").trim(),
      signer: typeof ownerSigner === "function" ? ownerSigner() : "Tiger Striped office"
    };
  };
  var contractPlace = () => `${contractCompany().city}, Alberta, Canada`;
  var contractTradeDays = { roofing: 5, siding: 4, stone: 4, solar: 16, hvac: 5, electrical: 5, plumbing: 5, steam: 7, carpentry: 10, drywall: 7, welding: 5, windows: 8, eavestrough: 3, painting: 5, insulation: 2, concrete: 5 };
  var contractTargetDates = (w, signedAt) => {
    const trade = docTrade(w);
    const raw = String(signedAt || (typeof todayISO === "function" ? todayISO() : (/* @__PURE__ */ new Date()).toISOString())).slice(0, 10);
    const start = addDays(raw, trade === "solar" ? 30 : trade === "windows" ? 21 : 14);
    const days = contractTradeDays[trade] || 5;
    const completion = addDays(start, Math.ceil(days * 1.4) + (trade === "concrete" ? 7 : 0));
    return { start, completion };
  };
  var BUYER_RIGHT_TO_CANCEL = [
    "Buyer's Right to Cancel. You may cancel this contract from the day you enter into the contract until 10 days after you receive a copy of the contract. You do not need a reason to cancel.",
    "If you do not receive the goods or services within 30 days of the date stated in the contract, you may cancel this contract within one year of the contract date. You lose that right if you accept delivery after the 30 days. There are other grounds for extended cancellation. For more information, you may contact your provincial/territorial consumer affairs office.",
    "If you cancel this contract, the seller has 15 days to refund your money and any trade-in, or the cash value of the trade-in. You must then return the goods.",
    "To cancel, you must give notice of cancellation at the address in this contract. You must give notice of cancellation by a method that will allow you to prove that you gave notice, including registered mail, fax or by personal delivery."
  ];
  var wrapText = (text, width = 104) => {
    const words = String(text).split(/\s+/).filter(Boolean);
    const lines = [];
    let line2 = "";
    words.forEach((word) => {
      if (!line2) {
        line2 = word;
        return;
      }
      if (line2.length + 1 + word.length <= width) {
        line2 += ` ${word}`;
        return;
      }
      lines.push(line2);
      line2 = word;
    });
    if (line2) lines.push(line2);
    return lines.length ? lines : [""];
  };
  var scopeParas = (w) => {
    const trade = docTrade(w);
    const product = productOf(w);
    if (trade === "siding") {
      return [
        `Supply all labour, materials, equipment, fasteners, sealant and disposal for the re-cladding of the measured wall area at the property: removal of the existing cladding to the sheathing, inspection and repair of sheathing and framing that has deteriorated from water or impact, installation of a code-compliant water-resistive barrier lapped shingle-fashion with every penetration and termination taped, new flashing at every window, door, vent and wall intersection, starter strip, corner and J-channel trim, and installation of ${product} to ${numFmt(w.bundles)} ${tradeOf("siding").unitMany} of wall (${numFmt(w.areaSqft)} sq ft measured, ${w.wastePct ?? 10}% allowance for cuts, corners and openings).`,
        "Soffit, fascia, eavestrough and downpipe work is included only where the work order says so; anything else is quoted as a change order. The cladding is installed to the manufacturer's published detail manual and the National Building Code – 2023 Alberta Edition, including the required clearance above grade, roof lines and decks, and the expansion allowance at every panel end.",
        "Where the existing cladding hides rotted sheathing, failed flashing or missing building paper, the crew photographs the condition before covering it and reports it to the Owner the same day. Repair of that hidden condition is a change order under the concealed conditions clause."
      ];
    }
    if (trade === "stone") {
      return [
        `Supply all labour, materials, lath, fasteners, mortar, flashing and disposal for the installation of ${product} as an adhered manufactured stone veneer over ${numFmt(w.areaSqft)} sq ft of measured face area (${qtyText(w)}): surface preparation, weather-resistive barrier, corrosion-resistant lath, scratch coat, weep screed at the base of every wall, flashing at all transitions and penetrations, corner pieces, sills and lintels, and a full mortar bed with tooled joints, in accordance with the manufacturer's installation manual and the National Building Code – 2023 Alberta Edition.`,
        "The substrate must be sound, clean and within the manufacturer's flatness tolerance. Where it is not, the crew reports it before lath goes on, and the correction is a change order under the concealed conditions clause. Stone is laid from a single dye lot where the manufacturer supplies one, and the Owner accepts the natural variation in colour and texture that is inherent to the product.",
        "Penetrations, hose bibs, lights and outlets are returned to the finished face with the correct gaskets and flashing. Efflorescence, mortar smearing and construction dust are cleaned at completion in accordance with the manufacturer's cleaning instructions."
      ];
    }
    if (trade === "steam") {
      const zones = Number(w.bundles) || 0;
      return [
        `Supply all labour, materials, equipment, permits, ABSA registration and inspection for the hydronic and piping work at the property: ${product} serving ${numFmt(zones)} zones over ${numFmt(w.areaSqft)} sq ft of heated floor - the condensing boiler and its near-boiler headers, loops or radiators, manifold, circulators, expansion and air separation, glycol where required, controls, thermostats, venting and gas piping - and the ABSA certificate of inspection and mechanical permit.`,
        "The work is performed to the National Plumbing Code of Canada 2020 where it applies to the hydronic side, CSA B149.1 for the gas connection and venting, the ASME B31.1 and B31.3 piping standards for steel piping, the manufacturer installation manual and the Pressure Equipment Safety Regulation. The boiler design is registered with ABSA and the installation is inspected before operation.",
        "The Contractor fills, purges and pressure-tests the system before it is closed in, commissions the boiler with combustion analysis, gas pressure, flow and temperature rise, and gives the Owner the ABSA permit, the commissioning sheet, the warranty and the service schedule at completion."
      ];
    }
    if (trade === "drywall") {
      return [
        `Supply all labour, materials, fasteners, compound, tape, corner bead, texture where specified, equipment and disposal for the drywall work at the property: ${product} over ${numFmt(w.areaSqft)} sq ft of wall and ceiling surface, hung, taped, coated and sanded to the named level of finish, with the board type and thickness described in the attached takeoff.`,
        "The Work is performed to the National Building Code - 2023 Alberta Edition, the Gypsum Association GA-214 levels of finish and, on every rated assembly, the published ULC or GA-600 listing for that assembly - board type and thickness, stud gauge and spacing, fastener pattern, joint treatment and fire stopping. Any change to the assembly is submitted to the Owner before it is built.",
        "The Contractor protects floors and openings, controls dust with vacuum-assisted sanding and sealed work areas, leaves the surface ready for primer at the level quoted, and gives the Owner the board types used and the documentation for any fire-rated assembly at completion. Moisture-resistant board is not a waterproof membrane and does not replace the cement board or waterproofing behind tile."
      ];
    }
    if (trade === "carpentry") {
      return [
        `Supply all labour, materials, equipment, fasteners, connectors, permit and disposal for the framing work at the property: ${product} over ${numFmt(w.areaSqft)} sq ft of measured floor area - sill plate and floor system, walls, beams and headers, roof structure, sheathing, housewrap and flashing - with the studs, engineered joists, LVL or glulam beams, PSL posts, sheathing, trusses or rafters, hangers, ties and hold-downs described in the attached takeoff.`,
        "The Work is performed to the National Building Code - 2023 Alberta Edition as adopted under the Safety Codes Act, with engineered wood designed and installed to CSA O86 and the manufacturer's span tables and installation details. The building permit is included, and the Work is left ready for the framing inspection.",
        "Any beam, header or span that requires design is carried by an engineer's stamped drawing or by a manufacturer's published table, and a copy is given to the Owner. The Contractor keeps the frame dry and braced, corrects anything found out of plumb or square before sheathing, and hands the Owner the permit, the inspection record and the engineer's documents at completion."
      ];
    }
    if (trade === "welding") {
      return [
        `Supply all labour, materials, filler metal, shielding gas, equipment, qualification testing, inspection and disposal for the welding work at the property: ${product} over ${numFmt(w.areaSqft)} inches of finished weld - cutting, bevelling, fit-up, tacking, welding, grinding, testing and one coat of primer - with the steel, pipe, filler, gas, consumables, certification and mobilisation described in the attached takeoff.`,
        "Structural welding is performed to CSA W59 and, on structural work, by a company certified to CSA W47.1 with every welder qualified by the CWB for the process and position used. Pressure welding is performed to ASME BPVC Section IX under an ABSA-registered procedure with a qualified WPS and PQR on file. Aluminum work follows CSA W59.2 and CSA W47.2. All welding follows a written procedure specification; no weld is made outside it.",
        "The Contractor submits the WPS, the welder qualification records and the results of any non-destructive testing the code or the Owner requires, gouges out and re-welds any joint that fails inspection at its own cost, and gives the Owner the certification package at completion. Welding is hot work: the Contractor holds the permit, maintains the fire watch and controls fume in accordance with the OHS Code."
      ];
    }
    if (trade === "plumbing") {
      const fixtures = Number(w.bundles) || 0;
      return [
        `Supply all labour, materials, equipment, permits and inspection for the plumbing work at the property: a whole-house repipe to ${product}, and ${numFmt(fixtures)} fixtures over ${numFmt(w.areaSqft)} sq ft of finished floor - kitchen, laundry and the bathroom groups - with new potable supply pipe, stops and braided supplies, ABS or PVC drain and vent where it is opened, and the water heater set in a pan with its TPR valve, expansion tank and venting.`,
        "The work is performed to the National Plumbing Code of Canada 2020 and the Alberta STANDATA variations, under a plumbing permit held by a licensed plumbing contractor. The rough-in and final inspections are included in the Work, and every trap, vent, slope and cleanout is inspected before it is covered.",
        "The Contractor tests the system at working pressure before anything is closed in, gives the Owner the permit number, the inspection record and the water heater warranty at completion, and shows the Owner the main shut-off and every fixture stop."
      ];
    }
    if (trade === "electrical") {
      const circuits = Number(w.bundles) || 0;
      const service = (String(product || "").match(/(\d{3}) A/) || [])[1] || "200";
      return [
        `Supply all labour, materials, equipment, permits and inspection for the electrical work at the property: a ${service} A service and panel to ${product}, and ${numFmt(circuits)} branch circuits over ${numFmt(w.areaSqft)} sq ft of finished floor - general receptacles and lighting, kitchen, bath, laundry, range, dryer, smoke and CO interconnection, exterior and block-heater receptacles - with new copper branch cable, boxes, tamper-resistant devices and AFCI and GFCI protection where the Code requires it.`,
        "The service and every circuit are installed to the 2024 Canadian Electrical Code (26th edition) and the Alberta STANDATA variations, under an electrical permit held by a master electrician. The rough-in and final inspections are included in the Work, and the panel directory is labelled circuit by circuit.",
        "The Contractor confirms the load calculation to CEC 8-200 supports the service and the connected loads, bonds the service to the water and gas lines and the grounding electrodes to CEC 10-400, and gives the Owner the permit number, the inspection record and the panel schedule at completion."
      ];
    }
    if (trade === "hvac") {
      const tons = Number(w.bundles) || 0;
      const btu = hvacFurnaceBtu(w.areaSqft);
      return [
        `Supply all labour, materials, equipment, permits and disposal for the heating, cooling and sheet metal work at the property: removal of the existing heating appliance and cooling equipment, installation of ${product} - a ${Math.round(btu / 1e3)},000 BTU appliance with matched evaporator coil and outdoor unit sized to ${numFmt(tons)} ${tons === 1 ? "ton" : "tons"} of cooling for ${numFmt(w.areaSqft)} sq ft of conditioned floor area - a new plenum and transition, trunk and branch ductwork with takeoffs, boots and registers, return air and filter rack, thermostat, condensate disposal, refrigerant line set, electrical connection and disconnect, and Category IV venting, all sealed and commissioned.`,
        "The system is sized from a room-by-room heat loss to CSA F280 at the -30 C Alberta design temperature. The furnace covers the calculated loss and is not more than 130% of it; the cooling capacity is derived from the same calculation. Gas work is performed by a licensed gasfitter under a gas permit, electrical work under an electrical permit, and both inspections are closed out as part of the Work.",
        "Ductwork is fabricated and installed to SMACNA standards and sealed at every joint, with static pressure measured at commissioning. Venting is ULC-S636 PVC terminated to the clearances in CSA B149.1. The Owner is given the commissioning record - gas manifold pressure, temperature rise, static pressure, airflow and refrigerant charge - with the model and serial numbers at completion."
      ];
    }
    if (trade === "solar") {
      const kw = Number(w.bundles) || 0;
      const annual = Math.round(kw * 1260);
      return [
        `Design, permit and install a grid-tied rooftop photovoltaic array of ${numFmt(kw)} kW DC using ${product} at the property, including structural review of the mounting plane, flashed racking penetrations sealed to the roof assembly, module installation, DC stringing and labelling, inverter and rapid-shutdown equipment, AC interconnection and disconnect, monitoring gateway and commissioning. Modelled production is approximately ${numFmt(annual)} kWh per year.`,
        "The work is performed to the Canadian Electrical Code, the National Building Code – 2023 Alberta Edition, the Alberta Electrical Utility Code, the manufacturer's installation manual and the requirements of the authority having jurisdiction. All roof penetrations are flashed, sealed and warranted watertight for the life of the array.",
        `The ${numFmt(kw)} kW DC nameplate and the production estimate are based on the site review recorded on the work order. Shade added after signing, a change of retailer or wires owner, or a utility-imposed export limit can change the delivered result; the estimate is a modelled figure, not a guarantee of a specific bill.`
      ];
    }
    if (trade === "windows") {
      const openings = Number(w.bundles) || 0;
      return [
        `Supply all labour, materials, equipment, exterior capping, interior casing and jamb extensions, flashing, low-expansion foam, sealant, shims, fasteners, screens, hardware, permit allowance and disposal for the replacement of ${numFmt(openings)} ${openings === 1 ? "opening" : "openings"} at the property using ${product}, over ${numFmt(w.areaSqft)} sq ft of measured opening area.`,
        "For each opening the Work includes protection of the room and finishes, removal of the old unit and disposal, inspection of the rough opening for rot, water staining, failed flashing or sheathing gaps, sill pan and jamb and head flashing lapped over the weather-resistive barrier, setting, shimming, levelling and squaring the unit, fastening as the manufacturer requires, low-expansion foam and a continuous exterior sealant bead, exterior capping, interior jamb extension and casing, adjustment and testing of every sash, lock, screen and limiting device, cleaning, and handover of labels, warranty documents and care instructions.",
        "Any opening widened, added, converted to a door or changed for egress requires a permit and, where a header or beam changes, an engineer's design; that work is quoted as a change order before it starts. Where the new unit is a straight replacement in the same opening, the permit allowance is included only where the work order says a permit is required."
      ];
    }
    if (trade === "eavestrough") {
      return [
        `Supply all labour, materials, equipment, removal and disposal of the existing trough, and installation of ${numFmt(w.bundles)} linear ft of ${product} seamless eavestrough at the property, including corners, end caps, outlets, hidden hangers, sealant, rivets or screws, downspouts with top and bottom elbows, wall brackets, discharge extensions and cleanup.`,
        "Coil is formed on site to the measured wall lengths. Hangers are fixed into sound fascia at approximately 24 inches on centre, with a fall of approximately 1/16 inch per foot toward the outlets. Downspouts are discharged 4 to 6 feet from the foundation, or to a location shown on the work order, and never onto a sidewalk, lane or neighbouring property.",
        "The fascia and soffit are inspected once the old trough is removed. Soft, rotted or failed fascia is reported before new hangers are set and is corrected by change order. The finished run is water-tested from the high end, and every joint, outlet and downspout is checked before handover."
      ];
    }
    if (trade === "painting") {
      return [
        `Supply all labour, materials, equipment, protection, preparation, primer where required and two finish coats (unless the work order states another coat count) for the painting work at the property: ${product} over ${numFmt(w.areaSqft)} sq ft of measured surface area.`,
        "Preparation includes washing, scraping and sanding loose or flaking paint, filling nail holes and dents, caulking joints and gaps, spot-priming bare wood, repaired patches, knots and stains, and masking floors, fixtures, hardware and adjacent surfaces. Paint is applied at the manufacturer's stated spread rate, recoat time and temperature range, with a cut-in line and uniform finish.",
        "Exterior work is scheduled only when air and surface temperatures are within the product's published range, rising, and free of rain or direct hot sun during application and the recoat window. Where a home was built before 1990, the Contractor follows lead-safe work practices if lead paint may be disturbed, with extra care in pre-1960 homes where lead paint is more likely; testing or abatement beyond those practices is a change order. The Owner receives the colour, product code, sheen and leftover paint at completion."
      ];
    }
    if (trade === "insulation") {
      return [
        `Supply all labour, materials, equipment, respirators, polyethylene, baffles, air-seal foam or sealant, hatch cover, depth markers, permit allowance where required, and cleanup for the insulation and air-sealing work at the property: ${product} over ${numFmt(w.areaSqft)} sq ft of measured area.`,
        "The Work includes inspection and measurement of existing depth and type, air sealing of top plates, penetrations, the hatch, the chimney chase and recessed fixtures, installation or repair of eave baffles, removal and disposal of wet, contaminated or animal-soiled insulation where the work order scopes removal, sealing of the hatch and penetrations, and installation of insulation to the target R-value and depth stated in the work order, with depth markers and photographs.",
        "Ventilation paths and clearances around heat sources, flues and recessed lights are maintained as the code and manufacturer require. Insulation is not installed over a failed vapour barrier, a wet assembly or an unsafe heat source without written notice to the Owner and a change order."
      ];
    }
    if (trade === "concrete") {
      return [
        `Supply all labour, materials, equipment, forms, excavation, granular base, reinforcement, concrete, finishing, curing, control joints, permit allowance and disposal for the concrete flatwork at the property: ${product} over ${numFmt(w.areaSqft)} sq ft of measured slab area, with the thickness and finish stated in the work order.`,
        "The Work includes removal of topsoil and soft spots, shaping and compacting the subgrade, placing and compacting granular base, setting forms to the finished elevations and falls, placing reinforcement on chairs, placing air-entrained concrete at the specified strength, consolidating and striking off, finishing to the specified texture, cutting control joints within approximately 24 hours, curing for at least seven days, and sealing where the work order specifies a sealer.",
        "The finished surface falls away from the building at approximately 1 to 2 percent. Alberta One-Call locates are requested before any excavation, and the permit is obtained where a new slab or grade change requires one. Unmarked utilities or buried obstructions discovered after excavation are reported and corrected by change order."
      ];
    }
    return [
      `Supply all labour, materials, equipment and disposal for a complete tear-off and re-roof of the dwelling at the property: removal of the existing roofing to the deck, inspection of every sheathing panel with replacement of deteriorated sheathing included up to four sheets, installation of self-adhered ice and water membrane to the eaves (not less than 900 mm inside the interior face of the exterior wall), to both sides of every valley and around every penetration, synthetic underlayment over the full deck, new eave and rake drip edge, valley metal, step and counter flashing, pipe boots, ridge vent and hip and ridge cap, and installation of ${product} at a ${pitchText(w)} - ${qtyText(w)} - all to the National Building Code – 2023 Alberta Edition and the manufacturer's published installation instructions.`,
      "The crew strips, dries in and protects the building every working day. The deck is left watertight before the crew leaves the site, and the Owner is told the same day if the existing roof, deck or flashing is in worse condition than the work order assumed.",
      "Disposal of the removed roofing, nails and packaging is included, together with a magnet sweep of the lawn, driveway, walkways and gutters at completion. Any salvageable material remains the property of the Owner unless the work order states otherwise."
    ];
  };
  var specStandards = (w) => {
    const trade = docTrade(w);
    const product = productOf(w);
    const code = "National Building Code – 2023 Alberta Edition, 2nd printing, as adopted under the Safety Codes Act";
    const base = `All Work is performed in a good and workmanlike manner, with ${product} and the accessories, fasteners, membranes and sealants the manufacturer lists as part of its approved assembly, to the standards below and the manufacturer's current published installation instructions. Where a manufacturer's written instruction conflicts with the building code or another Applicable Law, the more demanding requirement governs. The Contractor does not substitute a different product, profile, colour or finish without the Owner's written approval.`;
    const list = {
      roofing: `Roofing is installed to the ${code}, CSA A123.21 where wind-uplift resistance is required, and the shingle manufacturer's published installation instructions, including the nailing pattern, ice and water membrane placement, underlayment, flashing, drip edge, ventilation and ridge and hip cap details.`,
      siding: `Siding is installed to the ${code} and the manufacturer's published detail manual, including the water-resistive barrier, flashing, starter strip, fastener pattern, panel clearances, trim and corner details.`,
      stone: `Stone veneer is installed to the ${code} and the manufacturer's published installation manual, including weather-resistive barrier, corrosion-resistant lath, scratch coat, weep screed, flashing, mortar bed, joint tooling and clearance from grade and roofs.`,
      solar: `Solar work is installed to the 2024 Canadian Electrical Code (26th edition), the Alberta Electrical Utility Code, the ${code}, the Micro-generation Regulation (Alta. Reg. 27/2008) and the manufacturer's installation manual. All roof penetrations are flashed, sealed and warranted watertight for the life of the array.`,
      hvac: `Heating and cooling work is installed to the ${code}, CSA B149.1 for gas and venting, CSA F280 for the heat-loss calculation, SMACNA duct construction standards where adopted by the contract, ULC-S636 for PVC venting where used, and the manufacturer's installation manual.`,
      electrical: `Electrical work is installed to the 2024 Canadian Electrical Code (26th edition) and the Alberta STANDATA variations, including load calculation to CEC 8-200 and bonding to CEC 10-400, by or under a master electrician holding the permit.`,
      plumbing: `Plumbing work is installed to the National Plumbing Code of Canada 2020 and the Alberta STANDATA variations, under a permit held by a licensed plumbing contractor, with all traps, vents, slopes and cleanouts inspected before they are covered.`,
      steam: `Hydronic and steam work is installed to the National Plumbing Code of Canada 2020 where it applies to the hydronic side, CSA B149.1 for gas, ASME B31.1 and B31.3 for steel piping, the Pressure Equipment Safety Regulation (Alberta), the ASME Boiler and Pressure Vessel Code where applicable, and the ABSA registration and inspection requirements.`,
      carpentry: `Framing is installed to the ${code}, CSA O86 for engineered wood, the engineer's stamped drawings where design is required, and the manufacturer's span tables and installation details.`,
      drywall: `Drywall is installed to the ${code}, Gypsum Association GA-214 for the named level of finish, and the published ULC or GA-600 listing for every rated assembly, including board type, thickness, fastener pattern and fire stopping.`,
      welding: `Welding is performed to CSA W59, CSA W59.2 where aluminum, CSA W47.1 and W47.2 for company and welder certification, CSA W47.3 where applicable, ASME BPVC Section IX for pressure work under an ABSA-registered WPS and PQR, the OHS Code for hot work, and the requirements of the CWB.`,
      windows: `Windows and doors are installed to the ${code}, the manufacturer's installation instructions, the NAFS performance label standard AAMA/WDMA/CSA 101/I.S.2/A440, and the safety-glazing and egress requirements of the code. Where an opening is widened or changed, the work is designed and permitted as required.`,
      eavestrough: `Eavestrough is formed and installed to the ${code}, the manufacturer's installation instructions and municipal lot-grading and drainage requirements, with fall toward the outlets and discharge away from the foundation.`,
      painting: `Painting is performed to the manufacturer's current technical data sheet, the ${code} where it applies to the building assembly, the federal Volatile Organic Compound Concentration Limits Regulations, and the OHS Code. Where lead-containing paint may be disturbed in a home built before 1990 (especially pre-1960), lead-safe work practices apply.`,
      insulation: `Insulation and air sealing are installed to the ${code}, the manufacturer's installation instructions and the target R-value and ventilation details in the work order, including air sealing, eave baffles, hatch sealing and clearances around heat sources.`,
      concrete: `Concrete flatwork is placed to the ${code}, CSA A23.1 and A23.2, the municipal lot-grading bylaw, and the specified mix, thickness, reinforcement, joint layout, slope and finish. Air-entrained concrete of the specified strength is ordered and ticketed as such, and curing is maintained for at least seven days.`
    };
    return [base, list[trade] || list.roofing];
  };
  var customerTerms = (w) => {
    const trade = docTrade(w);
    const t = tradeOf(trade);
    const pkg = typeof contractPackagesFor === "function" ? contractPackagesFor(w) : null;
    const pkgLabel = pkg && pkg.label ? pkg.label : "Better";
    const pkgProduct = (pkg && pkg.productLabel) || productOf(w);
    const product = pkgProduct || productOf(w);
    const termJob = pkgProduct && w.product !== pkgProduct ? { ...w, product: pkgProduct } : w;
    const book = customerPriceBook(w);
    const company = contractCompany();
    const price = book.price;
    const procurement = book.procurement;
    const officeFee = book.officeFee;
    const subtotal = book.subtotal;
    const gst = book.gst;
    const total = book.total;
    const qty = qtyText(w);
    const isSolar = trade === "solar";
    const pkgLine = `The Owner selected the ${pkgLabel} package for this Work${pkgProduct ? ` (${pkgProduct})` : ""}, and this Agreement is signed for that package at the Contract Price of ${money(total)} CAD including GST.`;
    const dates = contractTargetDates(w);
    const gstLine = company.gst ? ` The Contractor's GST registration number is ${company.gst}.` : "";
    const companyLine = `${company.name}, carrying on business in Alberta, with its business address at ${company.address}, telephone ${company.phone}, email ${company.email}.${gstLine}`;
    const ownerEmail = String(w.customerEmail || w.email || "").trim();
    const ownerLine = `${w.customer || "the Owner"}${ownerEmail ? ` (email ${ownerEmail})` : ""}, for the property at ${w.address}, ${w.city}, Alberta ${w.postal || ""} (the "Property")`;
    const warrantyLine = isSolar ? "thirty (30) years on workmanship and on every roof penetration, with the modules warranted by their manufacturer to at least 87% of nameplate at year 25." : "thirty (30) years on workmanship, measured from the date of Substantial Completion.";
    const quantityLine = trade === "solar" ? `${numFmt(w.bundles)} kW DC of nameplate capacity.` : trade === "hvac" ? `${numFmt(w.bundles)} tons of installed cooling capacity with a ${Math.round(hvacFurnaceBtu(w.areaSqft) / 1e3)},000 BTU appliance, over ${numFmt(w.areaSqft)} sq ft of conditioned floor area.` : trade === "electrical" ? `${numFmt(w.bundles)} branch circuits over ${numFmt(w.areaSqft)} sq ft of finished floor, on a ${(String(product || "").match(/(\d{3}) A/) || [])[1] || "200"} A service.` : trade === "plumbing" ? `${numFmt(w.bundles)} fixtures over ${numFmt(w.areaSqft)} sq ft of finished floor, on ${product}.` : trade === "steam" ? `${numFmt(w.bundles)} hydronic zones over ${numFmt(w.areaSqft)} sq ft of heated floor, on ${product}.` : trade === "carpentry" ? `${numFmt(w.areaSqft)} sq ft of floor area framed, on ${product}.` : trade === "drywall" ? `${numFmt(w.areaSqft)} sq ft of wall and ceiling board, on ${product}.` : trade === "welding" ? `${numFmt(w.weldInches ?? w.areaSqft)} inches of finished weld, on ${product}.` : trade === "windows" ? `${numFmt(w.openings ?? w.bundles ?? w.areaSqft)} ${(Number(w.openings ?? w.bundles ?? w.areaSqft) || 0) === 1 ? "opening" : "openings"}${Number(w.roughAreaSqft) > 0 ? ` over ${numFmt(w.roughAreaSqft)} sq ft of rough opening area` : ""}, on ${product}.` : trade === "eavestrough" ? `${qty} of formed trough, on ${product}.` : trade === "painting" || trade === "insulation" || trade === "concrete" ? `${numFmt(w.areaSqft)} sq ft of measured area, on ${product}.` : trade === "siding" || trade === "stone" ? `${numFmt(w.areaSqft)} sq ft of measured area, including a ${w.wastePct ?? (trade === "siding" ? 10 : 5)}% allowance for cuts, corners and openings.` : `${qty}, including a ${w.wastePct ?? 5}% allowance for cuts, hips, valleys and openings.`;
    const roofPitchNote = trade === "roofing" ? [
      `The roof is a ${pitchText(w)} slope: it rises ${Math.min(12, Math.max(2, Math.round((Number(w.pitch) || 6) * 10) / 10))} inches for every twelve inches it runs. The Contract Price already allows for that slope. A steeper roof carries more surface for the same floor area and takes longer to strip and shingle, and above 8/12 the crew works from roof jacks and a walkway on fall protection anchored at the ridge. No additional charge is made for the pitch after signing. Work stops in rain, frost or high wind; a weather stop is a delay under this Agreement, not a change to the Contract Price. The Owner must not walk on the roof at any pitch - a concern about the roof is raised with the Contractor, who inspects it.`
    ] : [];
    return [
      { h: "Buyer's right to cancel - statutory notice", p: BUYER_RIGHT_TO_CANCEL },
      { h: "Parties, property and contract date", p: [
        `This Agreement is made as of the date of electronic signature shown in the signature block (the "Effective Date"), at ${contractPlace()}, between ${companyLine} (the "Contractor") and ${ownerLine} (the "Owner").`,
        "The Owner confirms that the Owner is the registered owner of the Property, or is authorized in writing by the registered owner to order the Work, and that the Owner is at least 18 years of age and has the legal capacity to enter into this Agreement. The Owner acknowledges that they have had the opportunity to read this Agreement, to ask questions, and to obtain independent legal advice before signing.",
        `The Contractor's sales representative or contact for this Agreement is ${w.soldBy || w.createdBy || "the Tiger Striped sales desk"}, and the project is identified as work order ${w.id}.`
      ] },
      { h: "Recitals and contract documents", p: [
        `The Owner wishes to engage the Contractor to perform the Work at the Property. The Contractor operates a managed renovation platform on which the scope and price are measured and priced from the takeoff, the Work is offered to qualified partner subcontractors through a sealed-bid auction, the Owner signs this Agreement after the auction is awarded, the Contract Price is paid into escrow, and the Crew is assigned only after the escrow and supplier payment conditions in this Agreement are met.`,
        `The following documents form part of this Agreement (the "Contract Documents"): (a) this Agreement and its Schedules; (b) the Escrow Payment and Release Agreement referenced as ESC-${w.id} (the "Escrow Agreement"); (c) the signed work order, takeoff, scope list and specifications for work order ${w.id}; (d) each Change Order signed under this Agreement; and (e) any written approval or notice given under this Agreement.`,
        "If there is a conflict, the order of precedence is: (1) any mandatory provision of Applicable Law, including the Consumer Protection Act (Alberta) and the Prompt Payment and Construction Lien Act (Alberta); (2) this Agreement; (3) the Escrow Agreement; (4) the Schedules; and (5) the work order and takeoff. The Contractor is not bound by any oral statement, brochure, sales estimate or online representation that is not included in the Contract Documents, except where Applicable Law does not allow that exclusion."
      ] },
      { h: "Definitions and interpretation", p: [
        `In this Agreement: "Applicable Law" means the laws of Alberta and Canada that apply in Alberta, including the Consumer Protection Act (Alberta), the Prompt Payment and Construction Lien Act (Alberta), the Safety Codes Act, the Occupational Health and Safety Act (Alberta), the Electronic Transactions Act (Alberta) and the Personal Information Protection Act (Alberta), as amended. "Business Day" means a day other than a Saturday, Sunday or Alberta statutory holiday. "Change Order" means a written change order signed by both parties under this Agreement.`,
        `"Contract Price" means the total amount stated in the Contract Price clause, including the work price, procurement fee, office administration fee, GST and any approved Change Order. "Defect" means a failure of the Work to conform to the Contract Documents, Applicable Law or the standard of a reasonably skilled contractor performing similar work in Alberta. "Escrow" means the escrow account and records administered for this job under the Escrow Agreement. "GST" means the Goods and Services Tax at 5%. "Holdback" means any holdback required or permitted under the Prompt Payment and Construction Lien Act (Alberta).`,
        `"Property" means the land and dwelling at the address in this Agreement. "Proper Invoice" means a written invoice or payment request that contains the information required by section 32.1 of the Prompt Payment and Construction Lien Act (Alberta). "Substantial Completion" means the stage at which the Work is complete to the point the Owner can use it for its intended purpose, with only minor deficiencies outstanding, as recorded under the completion clause. "Warranty Period" means the thirty (30) year period described in the Workmanship Warranty clause and Schedule A. "Work" means the labour, materials, equipment, disposal, commissioning and documentation described in the Scope of Work clause and the work order, including approved changes. "Writing" includes email and records in the Contractor's portal.`,
        "Headings are for convenience only. The singular includes the plural and the plural includes the singular. A reference to a statute includes its regulations and amendments. \"Including\" means \"including without limitation\". A reference to a clause or Schedule is a reference to a clause or Schedule of this Agreement unless stated otherwise."
      ] },
      { h: "Scope of work", p: [pkgLine, ...scopeParas(termJob)] },
      { h: "Specifications and standards", p: [...specStandards(termJob), ...roofPitchNote] },
      { h: "Quantities, measurements and allowances", p: [
        `Quantities are stated as measured on site and recorded on the work order: ${quantityLine} The takeoff and quantity include the stated allowance for cuts, corners, hips, valleys, openings and other waste.`,
        `The product, colour, finish and profile are ${pkgProduct} under the ${pkgLabel} package${trade === "roofing" ? ` at a ${pitchText(w)}` : ""}. The Owner accepts normal manufacturer variation in colour, texture, granule, dye lot and surface finish. Field verification of dimensions before ordering is part of the Work; if field conditions differ from the measured takeoff, the difference is handled as a concealed condition or Change Order, not as a hidden charge.`,
        "Minor quantities of materials, accessories, fasteners and sealants may be substituted with equivalent or better products where the specified product is unavailable, if the substitution does not reduce quality or violate the manufacturer's assembly or the code; the Contractor notifies the Owner in writing before installing a substitute."
      ] },
      { h: "Contract price, taxes and exclusions", p: [
        `The total Contract Price is ${money(total)} CAD, including GST of ${money(gst)}. It is made up of the work price of ${money(price)} (including labour, materials, equipment, disposal and cleanup and the permits identified in the Scope of Work), the materials procurement fee of ${money(procurement)}, and the office administration fee of ${money(officeFee)}, for a subtotal of ${money(subtotal)} before GST. The price breakdown is also set out in Schedule C.`,
        `Sales tax: GST is charged at 5% under the Excise Tax Act (Canada).${company.gst ? ` The Contractor's GST registration number is ${company.gst}.` : ""} GST applies to the work price, the materials procurement fee, the office administration fee and every Change Order, and is shown separately on each invoice, receipt and Change Order. The GST included in the Contract Price is ${money(gst)}.`,
        "The Contract Price is a firm fixed price for the scope, quantities and standards in the Contract Documents. It is not an estimate, and no charge is made for the estimate, takeoff or measurement. The Contract Price does not include: (a) work the Owner requests after signing; (b) concealed conditions under the concealed conditions clause; (c) permits, fees or utility upgrades that the Scope of Work does not expressly include; (d) repair or removal of hazardous materials, structural defects or code deficiencies outside the scope; or (e) damage caused by the Owner or another party. Each such item must be authorized by a Change Order before the work is performed.",
        "The Contractor will refund or credit to the Owner any savings arising from the auction, a lower final job cost, a rate reduction or the profit share, including the GST on those savings, in accordance with the escrow clause and the Escrow Agreement. The Owner is not charged more than the Contract Price for the Work described in this Agreement."
      ] },
      { h: "Payment into escrow, supplier payment and completion release", p: [
        `The full Contract Price of ${money(total)} including GST is paid into the Escrow after the auction is awarded and this Agreement is signed. The Escrow money is the Owner's money held for the Work. It is not the Contractor's money, is not a deposit paid to the Contractor in advance, and does not become the Contractor's money merely because an invoice has been issued or paid. The Owner receives a receipt for every payment into Escrow. No separate deposit is collected and no payment outside the Escrow is due before the Work starts.`,
        isSolar ? `While the system is being installed and commissioned, the Contractor may draw only the exact amount of the material invoice for the equipment and materials delivered to the Property. The balance is released only after the system is commissioned and both the Owner and the Contractor have accepted the completed installation in writing or in the portal, with the final receipt filed then.` : `While the Work is running, the Contractor may draw only the exact amount of the material invoice for materials delivered to the Property, including GST, and only after the Contractor has paid that supplier invoice in full. The balance is released only after the Work is complete and both the Owner and the Contractor have accepted the completed Work to the standard in this Agreement; until then the money stays in Escrow.`,
        "No material money is released to the Contractor on account of a supplier invoice that the Contractor has not paid in full. The Contractor provides the office or escrow administrator with the paid supplier invoice, or the supplier's receipt or bank record, and a lien waiver from that supplier before any material draw is made. A material draw is limited to the exact paid invoice figure, including GST, and never exceeds the amount the Owner has paid into Escrow.",
        "No labour, overhead, procurement fee, office fee or margin is released from Escrow before completion and acceptance. If any part of the Work is deficient, damaged, incomplete or not to the standard in this Agreement, the completion release is held back until the Work is corrected and accepted by both the Owner and the Contractor. The Contractor cannot require the Owner to release Escrow for poor or incomplete work, and cannot ask the Owner to pay the Contractor outside the Escrow for that work.",
        "A Change Order is paid into Escrow before the changed work starts. The extra is held with the rest of the Escrow and is released only after the changed work is complete and accepted in the same way. It does not release early because the original Work was completed.",
        `The release conditions in this clause are written into the Escrow Agreement ESC-${w.id}. That agreement forms part of this Agreement, is signed by the same electronic signature, and governs every release from Escrow. The Owner is not required to release any amount that is the subject of a good-faith deficiency or dispute notice, and nothing in this Agreement reduces any right the Owner has under the Consumer Protection Act (Alberta) or the Prompt Payment and Construction Lien Act (Alberta).`
      ] },
      { h: "Lien holdback, prompt payment and statutory rights", p: [
        `The parties acknowledge that the Prompt Payment and Construction Lien Act (Alberta) (the "PPCLA") applies to this Agreement and the Work. The PPCLA gives the Owner the right and obligation to retain a holdback of 10% of the value of work actually done and materials actually furnished, for 60 days from the date of a certificate of substantial performance or completion if none is issued (90 days for work primarily related to concrete), and gives contractors, subcontractors and suppliers lien, prompt payment and adjudication rights.`,
        "A Proper Invoice must contain the information required by section 32.1 of the PPCLA. Subject to the PPCLA and any valid notice of dispute, the Owner must pay the undisputed amount of a Proper Invoice within 28 days after receiving it and must give a notice of dispute within 14 days after receiving it. The Contractor must pay its subcontractors in accordance with the PPCLA. A party may refer an eligible payment dispute to adjudication under the PPCLA within the time limits in the Act. The Contractor and its subcontractors and suppliers may register a construction lien within the time limits in the PPCLA.",
        "To the extent the PPCLA requires a Holdback, the Owner may retain it from any payment otherwise payable, including within the Escrow, and the Contractor will not request a release in contravention of the PPCLA. The Contractor will provide lien waivers from suppliers whose invoices are paid from Escrow and will pay its subcontractors and suppliers in accordance with the PPCLA. Nothing in this Agreement or the Escrow Agreement waives, limits or contracts out of any right or obligation under the PPCLA."
      ] },
      { h: "Commencement, schedule and completion dates", p: [
        isSolar ? `Design, permit and utility work take approximately four to six weeks; installation takes approximately two to four days on site; inspection and utility switch-on follow approximately two to four weeks after installation, subject to the utility's queue. The Owner receives at least forty-eight (48) hours' notice before the crew arrives.` : `The Work is scheduled to start within ten (10) Business Days after the Start Conditions are met, weather and permit permitting, and the Owner receives at least twenty-four (24) hours' notice before the crew arrives.`,
        `The "Start Conditions" are: (a) the auction has been awarded to a qualified partner; (b) this Agreement and the Escrow Agreement are signed; (c) the invoice has been issued; (d) the full Contract Price has been paid into Escrow; (e) any material invoice has been paid by the Contractor and the material release has been recorded; (f) the winning partner has signed the subcontractor agreement; and (g) the crew's daily safety sign-off is complete.`,
        `The target commencement date is ${fmtDate(dates.start, true)} and the target completion date is ${fmtDate(dates.completion, true)}, as shown in Schedule C. These dates are good-faith targets that assume normal weather, prompt access, timely permits and no concealed conditions or Owner-caused delay. They are extended automatically by any delay permitted under this Agreement. Time is not of the essence, but the Contractor will proceed diligently and keep the Owner informed of any change to the schedule.`,
        "The Contractor gives the Owner the crew lead's name and contact number before the first working day. A progress note and photographs are filed against the work order while the crew is on site, and the Owner is notified of any event that may change the schedule or price."
      ] },
      { h: "Delays, weather, suspension and force majeure", p: [
        "Roofing, siding, stone, windows, eavestrough and exterior painting stop in wind above 40 km/h, in lightning, in heavy rain or snow, on a wet or frosted surface, and below the manufacturer's minimum temperature without an approved cold-weather method. Work at height stops when visibility or surface conditions make fall protection unsafe. The Contractor is not in breach for a delay caused by weather, and no additional charge applies for a weather day.",
        "The Owner provides safe and reasonable access to the Property, parking for the crew and the disposal bin where local rules allow, and access to power and water for the duration of the Work. If access is restricted, unsafe or unavailable, the Contractor may suspend the Work and the schedule is extended by the period of delay.",
        "The Contractor is not liable for delay or failure caused by a labour dispute, supplier failure, material shortage, wildfire or wildfire smoke, flood, fire, extreme weather, utility outage, civil authority, public health order, epidemic or pandemic, change in law, or any other event beyond its reasonable control (a \"Force Majeure Event\"), provided the Contractor gives written notice within two (2) Business Days after it knows of the event, uses reasonable efforts to mitigate it, and resumes the Work when the event ends.",
        "If a Force Majeure Event, hidden condition, permit refusal or Owner-caused delay prevents substantial performance for more than thirty (30) consecutive days, either party may terminate this Agreement by written notice. On that termination, the Owner pays for Work properly performed and materials or custom items ordered for the Work that cannot be cancelled, the Contractor returns unused materials and releases any remaining Escrow to the Owner, and the rights and obligations that survive termination continue. Nothing in this clause limits the Owner's statutory cancellation rights or any right under the Consumer Protection Act (Alberta)."
      ] },
      { h: "Owner responsibilities, access and site conditions", p: [
        "The Owner removes or protects vehicles, patio furniture, valuables and fragile items from the work area, discloses any known leak, moisture, structural, electrical, plumbing, asbestos, lead, mould or other hazard, discloses any easement, covenant, permit restriction or underground service affecting the Work, and keeps children and pets clear of the work area, equipment and disposal bin. The Contractor is not responsible for loss of or damage to items left in the work area after being asked to remove them.",
        "The Owner must not direct the crew to vary the Work, perform work on the assembly, or permit any other trade to work on the completed assembly during the Warranty Period without the Contractor's written consent. The Owner must not enter the work area, climb ladders, scaffolding or the roof, or operate equipment without the crew lead's permission.",
        "The Owner maintains property insurance on the dwelling and its contents throughout the Work and for the Warranty Period, and gives the Contractor and its insurer access and cooperation reasonably required to inspect or repair the Work. The Owner must tell the crew lead immediately about any hazard on the Property - a service drop, a fragile roof, a dog, a septic field, an unmarked gas line or a hazardous material."
      ] },
      { h: "Concealed conditions and substrate repairs", p: [
        trade === "roofing" ? "The Contractor includes replacement of up to four sheets of deteriorated roof sheathing. If the deck, rafters, fascia or flashing prove to be in materially worse condition than a reasonable inspection could reveal, the crew photographs the condition, reports it to the Owner before covering it, and prices the correction in writing." : trade === "solar" ? "The mounting plane is inspected before racking is installed. If the roof or structure is not sound enough to carry the array, the Contractor reports it in writing and prices the correction before proceeding. Roof replacement needed for age rather than for the array is not included." : trade === "painting" ? "The Contractor inspects the surfaces during preparation. Where rot, moisture damage, failing substrate, lead paint or a coating that cannot be properly prepared is found, the crew photographs the condition, reports it to the Owner before proceeding, and prices the correction in writing." : trade === "concrete" ? "The Contractor inspects the subgrade and surface conditions before excavation. Where soft spots, buried debris, unmarked utilities, high groundwater, unsuitable fill or a grade condition outside the scope is found, the crew photographs it, reports it to the Owner before proceeding, and prices the correction in writing." : trade === "insulation" ? "The Contractor inspects the attic or wall cavity before insulating. Where wet or contaminated insulation, a failed vapour barrier, mould, rodent damage, blocked ventilation or an unsafe heat source is found, the crew photographs it, reports it to the Owner before covering it, and prices the correction in writing." : "The Contractor inspects the substrate once the existing finish or cladding is removed. If sheathing, framing, building paper, wiring, plumbing, moisture or flashing prove to be rotted, missing, unsafe or not to code, the crew photographs the condition and reports it before covering it, and the correction is priced in writing.",
        "The Owner may decline a concealed-condition repair. The Contractor then records the declined repair in writing and on the warranty record, and the warranty does not extend to a failure that the declined repair would have prevented. If the concealed condition makes the Work unsafe or unlawful, the Contractor may stop the affected Work until the condition is corrected by the Owner or by Change Order. The Contractor is not liable for a delay or failure caused by a concealed condition the Owner declines to correct."
      ] },
      { h: "Permits, inspections and regulatory approvals", p: [
        isSolar ? "The Contractor obtains the building and electrical permits, files the micro-generation application with the wires owner under the Micro-generation Regulation (Alta. Reg. 27/2008), books the electrical inspection and arranges the bi-directional meter. The system is not energized until the inspection passes and the utility authorizes connection. The Owner signs the utility consent and provides access for inspection." : "The Contractor obtains the permits the Work requires, books every inspection and leaves the permit documents on the job file. The Owner leaves the permit posted where the authority requires it and gives the inspector access on request. Where the Scope of Work states that a permit is excluded or the estimated permit fee is an allowance, the actual permit fee and any inspection re-booking caused by the Owner is a Change Order.",
        "If an inspection identifies a defect in the Work, the Contractor corrects it at its own cost and rebooks the inspection. If an inspection identifies a pre-existing condition outside the scope, the correction is a Change Order under the concealed conditions clause. The Contractor is not responsible for delay caused by an inspection authority, utility, permit office or other public body outside its reasonable control."
      ] },
      { h: "Change orders and variations", p: [
        "Any change to scope, product, colour, quantity, price or schedule must be agreed in writing (email or the Contractor's portal is sufficient) before the changed work is performed, and must state the price and the effect on the completion date. Verbal changes are not binding on either party. The Contractor's crew lead may record a field request, but the office must issue a written Change Order and the Owner must approve it before the changed work continues.",
        "The Contractor may decline a change that would compromise the warranty, the manufacturer's assembly, code compliance or worker safety. A Change Order is paid into Escrow before the changed work starts and is released only when the changed work is complete and accepted under the escrow clause. A form of Change Order is included as Schedule D."
      ] },
      { h: "Subcontractors, partner auction and assignment", p: [
        "The Contractor may perform the Work with a carefully selected partner subcontractor chosen through its sealed-bid auction and checked for licensing, insurance, WCB coverage and customer rating. The Contractor remains the Owner's single point of contact and is solely responsible to the Owner for the Work, the schedule, the safety of the site and the warranty, whatever partner performs the Work.",
        "Each partner is an independent subcontractor of the Contractor. The Owner is not a party to any agreement between the Contractor and its subcontractor and has no obligation to pay the subcontractor directly. The Owner may not assign this Agreement without the Contractor's written consent, which will not be unreasonably withheld, except to a purchaser of the Property who assumes the Owner's obligations in writing. The Contractor may assign this Agreement to a successor business that assumes its obligations in writing, and the warranty transfers with the Property under the warranty clause.",
        "The Contractor may use other trades or specialists on the Property where required by the scope, the code or a manufacturer's warranty, and remains responsible for coordinating their work. The Owner must not engage another contractor to perform work within the scope without the Contractor's written consent."
      ] },
      { h: "Insurance, WCB and safety", p: [
        "The Contractor carries $5,000,000 commercial general liability insurance, maintains WCB-Alberta coverage for every worker on the Property, and provides certificates on request. Every worker on site is covered by the Contractor or its subcontractor, never by the Owner. The Contractor and its subcontractors hold the licences and certificates the Work requires, including a master electrician for electrical work, a licensed plumbing contractor for plumbing work, a licensed gasfitter for gas work and the ABSA qualification for pressure work.",
        "No worker starts on the Property without a written fall protection plan and a site safety plan for that day. Every worker signs the daily safety sign-off before work starts, and the sign-off is filed against the work order. The Contractor follows the Occupational Health and Safety Act (Alberta) and OHS Code, and may stop work at any time for an unsafe condition without penalty.",
        "The Owner must keep the work area clear, keep children and pets away, and tell the crew lead immediately about any hazard on the Property. The Owner must not enter a work area, roof, scaffold or excavation that has been barricaded or marked unsafe. If a worker is injured or a dangerous incident occurs, the Contractor reports it as required by law and notifies the Owner and its insurer."
      ] },
      { h: "Workmanship warranty", p: [
        `The Contractor warrants its workmanship for ${warrantyLine} If a defect in workmanship appears during the Warranty Period, the Contractor repairs or replaces it at its own cost, using the same or an equivalent product, with no charge for labour, materials, access or disposal, subject to the exclusions and process in the warranty clause, the exclusions clause and Schedule A.`,
        "The warranty is given by the Contractor, not by the crew or the partner. The Owner calls the office, not the installer, and the Contractor remains responsible even if the installing crew no longer works with it. A repaired or replaced area carries a new thirty (30) year workmanship warranty from the date of the repair; the rest of the assembly keeps its original term. The warranty transfers to a subsequent owner of the Property under Schedule A.",
        "Schedule A to this Agreement forms part of it and sets out what is covered, what is excluded, the Owner's maintenance obligations and the claim process."
      ] },
      { h: "Manufacturer warranties and product documentation", p: [
        `The Contractor registers the manufacturer warranty for ${product} in the Owner's name where the manufacturer permits it, and leaves the manufacturer's warranty documents, product labels, batch numbers and care instructions with the Owner at completion.`,
        "Manufacturer warranties are separate from, and in addition to, the workmanship warranty. The Contractor assists the Owner with a manufacturer claim during the first two years after Substantial Completion at no charge, including the photographs, batch labels and installation records the manufacturer requires. The manufacturer is not the Contractor's agent and its warranty terms are its own."
      ] },
      { h: "Warranty exclusions, maintenance and notice of defects", p: [
        trade === "solar" ? "The warranty does not cover damage from hail, wind above the rated load, lightning, flood, fire, vandalism, impact, snow or ice falling from an adjacent roof, a utility event, a change to the array by others, added shade from new construction or trees, rodent damage, or the Owner's failure to keep the array clear and the monitoring connected." : trade === "concrete" ? "The warranty does not cover cracking within control joints or hairline shrinkage cracks, damage from de-icing salt, heavy vehicles beyond the specified load, grading or drainage changes by others, tree roots, earthquake, flood, fire, impact, or work by anyone other than the Contractor." : trade === "painting" ? "The warranty does not cover normal wear, fading, chalking, mildew, blistering or peeling caused by moisture, structural movement, failed substrate, lead paint left in place, or a surface that was not prepared as required after the Owner declined the preparation, or damage from cleaning chemicals, abrasion or work by others." : "The warranty does not cover damage from hail, wind storms above the product's rated wind speed, falling objects, foot traffic by others, animals, fire, flood, lightning, building settlement or structural movement, a failed or altered substrate, ponding caused by blocked drains or gutters, ice dams caused by heat loss or ventilation faults inside the building, or work, repair or alteration performed by anyone other than the Contractor.",
        "The warranty does not cover cosmetic changes that do not affect performance - normal granule loss on a new roof, slight colour variation between stone, siding, paint or concrete runs, chalking, mortar efflorescence, hairline mortar or concrete cracks, or the natural weathering of sealant and caulking, which is a maintenance item.",
        "The Owner keeps the assembly clear of debris, keeps gutters, downspouts, roof drains and valleys flowing, keeps vents and soffits unobstructed, avoids pressure washing and walking on the finished surface, and fixes the source of any condensation, interior moisture, attic heat or drainage problem. The Owner gives the Contractor written notice of a defect within a reasonable time of discovering it, and before the defect is made worse by continued use or another trade. The Contractor may inspect the Work before any repair by others. The warranty does not extend any limitation period."
      ] },
      { h: "Completion, deficiency walkthrough and acceptance", p: [
        "At Substantial Completion the crew lead walks the Work with the Owner, records every deficiency on a written list, and files it against the work order with photographs. The Contractor corrects every listed deficiency within fifteen (15) Business Days, weather and material availability permitting, and cleans the site.",
        "Completion Acceptance requires both (a) the Owner's acceptance of the Work in writing or in the portal, and (b) Tiger Striped's quality acceptance in writing or in the portal after inspecting the Work and confirming that the punch list is closed, the supplier invoice is paid and the site is clean. Acceptance must not be unreasonably withheld. Signing the completion record acknowledges the Work is complete; it does not waive the warranty or any right the Owner has in respect of a latent defect. If the Owner considers that the Work is not ready for acceptance, the Owner must give written notice of the specific deficiencies, and the Contractor must be given a reasonable opportunity to correct them before the dispute is referred under the dispute resolution clause.",
        "The Contractor may issue a certificate of substantial performance under the Prompt Payment and Construction Lien Act (Alberta) when the Work meets the statutory test, and post or deliver it as the Act requires. Risk of loss of the Work remains with the Contractor until Substantial Completion, except for loss caused by the Owner or the Owner's property insurer; the Owner's property insurance remains in force throughout."
      ] },
      { h: "Damage, indemnity and limitation of liability", p: [
        "The Contractor is responsible for direct physical damage to the Property caused by its negligence, its breach of this Agreement or a defect in its Work, and will repair or pay for that damage. The Contractor indemnifies the Owner against direct loss, damage and reasonable legal costs arising from the Contractor's negligence, breach of this Agreement or wilful misconduct in performing the Work, subject to the limitations in this clause.",
        "The Owner indemnifies the Contractor against loss, damage and reasonable legal costs arising from the Owner's negligence, breach of this Agreement, undisclosed hazard, or interference with the Work, except to the extent caused by the Contractor's negligence or breach.",
        "Neither party is liable for indirect or consequential loss, including loss of rent, loss of use, loss of profit, loss of production or bill savings, or diminution in value, except where the law does not allow that limit. The Contractor's total aggregate liability under this Agreement is limited to the Contract Price, except for bodily injury, death, fraud, gross negligence, wilful misconduct, or any other liability that cannot be limited by law. This limitation does not limit the Contractor's obligation under the warranty to repair or replace a covered workmanship defect.",
        "Where the Owner's property insurance responds to a loss, the Owner looks to that policy first and the Contractor cooperates with the adjuster. Nothing in this Agreement excludes, limits or waives a right the Owner has under the Consumer Protection Act (Alberta), the Prompt Payment and Construction Lien Act (Alberta) or any other consumer legislation that applies and cannot be excluded by agreement."
      ] },
      { h: "Cancellation, refunds and termination", p: [
        "The Owner may cancel this Agreement without reason from the day it is entered into until ten (10) days after the Owner receives a copy of the signed Agreement, as stated in the Buyer's Right to Cancel notice in this Agreement. Cancellation may be given in writing by email to the Contractor's address in this Agreement, by registered mail or by personal delivery. On a cancellation under that right, the Contractor refunds the Owner's money within fifteen (15) days, less only a deduction expressly permitted by the Consumer Protection Act (Alberta), and returns any trade-in or its cash value.",
        "After the ten (10) day period, the Owner may cancel this Agreement by written notice. The Owner then pays for Work properly performed and materials or custom items ordered for the Work that cannot be cancelled, valued at the Contract Price or by actual documented cost where the Work is incomplete, plus reasonable demobilization cost, and the Contractor returns unused materials and releases any remaining Escrow to the Owner. If the Owner cancels after the crew has started, the Contractor provides a written reconciliation of the Work in place, materials, Change Orders, savings and any refund.",
        "The Contractor may suspend or terminate the Work before or during performance if the Property is not accessible or safe, a permit is refused, a concealed condition makes the Work unsafe or unlawful, the Owner fails to pay an undisputed amount or fund a Change Order, the Owner interferes with the Work, or the Owner breaches this Agreement and fails to cure the breach within ten (10) Business Days after written notice. On a Contractor termination, the Contractor is paid for Work properly performed and non-cancellable materials, and refunds the unused balance of the Escrow.",
        "Nothing in this clause limits the Owner's rights under the Consumer Protection Act (Alberta), including extended cancellation rights, the right to cancel without penalty where an unfair practice is found, the right to complain to Service Alberta, or the Contractor's obligation to perform the Work with reasonable skill and care. The Contractor's lien rights and the parties' rights under the Prompt Payment and Construction Lien Act (Alberta) survive cancellation or termination."
      ] },
      { h: "Dispute resolution, adjudication and governing law", p: [
        "The parties first try to resolve any dispute by good-faith discussion between the Owner and the Contractor's office manager within fifteen (15) Business Days after written notice of the dispute. If that fails, either party may propose mediation in Alberta, with the mediator's fee shared equally. The parties may continue to perform their obligations while a dispute is being discussed, except that the Owner may withhold a disputed amount in good faith and the Contractor may withhold the affected work or warranty repair to the extent the dispute makes it unsafe or impractical to proceed.",
        "If mediation does not resolve the dispute, either party may start a proceeding in the Alberta Court of Justice or the Court of King's Bench of Alberta, as the amount in dispute requires. Nothing in this Agreement requires the Owner to submit to arbitration, and nothing prevents either party from using the prompt payment, lien or adjudication process under the Prompt Payment and Construction Lien Act (Alberta) or from seeking urgent relief to protect property, safety or a lien right.",
        "This Agreement is governed by the laws of Alberta and the laws of Canada that apply in Alberta. The parties submit to the exclusive jurisdiction of the courts of Alberta, subject to any statutory tribunal or adjudication process that applies. Nothing in this clause extends or shortens a limitation period."
      ] },
      { h: "Privacy, records and confidentiality", p: [
        "The Contractor collects, uses and discloses the Owner's name, contact details, property address, payment and job records, photographs and other personal information for the purposes of performing this Agreement, administering the auction and Escrow, coordinating the subcontractor, honouring the warranty, maintaining safety records, meeting tax and accounting obligations, responding to a claim and complying with Applicable Law. This collection, use and disclosure is governed by the Personal Information Protection Act (Alberta) (PIPA).",
        "The Contractor does not sell the Owner's personal information. The Contractor shares it only with the partner subcontractor, the escrow or payment provider, the Contractor's insurer and professional advisers, and a public authority or court where the law requires or permits it, or where the Owner consents. The Contractor uses reasonable security safeguards and requires service providers to protect the information to a comparable standard.",
        "Photographs of the Work are kept on the job file as warranty and quality evidence. The Contractor may use photographs that do not identify the Owner or the Property address for training, insurance and quality review, and will not publish photographs that identify the Owner, the Property or the interior of the home without the Owner's written consent. The Owner may ask for access to or correction of the Owner's personal information by contacting the Contractor's privacy contact at the email address in this Agreement. The Contractor retains records for the longer of the Warranty Period, the period required by tax and limitation law, and any period required for a claim or lien."
      ] },
      { h: "Notices", p: [
        `A notice under this Agreement is given in writing by email, hand delivery or courier to the addresses in this Agreement or on the work order. Notices to the Contractor go to ${company.email} and ${company.address}, attention: Office Manager. Notices to the Owner go to the Owner's email and Property address in this Agreement, or to the contact details updated in the Owner's portal.`,
        "A notice sent by email before 5:00 p.m. Mountain Time on a Business Day is treated as received that day, and otherwise on the next Business Day. A notice delivered by hand or courier is treated as received on delivery or, if delivery is refused, on the next Business Day. Either party may change its notice address by written notice to the other.",
        "A notice of a warranty claim, a cancellation, a deficiency, a dispute, a notice of non-payment or a notice under the Prompt Payment and Construction Lien Act (Alberta) must be in writing to be effective under this Agreement or the Act. The parties may use the forms required by the Prompt Payment and Adjudication Regulation (Alberta) where applicable."
      ] },
      { h: "Electronic signatures, counterparts and acknowledgements", p: [
        "The parties agree to sign this Agreement electronically under the Electronic Transactions Act (Alberta). A typed name in the signature block, or an electronic signature applied through the Contractor's portal or a recognized electronic signature service, has the same effect as a handwritten signature. The parties agree to receive, store and rely on electronic copies of this Agreement and its Schedules, and either party may rely on the Contractor's stored copy as evidence of the signed Agreement.",
        "This Agreement may be signed in counterparts, each of which is an original and all of which together form one agreement. Each party confirms that it has read and understands the Agreement, that its signatory is authorized to bind that party, and that it has had the opportunity to obtain independent legal advice. The Owner confirms that no one has made a promise, warranty or representation about the Work that is not written in this Agreement or the Contract Documents.",
        "A party who signs on behalf of the other party confirms that it has that party's express written consent, recorded and attached to the signed Agreement or the work order file. Signing on behalf does not change the parties or any term of this Agreement."
      ] },
      { h: "General provisions", p: [
        "This Agreement, its Schedules, the Escrow Agreement and the work order it refers to are the entire agreement between the parties and replace any earlier quote, conversation, estimate or representation about the Work. No amendment is binding unless it is in writing and signed by both parties, except a Change Order signed as provided in this Agreement.",
        "If any clause or part of a clause is found unenforceable or invalid, the rest of this Agreement remains in force and the parties will replace the invalid part with a valid provision that most closely reflects its purpose. A party who does not enforce a term on one occasion does not waive the right to enforce it later. The waiver of a breach must be in writing.",
        "The Contractor is an independent contractor and not the Owner's employee, agent, partner or joint venturer. Nothing in this Agreement creates a partnership, agency, trust (except the Escrow expressly created by the Escrow Agreement) or employment relationship. Except for the indemnified persons expressly named in this Agreement, no third party has a right to enforce this Agreement. The provisions about warranty, indemnity, limitation of liability, privacy, confidentiality, payment, holdback and dispute resolution survive completion, termination or cancellation to the extent necessary to give them effect.",
        "The parties will do all things reasonably necessary and sign further documents reasonably requested to give effect to this Agreement, including applications, consents, lien waivers, receipts and acceptance records. This Agreement is written in English, and the English version governs. The parties acknowledge that this Agreement was prepared for the Contractor's use and should be reviewed by a lawyer before it is relied on as a final legal document."
      ] }
    ];
  };
  var contractorTerms = (w, facts = {}) => {
    const trade = docTrade(w);
    const t = tradeOf(trade);
    const product = productOf(w);
    const company = contractCompany();
    const subName = String(facts.company || "the Subcontractor").trim() || "the Subcontractor";
    const contact = String(facts.contact || "").trim() || "the Subcontractor's principal";
    const total = Number(facts.total) || 0;
    const rate = Number(facts.rate) || 0;
    const qty = qtyText(w);
    const isSolar = trade === "solar";
    const dates = contractTargetDates(w, facts.signedAt);
    const gstReg = company.gst ? ` The Company's GST registration number is ${company.gst}.` : "";
    return [
      { h: "Parties and contract documents", p: [
        `This Partner Subcontractor Agreement (the "Agreement") is made as of the date of electronic signature in the signature block (the "Effective Date"), at ${contractPlace()}, between ${company.name}, with its business address at ${company.address}, telephone ${company.phone}, email ${company.email}${gstReg} (the "Company"), and ${subName}, ${contact ? `attention ${contact}, ` : ""}${facts.contact ? "" : "having its contact details on file with the Company, "}carrying on business as an independent contractor in Alberta (the "Subcontractor"). The Company and the Subcontractor are each a "Party" and together the "Parties".`,
        `The Company has awarded work order ${w.id} at ${w.address}, ${w.city}, Alberta${w.postal ? ` ${w.postal}` : ""} (the "Property") to the Subcontractor through its sealed-bid auction. The following documents form part of this Agreement: (a) this Agreement and its Schedules; (b) the bid, bid sheet and work order for ${w.id}; (c) the scope of work and scope sequence attached as Schedule B; (d) the workmanship warranty attached as Schedule A; (e) each written Change Order; and (f) the Company's platform rules, fee schedule and rating standard as published in the portal at the time of the bid. If there is a conflict, the order of precedence is: mandatory Applicable Law; this Agreement; the work order and bid; the Schedules; the platform rules.`,
        `The Subcontractor confirms that it has read the work order, the bid and this Agreement, that it holds all licences, insurance and WCB coverage the Work requires, and that the person signing is authorized to bind the Subcontractor. The Subcontractor has had the opportunity to obtain independent legal advice before signing.`
      ] },
      { h: "Recitals, engagement and independent status", p: [
        `The Company contracts with homeowners for renovation work under customer contracts in its own name. The Subcontractor is a carefully selected partner in the Company's network and is held in the highest regard. "Partner" is a service and marketing designation only. It does not create a partnership, joint venture, agency, franchise, employment or fiduciary relationship.`,
        `The Subcontractor is an independent contractor. The Subcontractor supplies its own tools, equipment, vehicles, transportation, supervision, crew, payroll, source deductions, CPP and EI contributions, WCB premiums and business expenses; controls the manner and means of performing the Work; sets its own hours subject to the schedule in this Agreement; may work for other customers; and is not an employee of the Company. Nothing in this Agreement obliges the Company to offer any particular volume of work or any work at all, and nothing obliges the Subcontractor to bid on any job.`,
        `The Subcontractor is solely responsible for the acts and omissions of its employees, workers, sub-tier subcontractors and agents. The Subcontractor must not represent itself as an employee or agent of the Company, must not sign or modify a customer contract, and must not make a promise, warranty, discount or representation to the Owner that is not in the customer contract.`
      ] },
      { h: "Definitions and interpretation", p: [
        `In this Agreement: "Applicable Law" means the laws of Alberta and Canada that apply in Alberta, including the Prompt Payment and Construction Lien Act (Alberta) (the "PPCLA"), the Occupational Health and Safety Act (Alberta) and OHS Code, the Workers' Compensation Act (Alberta), the Safety Codes Act, the Personal Information Protection Act (Alberta) ("PIPA"), the Electronic Transactions Act (Alberta) and the Arbitration Act (Alberta), as amended. "Business Day" means a day other than a Saturday, Sunday or Alberta statutory holiday.`,
        `"Company Acceptance" means the Company's written or portal-recorded acceptance of the Work after inspection and verification that the Work is complete and the punch list is closed. "Owner" means the homeowner who contracted with the Company for the Work. "Owner Acceptance" means the Owner's written or portal-recorded acceptance of the completed Work under the customer contract. "Completion" means the date both Owner Acceptance and Company Acceptance are recorded. "Subcontract Price" means the labour price stated in this Agreement, before GST, subject to approved Change Orders. "Holdback" means the 10% holdback required or permitted under the PPCLA. "Proper Invoice" has the meaning given in section 32.1 of the PPCLA. "Work" means the labour, equipment, supervision, craftsmanship, safety measures and documentation the Subcontractor must supply for work order ${w.id} under the Scope of Work and Schedule B. "Escrow" means the escrow account and records administered by the Company for the Owner under the customer contract and escrow agreement.`,
        `Headings are for convenience only. The singular includes the plural. "Including" means "including without limitation". A reference to a statute includes its regulations and amendments. A reference to a clause is to a clause of this Agreement unless stated otherwise.`
      ] },
      { h: "Scope of work", p: [
        `The Subcontractor will supply the labour, supervision, equipment, small tools, consumables, safety supplies and quality control to perform the Work at the Property in accordance with this Agreement, the work order and Schedule B: ${qty} of ${product}${trade === "roofing" ? ` at a ${pitchText(w)}` : ""}.`,
        ...scopeParas(w),
        isSolar ? `The Subcontractor is responsible for racking, module installation, DC and AC wiring, rapid-shutdown equipment, disconnects, labelling, string testing, commissioning and monitoring setup, all to the 2024 Canadian Electrical Code and the manufacturer's installation manual. The Subcontractor must hold, or work under, an Alberta electrical contractor licence with a master electrician on every crew. The system is not energized until the electrical inspection passes and the utility authorizes connection.` : `The Subcontractor performs the Work in the sequence in Schedule B, coordinates with the Company's office, and reports any condition that changes the scope, the schedule or the price before covering it or proceeding. The Subcontractor is not responsible for work outside the Work unless it agrees to a written Change Order.`
      ] },
      { h: "Specifications, standards, licences and quality", p: [
        ...specStandards(w),
        `The Subcontractor holds every licence, permit, certification and trade qualification the Work requires, including a master electrician for electrical work, a licensed plumbing contractor for plumbing work, a licensed gasfitter for gas work, ABSA registration and welding qualification for pressure work, CWB certification for structural welding and a licensed installer for solar work. The Subcontractor provides copies of licences, certificates, manufacturer training and WCB clearance on request and before the first day on a job.`,
        `The Subcontractor must follow the manufacturer's written installation instructions and the Company's published quality checklist. Work that does not conform to this Agreement, the Contract Documents, Applicable Law or the manufacturer's instructions is defective and must be corrected at the Subcontractor's cost. The Subcontractor is responsible for the quality of its own work and the work of its crew, and for re-inspection fees caused by its defective work.`
      ] },
      { h: "Subcontract price, taxes and inclusions", p: [
        `The Subcontract Price for the Work is ${money(total)} CAD, before GST, calculated at ${money(rate)} per ${t.unit} for ${numFmt(w.bundles)} ${t.unitMany}. The price is the labour-only bid accepted by the Company. Materials, equipment and accessories are supplied by the Company and charged to the customer contract, unless the work order expressly says that the Subcontractor supplies a listed item.`,
        `The Subcontract Price is fixed for the Work and can be changed only by a written Change Order signed by the Company. It includes the Subcontractor's supervision, crew, small tools, consumables, safety supplies, travel within the job's service area, clean-up of the Subcontractor's own waste, and any manufacturer or code-required test the work order lists. It excludes materials supplied by the Company, owner-requested upgrades, concealed-condition repairs and work outside the Work.`,
        `GST, if applicable, is shown separately on the Subcontractor's Proper Invoice and paid only if the Subcontractor provides a valid GST registration number. The Subcontractor is responsible for its own income tax, CPP, EI, WCB and business expenses. The Company may deduct or set off any amount the Subcontractor owes the Company under this Agreement or the platform rules, including bid fees, subscription fees, back-charges, unreconciled advances, credits or amounts paid to a supplier on the Subcontractor's behalf, after giving the Subcontractor written particulars. No set-off is made against wages of an employee or in a manner that defeats the PPCLA.`,
        `Sales tax: the Subcontract Price is stated before GST. Where the Subcontractor is registered for GST, GST is charged at 5% under the Excise Tax Act (Canada) on the Subcontract Price and any approved Change Order and shown separately on each Proper Invoice with the Subcontractor's GST registration number. Where the Subcontractor is not registered for GST, no GST is charged on the Subcontract Price. GST is also charged at 5% on the partner subscription and on each Bid Fee.${company.gst ? ` The Company's GST registration number is ${company.gst}.` : ""}`,
      ] },
      { h: "Sealed-bid auction, bidding rules and platform access", p: [
        `The Subcontractor bids on work orders through the Company's auction feed using a sealed bid at the posted price per unit for the trade. Bids remain sealed from other contractors until the auction closes. Bid fees are paid to the Company when a bid is placed, at the rate posted on the platform at the time of the bid, plus GST. A bid is an offer to perform the Work at that price and on these terms if awarded.`,
        `The Subcontractor must not rig, manipulate or share bids, must not collude with another contractor, must not bid on a job it is not licensed and insured to perform, and must not submit a bid below the posted floor or above the posted ceiling. The Company may reject an incomplete, non-compliant or suspicious bid, verify licences and insurance, and withdraw or re-award an auction in its reasonable discretion.`,
        `The Company may suspend or remove a contractor from the roster and auction feed for a safety violation, a licence, insurance or WCB lapse, a rating at or below ${(typeof ROSTER_MIN_RATING === "number" ? ROSTER_MIN_RATING : 3.9).toFixed(1)} stars, repeated deficient work, non-payment of fees, dishonesty, collusion, or conduct that harms the Company, an Owner or another worker. The Subcontractor acknowledges that partner crew seats follow crew size \u2014 1 seat $400 a month for up to 4 workers, 2 seats $800 a month for up to 8 workers, and the 3+ seat package at $2,500 a month for 12+ workers (which also covers crews of 9 to 11) \u2014 and that the Company does not guarantee any volume of work.`
      ] },
      { h: "Partner subscription, fees and platform services", p: [
        `The Subcontractor pays the partner crew seat plan of 1 seat $400 a month for up to 4 workers, 2 seats $800 a month for up to 8 workers, or the 3+ seat package at $2,500 a month for 12+ workers (which also covers crews of 9 to 11), plus 5% GST, for access to the partner portal, auction feed, work orders, job chat, safety forms, payment records and document library. The first two weeks from the hire date are free, and billing starts after that on the Company's billing run.`,
        `The subscription may be paid from the Subcontractor's funds held by the Company or by the payment method on file. A failed payment may cause the subscription and bidding access to be suspended after written notice. The Company may change the subscription fee on thirty (30) days' written notice; the Subcontractor may cancel before the change takes effect. Fees are non-refundable except where required by law or stated in this Agreement.`,
        `The Subcontractor may be offered an optional main partner appointment at ${money(2500)} per month plus GST, subject to the Company's separate written approval, which carries the platform features described in the portal without changing the independent status or the job terms of this Agreement. The Company may suspend or terminate platform access under this Agreement without relieving either Party of obligations that accrued before suspension.`
      ] },
      { h: "Commencement, schedule and site coordination", p: [
        isSolar ? `The Subcontractor mobilizes after the Company confirms the Start Conditions are met (signed customer contract, fully funded Escrow, material release recorded, signed subcontractor agreement and safety plan), gives the Company at least 24 hours' notice before mobilizing, and completes the installation in the sequence in Schedule B, subject to inspection and utility timelines.` : `The Subcontractor starts the Work within five (5) Business Days after the Start Conditions are met and the Company gives written notice to mobilize, and proceeds diligently and continuously during working hours until Completion, weather and site conditions permitting. The Subcontractor coordinates with the Owner and other trades and keeps the site safe, clean and accessible.`,
        `The target commencement date is ${fmtDate(dates.start, true)} and the target completion date is ${fmtDate(dates.completion, true)}. The Subcontractor notifies the Company in writing within one (1) Business Day of any event that may delay the Work, and updates the Company on the expected completion date. The Company may adjust the schedule, resequence work or suspend the Subcontractor for an unsafe condition, Owner request, permit issue, weather, Force Majeure Event or another contractor's work.`
      ] },
      { h: "Payment, proper invoices and source of funds", p: [
        `Unless the Company approves a different progress schedule in writing, the Subcontractor invoices on Completion. A Proper Invoice must contain the information required by section 32.1 of the PPCLA and the Subcontractor's invoice number, bank details, GST number if registered, work order number, description of the Work, amount claimed and any approved Change Order. The Subcontractor submits the invoice through the portal or to the Company's email address in this Agreement.`,
        `Subject to the PPCLA, the Holdback and any valid dispute, the Company pays the undisputed amount of a Proper Invoice within fourteen (14) days after Completion, and in any event in accordance with the payment timelines in the PPCLA. The Company pays from its own funds after the Owner's completion payment has been released from Escrow under the customer contract; the Subcontractor is not paid directly from Escrow, and the Escrow remains the Owner's money until released under the Escrow Agreement. Payment is made by direct deposit to the account on file or by another method the Company approves in writing.`,
        `If the Company disputes all or part of an invoice, it gives written notice within seven (7) days after receiving the invoice, identifying the disputed amount and the reason. The undisputed amount is paid on time; the disputed amount is dealt with under the dispute resolution and PPCLA clauses. No progress payment is advanced before Completion except as the Company expressly approves in writing, and no payment is made for Work that is incomplete, defective or not accepted. The Subcontractor must not ask the Owner for payment, a deposit or a tip, and must not accept a direct payment from the Owner for the Work.`
      ] },
      { h: "Holdback, liens, trust and prompt payment", p: [
        `The Company retains a holdback of ten percent (10%) from each payment to the Subcontractor as holdback under the Prompt Payment and Construction Lien Act (Alberta). Subject to the PPCLA and this clause, the Company releases the holdback thirty (30) days after the crew payment is released, once the Work has been accepted, the punch list is closed and no claim or lien has been asserted against the Work or the Property. If the PPCLA requires a longer retention period, the Company may keep the holdback until the statutory period expires. The Company's release of the holdback is recorded in the portal and is evidence of the release.`,
        `The Subcontractor acknowledges that the PPCLA gives the Company and its subcontractors prompt payment, lien and adjudication rights. The Company will pay its subcontractors in accordance with the PPCLA, including payment within seven (7) days after the Company receives payment from the Owner or within thirty-five (35) days after the Owner receives a Proper Invoice, subject to the PPCLA's notice and dispute provisions. Nothing in this Agreement waives, limits or contracts out of any right or obligation under the PPCLA, including the right to refer an eligible dispute to adjudication within the time allowed by the Act and the right to register a lien within the statutory lien period.`,
        `The Subcontractor must provide a conditional waiver of lien on final payment, and the Company may require lien waivers from the Subcontractor's suppliers and sub-tier subcontractors as a condition of payment. A waiver is effective only on actual receipt of the payment to which it relates. The Subcontractor must not register a lien in respect of an amount that has been paid in full or use a lien or claim to obtain payment outside this Agreement.`
      ] },
      { h: "Changes and extra work", p: [
        `The Subcontractor must not perform extra work or a change to the Work without a written Change Order issued by the Company before the change is performed. The Change Order states the change in scope, price and schedule and is signed by the Company. The Subcontractor's crew lead may report a field condition, but a conversation with the Owner, the crew lead or an inspector does not authorize extra work and does not bind the Company to pay for it.`,
        `Where the Subcontractor performs work it believes is extra work without a written Change Order, the Company is not obliged to pay for that work and may require the Subcontractor to restore the affected work at its own cost. The Company may issue a Change Order to correct a hidden condition, an Owner request or a code requirement; if it does, the Subcontract Price and schedule are adjusted as stated in that Change Order.`
      ] },
      { h: "Materials, equipment, title and risk", p: [
        `Materials and equipment supplied by the Company for the Work remain the Company's property until installed and paid for. The Subcontractor must store, protect and handle them with reasonable care, use them only for the Work, report shortages or damage immediately, and return unused materials to the Company's supplier or store as directed. The Subcontractor is responsible for loss or damage to Company materials caused by its crew's negligence or theft and may be charged the replacement cost.`,
        `The Subcontractor's own tools, vehicles and equipment are its own responsibility and are not insured by the Company. The Subcontractor must keep the Property secure, protect finished work from damage by its crew, and report any property damage to the Company and the Owner the same day.`
      ] },
      { h: "Quality, inspection and deficiency correction", p: [
        `The Subcontractor must inspect its own work as it proceeds, use the Company's quality checklist, photograph concealed work before covering it, and leave the Work ready for the Company's inspection and the Owner's walkthrough. The Company may inspect the Work at any time and may require a manufacturer representative, engineer or safety inspector to inspect it.`,
        `The Subcontractor corrects every deficiency on the punch list or given by the Company within five (5) Business Days after written notice, or sooner where the deficiency causes a leak, a safety hazard or property damage. On a leak or emergency, the Subcontractor must respond within twenty-four (24) hours. If the Subcontractor does not correct a deficiency within the required time, the Company may correct it with another contractor and charge the Subcontractor the reasonable cost of correction plus a fifteen percent (15%) administration fee, which may be set off against the Subcontract Price or Holdback.`,
        `The Subcontractor must redo any work that fails an inspection or does not conform to the Agreement, at its own cost. The Company's endorsement of a progress payment or inspection is not acceptance of defective work and does not waive the Company's rights or the Owner's warranty.`
      ] },
      { h: "Workmanship warranty and call-backs", p: [
        `The Subcontractor warrants its workmanship and its installation of materials for thirty (30) years from Substantial Completion, as set out in Schedule A and the customer's thirty (30) year workmanship warranty. The warranty covers every defect in installation, flashing, fastening, sealing, membrane, finish and watertightness that results from the Subcontractor's work or its crew's work. It runs to the Company and to the Owner or any later owner of the Property.`,
        `A repair or replacement under the warranty carries a new thirty (30) year workmanship warranty on the repaired area from the date of the repair; the rest keeps its original term. Manufacturer warranties for materials pass through to the Owner. The Subcontractor is not responsible for an excluded condition in Schedule A, a defect caused by another trade, a design supplied by the Owner, a failure of the Owner to maintain the assembly, or an event beyond the Subcontractor's reasonable control.`,
        `The Subcontractor responds to a leak or water entry within twenty-four (24) hours during the first two years after Completion and within forty-eight (48) hours afterward, inspects within five (5) Business Days after a warranty call, and corrects a covered defect within five (5) Business Days after inspection, weather permitting. If the Subcontractor does not respond or correct a covered defect, the Company may have the work corrected by another contractor and charge the Subcontractor the reasonable cost of the correction, as a back-charge permitted by this Agreement.`
      ] },
      { h: "Insurance, WCB and licensing", p: [
        `Before the first day on any job and continuously while this Agreement is in force, the Subcontractor must maintain: (a) commercial general liability insurance of not less than $5,000,000 per occurrence with the Company and the Owner named as additional insureds on a primary and non-contributory basis; (b) commercial automobile liability insurance of not less than $2,000,000 for every vehicle used on the Work; (c) WCB-Alberta coverage in good standing for every worker, with a clearance letter provided on request; and (d) all trade licences, permits and certifications the Work requires.`,
        `The Subcontractor gives the Company certificates of insurance and WCB clearance before the first day and on every renewal, and gives thirty (30) days' written notice of cancellation or material reduction of coverage. The Subcontractor must notify the Company immediately if a licence, permit, insurance policy or WCB account lapses or is suspended. The Company may suspend the Work and withhold payment for the period of any lapse, without penalty to the Company.`,
        isSolar ? `In addition to the insurance above, the Subcontractor must hold, or work under, an Alberta electrical contractor licence, have a master electrician or certified solar installer on every crew, and maintain arc-flash personal protective equipment and lockout procedures for DC and AC equipment.` : `In addition to the insurance above, the Subcontractor must hold the licences and qualifications required for the Trade, including a licensed gasfitter for gas work, a licensed plumber for plumbing work, a master electrician for electrical work and ABSA registration for pressure work.`
      ] },
      { h: "Occupational safety and site rules", p: [
        `The Subcontractor is the employer of its workers for occupational health and safety purposes and must comply with the Occupational Health and Safety Act (Alberta) and the OHS Code. The Subcontractor prepares a site-specific safety plan and fall protection plan, and every worker signs the daily safety sign-off before working at height, with the sign-off filed in the portal. The Subcontractor supplies PPE, fall protection, ladders, scaffolds, guardrails and first aid, and trains its crew on the hazards of the Work.`,
        `No worker may work impaired by alcohol, drugs or fatigue, work without required fall protection, work in wind above 40 km/h or in lightning, or work near a live electrical conductor without de-energizing, testing and locking it out. Hot work requires a permit and a fire watch. The Subcontractor must report every injury, near miss and dangerous incident to the Company and the Owner promptly, and must cooperate with any investigation and return-to-work plan.`,
        `The Subcontractor keeps the work area clear, uses the Company's signage and barricades, gives the Owner notice before noisy or disruptive work, and leaves the Property clean at the end of each day. Workers must behave professionally, respect the Owner's home and privacy, and not harass, discriminate against or threaten any person on the Property. The Company may remove a worker from the Property for a safety or conduct violation, and the Subcontractor remains responsible for that worker's acts and omissions.`
      ] },
      { h: "Indemnity and liability", p: [
        `The Subcontractor indemnifies and holds harmless the Company, the Owner and their respective directors, officers, employees, insurers and agents from and against all claims, losses, damages, fines, penalties, liens, legal and defence costs arising out of or in connection with: (a) the Subcontractor's performance of the Work; (b) any act, omission, negligence, wilful misconduct or breach of this Agreement by the Subcontractor or its workers; (c) any injury or death to a worker or other person caused by the Subcontractor; (d) property damage caused by the Subcontractor; (e) a failure to maintain insurance, WCB coverage, licences or safety compliance; and (f) any lien or claim registered by the Subcontractor or its suppliers or sub-tier subcontractors, except to the extent caused by the Company's own negligence or breach.`,
        `The Subcontractor's liability for bodily injury, death, property damage, fraud, wilful misconduct, gross negligence or a breach of the insurance, licensing or safety clauses is not limited. Subject to that exception, the Subcontractor's aggregate liability to the Company under this Agreement is limited to the greater of the Subcontract Price and the reasonable cost to correct the defective Work. Neither Party is liable for indirect or consequential loss, except where the law does not allow that limit. The Company may set off any amount the Subcontractor owes under this clause against any amount payable to the Subcontractor, after written particulars.`,
        `The Subcontractor is responsible for damage to the Property, neighboring property, Company materials and vehicles caused by its crew or equipment. The Subcontractor must report any damage to the Company immediately and repair it or pay the reasonable repair cost. The Subcontractor has no authority to admit liability on behalf of the Company or to settle a claim without the Company's written consent.`
      ] },
      { h: "Suspension and termination", p: [
        `The Company may suspend the Work immediately if the Property or the Work is unsafe, a licence, permit, insurance or WCB coverage lapses, the Subcontractor's crew is impaired or violates safety rules, the Owner requests a stop, or the Subcontractor breaches this Agreement. The Company may terminate this Agreement for cause with five (5) Business Days' written notice if the Subcontractor fails to cure a breach, or immediately for abandonment, dishonesty, collusion, solicitation of the Owner, serious safety misconduct, loss of licence, insurance or WCB coverage, or a lien registered in bad faith.`,
        `On suspension or termination for cause, the Company pays the Subcontractor only for Work properly performed and accepted to the date of suspension or termination, less the Holdback, back-charges, set-offs and the reasonable cost of completing or correcting the Work. The Company may use another contractor to complete the Work. The Subcontractor must return all Company materials, keys, access cards, documents and equipment immediately and cooperate with the transition. The Subcontractor may terminate this Agreement on thirty (30) days' written notice after completing all accepted jobs and paying all fees due.`,
        `The Company may terminate this Agreement without cause on thirty (30) days' written notice, or immediately if the customer contract is cancelled or terminated for a reason other than the Subcontractor's default. In that case the Company pays for Work properly performed and accepted, less amounts owed, and the Subcontractor is not entitled to lost profit on unperformed Work. This clause does not limit the Subcontractor's rights under the PPCLA or any right that cannot be excluded by law.`
      ] },
      { h: "Confidentiality, privacy, data and non-solicitation", p: [
        `The Subcontractor must keep confidential the Company's pricing, takeoffs, supplier rates, customer lists, bid information, techniques, software, platform rules and business records, and must not use or disclose them except to perform the Work. This obligation continues for three (3) years after this Agreement ends and indefinitely for personal information and trade secrets. The Subcontractor must return or destroy Company records on request and must not copy customer data for its own use.`,
        `The Subcontractor collects, uses and discloses the Owner's personal information only as necessary to perform the Work and in compliance with PIPA. The Subcontractor must not use Owner information for marketing, must not share it with any other customer or contractor, must limit access to its crew to what the Work requires, must report any privacy breach to the Company without delay, and must return or destroy the information when the Work is complete or on termination.`,
        `During this Agreement and for twenty-four (24) months after it ends, the Subcontractor must not directly solicit the Owner of a job awarded through the Company for competing work, or solicit the Company's employees, contractors or customers to leave the Company or its platform. This restriction does not prevent the Subcontractor from responding to a general advertisement or from working for a customer it already had before the Company introduced the job, if it discloses that relationship before bidding.`
      ] },
      { h: "Cleanup, property protection and customer relations", p: [
        `The Subcontractor removes its own waste, packaging and debris to the Company's disposal bin or as the work order directs, keeps the driveway and work area clear, protects landscaping, siding, windows, roofs and finished surfaces with tarps or guards, and completes a magnet sweep of the work area at the end of every work day and at Completion. The Subcontractor must not use the Owner's tools, utilities, washrooms or belongings without the Owner's permission.`,
        `The Subcontractor must not discuss price, margins, the Company's fees or another contractor with the Owner, must not criticize the Company or another trade, and must refer every complaint, payment question or change request to the Company's office. The Subcontractor must not ask the Owner for a review, a tip or a referral outside the Company's process and must not offer an incentive for a review.`
      ] },
      { h: "Notices", p: [
        `A notice under this Agreement must be in writing and sent by email or hand delivery to the address in the signature block or on file in the portal. Notices to the Company go to ${company.email}, attention: Office Manager. Notices to the Subcontractor go to the email address and business address on file in the portal. A notice sent by email before 5:00 p.m. Mountain Time on a Business Day is treated as received that day, and otherwise on the next Business Day. A Party may change its notice address by written notice.`,
        `A notice of default, suspension, termination, warranty claim, dispute, non-payment, Change Order or lien claim must be in writing to be effective. Text messages and phone calls do not satisfy a written notice requirement, but may be used to alert the other Party that a written notice follows.`
      ] },
      { h: "Dispute resolution, adjudication and governing law", p: [
        `The Parties first try to resolve a dispute by good-faith discussion between the Subcontractor's principal and the Company's office manager within ten (10) Business Days after written notice of the dispute. If that fails, either Party may propose mediation in Alberta, with the mediator's fee shared equally. A Party may continue to perform while a dispute is under discussion, except that the Company may withhold a disputed amount and the Subcontractor may stop the affected work if the dispute makes continued work unsafe or unlawful.`,
        `If mediation does not resolve the dispute, the Parties agree that the dispute will be finally resolved by binding arbitration administered under the Arbitration Act (Alberta) before a single arbitrator in Calgary, Alberta, unless the Parties agree in writing to another arbitrator or venue. The arbitrator's award is final and binding and may be entered as a judgment in any court of competent jurisdiction. Nothing in this clause prevents a Party from using the prompt payment, lien or adjudication process under the PPCLA, from seeking urgent injunctive or lien relief, or from enforcing a lien under the Act. An arbitration clause does not prevent a Party from referring an eligible dispute to adjudication under the PPCLA.`,
        `This Agreement is governed by the laws of Alberta and the laws of Canada that apply in Alberta. The Parties submit to the jurisdiction of the courts of Alberta for any matter not subject to arbitration or adjudication under this Agreement or the PPCLA.`
      ] },
      { h: "Electronic signatures and general provisions", p: [
        `The Parties agree to sign this Agreement electronically under the Electronic Transactions Act (Alberta). A typed name in the signature block or an electronic signature applied through the Company's portal has the same effect as a handwritten signature. This Agreement may be signed in counterparts and delivered electronically, and each Party may rely on the Company's stored copy as evidence of the signed Agreement.`,
        `This Agreement, its Schedules and the documents referred to in it are the entire agreement between the Parties about the Work and replace any earlier bid discussion, representation or understanding. No amendment is binding unless in writing and signed by both Parties, except a Change Order signed by the Company. If a provision is found unenforceable, the rest remains in force and the unenforceable provision is replaced with a valid provision closest to its purpose. A waiver must be in writing; a failure to enforce a term is not a waiver.`,
        `Clauses about warranty, insurance, indemnity, liability, confidentiality, privacy, non-solicitation, payment, holdback, lien rights, dispute resolution and records survive termination or expiration to the extent necessary to give them effect. The Subcontractor acknowledges that this Agreement was prepared by the Company for its business and should be reviewed by the Subcontractor's own lawyer before signing. The Parties confirm that they have read and understood this Agreement and have had the opportunity to seek independent legal advice.`
      ] }
    ];
  };
  var subcontractorWarrantyTerms = (w, facts = {}) => {
    const trade = docTrade(w);
    const product = productOf(w);
    const company = contractCompany();
    const subName = String(facts.company || "the Subcontractor").trim() || "the Subcontractor";
    const isSolar = trade === "solar";
    return [
      { h: "Warrantor, beneficiaries and property", p: [
        `This Workmanship Warranty (this "Warranty") is given by ${subName} (the "Warrantor") to ${company.name} and to the Owner and each later owner of the Property, for the ${tradeOf(trade).label.toLowerCase()} work performed under work order ${w.id} at ${w.address}, ${w.city}, Alberta, using ${product}. The Warrantor is a partner subcontractor of ${company.name} and is jointly responsible with ${company.name} for the workmanship of the Work.`
      ] },
      { h: "Warranty period", p: [
        `The Warrantor warrants the workmanship of the Work for thirty (30) years from the date of Substantial Completion, as recorded in the completion acceptance for the job. A repaired or replaced area carries a new thirty (30) year workmanship warranty from the date of the repair; the remainder of the assembly keeps its original term.`
      ] },
      { h: "What is warranted", p: [
        isSolar ? `The Warrantor warrants that the racking, flashing, module mounting, DC and AC wiring, rapid-shutdown equipment, disconnects, labelling and commissioning were installed in a good and workmanlike manner, in accordance with the 2024 Canadian Electrical Code, the National Building Code – 2023 Alberta Edition, the manufacturer's installation manual and the approved plans, and that every roof penetration is watertight for the life of the array.` : `The Warrantor warrants that the Work was performed in a good and workmanlike manner, with the materials and methods required by the Contract Documents, the manufacturer's installation instructions, the National Building Code – 2023 Alberta Edition and the codes and standards named in the subcontract, free from defects in workmanship, installation, flashing, fastening, sealing, membrane, finish and watertightness.`
      ] },
      { h: "Response, remedy and back-charge", p: [
        `The Warrantor responds to a leak or water entry within twenty-four (24) hours during the first two (2) years after Completion and within forty-eight (48) hours afterward, inspects a warranty claim within five (5) Business Days, and corrects a covered defect at its own cost within five (5) Business Days after inspection, weather permitting. If the Warrantor fails to respond or correct a covered defect, ${company.name} may have the work corrected by another qualified contractor and charge the Warrantor the reasonable cost of the correction plus fifteen percent (15%) administration, which may be set off against any amount owing to the Warrantor.`
      ] },
      { h: "Exclusions", p: [
        `This Warranty does not cover damage from hail, wind storms above the product's rated wind speed, falling objects, foot traffic by others, animals, fire, flood, lightning, building settlement or structural movement, a failed or altered substrate, ponding from blocked drains or gutters, ice dams from building heat loss or ventilation faults, condensation, cosmetic changes that do not affect performance, normal wear, or work, repair or alteration by anyone other than the Warrantor or a contractor approved by ${company.name}. It does not cover damage caused by the Owner's failure to maintain the assembly or by another trade.`
      ] },
      { h: "Manufacturer warranties, transfer and priority", p: [
        `Manufacturer warranties for materials are separate and run in addition to this Warranty. This Warranty transfers to each later owner of the Property and does not require registration. The Warrantor's obligations under this Warranty survive Completion, termination and the end of the subcontract, and are in addition to the Warrantor's insurance, WCB and indemnity obligations. The benefit of this Warranty may be enforced by ${company.name}, the Owner or a later owner, and ${company.name} may assign its rights under this Warranty to the Owner or a later owner.`
      ] },
      { h: "Notice and governing law", p: [
        `A warranty claim must be made in writing to the Warrantor and to ${company.name} at ${company.email} with the Property address, a description of the defect and photographs where available. This Warranty is governed by the laws of Alberta, and the dispute resolution clause of the subcontract applies to a dispute under it, subject to the Owner's rights under the Consumer Protection Act (Alberta) and the warranty given by ${company.name} to the Owner.`
      ] }
    ];
  };
  var warrantyTerms = (w) => {
    const trade = docTrade(w);
    const product = productOf(w);
    const company = contractCompany();
    const isSolar = trade === "solar";
    const covered = {
      roofing: "the tear-off, deck inspection, ice and water membrane, underlayment, drip edge, valley and step flashing, pipe boots, ventilation, ridge and hip cap, fastening and shingle installation, and the watertightness of every penetration and intersection; and replacement of up to four sheets of deteriorated sheathing where the condition was recorded at the time of the job.",
      siding: "the water-resistive barrier, flashing at every window, door, vent and intersection, starter strip, trim, fastening, panel clearance, sealant and installation of the cladding, and the watertightness of the cladding assembly.",
      stone: "the lath, scratch coat, mortar bed, weep screed, flashing, corner and trim pieces, joint tooling, adhesion and clearance of the stone veneer, and the watertightness of the veneer assembly.",
      solar: "the racking, flashing and sealing of every roof penetration, module mounting, DC and AC wiring, rapid-shutdown equipment, disconnects, labelling, string testing, commissioning and the watertightness of the array for the life of the installation.",
      hvac: "the furnace, coil, outdoor unit, plenum, trunk and branch ductwork, takeoffs, registers, thermostat, condensate disposal, refrigerant line set, venting and commissioning, and that the system operates at the tested temperature rise, static pressure and refrigerant charge recorded at handover.",
      electrical: "the service, panel, branch circuits, receptacles, lighting, smoke and CO interconnection, bonding, grounding, AFCI and GFCI protection, labelling and inspection close-out of the electrical installation.",
      plumbing: "the potable supply piping, stops and supplies, drain and vent piping, fixtures, water heater, pan, TPR valve, expansion tank and venting, and the absence of leaks in the plumbing installation.",
      steam: "the boiler, near-boiler piping, loops, manifolds, circulators, expansion and air separation, controls, thermostats, venting, gas piping, pressure testing, commissioning and the hydronic installation.",
      carpentry: "the sill plate, floor system, walls, beams and headers, roof structure, sheathing, housewrap and flashing, connectors, hangers, ties and hold-downs, and the framing being plumb, square, level and to the permitted and engineered design.",
      drywall: "the board, fastening, taping, coating, sanding, corner bead, texture and the level of finish, and the fire-rated assemblies being built to their listed design.",
      welding: "the fit-up, weld quality, procedure compliance, qualification, testing, grinding, priming and structural or pressure integrity of the welded work.",
      windows: "the window and door units, sill pan, flashing, shimming, fastening, foam, sealant, exterior capping, interior casing and jamb extensions, screens, hardware and limiting devices, and the units being level, square, plumb and watertight.",
      eavestrough: "the seamless trough, corners, caps, outlets, hangers, downspouts, brackets, discharge and the trough being level to the outlets and free of leaks at joints and outlets.",
      painting: "the preparation, primer, finish coats, adhesion, coverage and uniform finish of the painted surfaces, to the product and finish stated in the work order.",
      insulation: "the air sealing, eave baffles, removal where scoped, insulation depth and density, target R-value, hatch sealing, depth markers and clearances around heat sources and ventilation paths.",
      concrete: "the subgrade preparation, granular base, formwork, reinforcement, concrete mix and air entrainment, thickness, slope, finish, control joints, curing and sealing where specified."
    };
    const exclusions = {
      roofing: "hail, wind storms above the product's rated wind speed, falling objects, foot traffic by others, animals, fire, flood, lightning, building settlement or structural movement, a failed or altered deck or substrate, ponding caused by blocked drains or gutters, ice dams caused by heat loss or ventilation faults inside the building, or work, repair or alteration performed by anyone other than the Contractor.",
      solar: "hail, wind above the rated load, lightning, flood, fire, vandalism, impact, snow or ice falling from an adjacent roof, a utility event, a change to the array by others, added shade from new construction or trees, rodent damage, or the Owner's failure to keep the array clear and the monitoring connected.",
      concrete: "cracking within control joints or hairline shrinkage cracks, damage from de-icing salt, heavy vehicles beyond the specified load, grading or drainage changes by others, tree roots, earthquake, flood, fire, impact, or work by anyone other than the Contractor.",
      painting: "normal wear, fading, chalking, mildew, blistering or peeling caused by moisture, structural movement, failed substrate, lead paint left in place, or a surface that was not prepared as required after the Owner declined the preparation, or damage from cleaning chemicals, abrasion or work by others.",
      hvac: "damage from power surges, lack of maintenance, a blocked condensate drain, a dirty filter, refrigerant loss caused by tampering or another contractor, ductwork or controls altered by others, or the Owner's failure to change filters and maintain the system.",
      electrical: "damage from power surges, overloaded circuits, tampering, failed devices or appliances, a load added after completion by others, or work by anyone other than the Contractor.",
      plumbing: "damage from power surges, frozen pipes caused by heat loss or a failure to maintain heat, water hammer from a failing fixture, a drain blocked by grease or debris, chemical damage, tampering, or work by anyone other than the Contractor.",
      steam: "damage from power surges, a gas supply problem outside the scope, water chemistry or pressure problems after handover, a pump or valve failing from lack of maintenance, tampering, or work by anyone other than the Contractor.",
      carpentry: "damage from settlement, moisture, condensation, a change to the load or use of the structure, an alteration by others, fire, flood, impact, or work by anyone other than the Contractor.",
      drywall: "damage from moisture, leaks, condensation, settlement, drywall cracking at framing joints, nail pops, impact, a change to a rated assembly by others, or the Owner's choice of finish level.",
      welding: "damage from a load or use beyond the design, a change to the structure by others, corrosion from a missing coating, fire, impact, or work by anyone other than the Contractor.",
      windows: "damage from excessive force, impact, vandalism, fire, flood, condensation from interior humidity, failed sealant joints caused by the Owner's failure to maintain them, or a change to the unit or opening by others.",
      eavestrough: "damage from ladders, hail, snow load, falling debris, animals, alteration by others, a fascia or soffit defect not corrected when the trough was installed, a downspout blocked by debris, or a failure to keep the trough and discharge clear.",
      insulation: "damage from moisture, smoke, fire, rodents, bats or other animals, settlement from an altered air barrier or vapour barrier, a change by others, or the Owner's failure to maintain air sealing, ventilation and hatch closure.",
      stone: "damage from moisture, freeze-thaw in a failed substrate, efflorescence, mortar colour variation, impact, a change by others, or the Owner's failure to keep the weep screed and flashing clear."
    };
    return [
      { h: "Warrantor, beneficiary and property", p: [
        `${company.name} gives this thirty (30) year workmanship warranty (this "Warranty") to ${w.customer || "the Owner"} and each later owner of the Property at ${w.address}, ${w.city}, Alberta, for the ${tradeOf(trade).label.toLowerCase()} work performed under work order ${w.id}${w.trade === "roofing" ? ` at a ${pitchText(w)}` : ""} using ${product}, ${qtyText(w)}. This Warranty is issued on ${fmtDate(w.contract?.signedAt || todayISO(), true)} and forms part of the warranty documents for the work order.`
      ] },
      { h: "Warranty period and start date", p: [
        `The workmanship warranty runs for thirty (30) years from the date of Substantial Completion, as recorded in the completion acceptance in the portal. A repaired or replaced area carries a new thirty (30) year workmanship warranty from the date of the repair; the remainder of the assembly keeps its original term. The Warranty transfers to a subsequent owner of the Property without cost or registration.`
      ] },
      { h: "What is covered", p: [
        `The Contractor warrants that the Work was performed in a good and workmanlike manner, with the materials and methods in the Contract Documents and the manufacturer's published installation instructions, and free from defects in workmanship, installation and watertightness for the following: ${covered[trade] || covered.roofing}`,
        isSolar ? "The Warranty also covers the workmanship and watertightness of every roof penetration for the life of the array, and the installation of the racking, rapid-shutdown equipment, disconnects and monitoring gateway." : "The Warranty covers the correction of a defect that is discovered during the Warranty Period and reported under this Warranty, whether or not the defect has yet caused damage."
      ] },
      { h: "Manufacturer warranties and registration", p: [
        `${company.name} registers the manufacturer warranty for ${product} in the Owner's name where the manufacturer permits it, and gives the Owner the manufacturer's documents, labels, batch numbers and care instructions. Manufacturer warranties are separate from and in addition to this Warranty, and run for the term stated by the manufacturer. ${company.name} assists the Owner with a manufacturer claim during the first two (2) years after Substantial Completion at no charge, including the photographs, labels and installation records the manufacturer requires.`
      ] },
      { h: "What is not covered", p: [
        `This Warranty does not cover: ${exclusions[trade] || exclusions.roofing}`,
        "The Warranty does not cover cosmetic changes that do not affect performance - normal granule loss on a new roof, slight colour variation between stone, siding, paint or concrete runs, chalking, mortar efflorescence, hairline mortar or concrete cracks within control joints, or the natural weathering of sealant and caulking. Sealant and caulking are maintenance items and are not warranted for the full term.",
        "The Warranty does not cover a failure caused by the Owner's failure to perform the maintenance in this Warranty, by another contractor's work or alteration, by a concealed condition the Owner declined to repair, or by an event beyond the Contractor's reasonable control."
      ] },
      { h: "Owner maintenance obligations", p: [
        trade === "roofing" || trade === "eavestrough" || trade === "windows" ? "The Owner keeps the roof, gutters, downspouts, valleys, roof drains, vents and soffits clear of leaves, snow, ice and debris, keeps the attic ventilated and free of condensation and heat loss, does not pressure wash the roofing, does not walk on the finished roof, and fixes any interior moisture or drainage problem promptly." : trade === "solar" ? "The Owner keeps the array free of snow, leaves and debris where safe to do so, does not cover or shade the modules, keeps the monitoring gateway connected, does not alter or disconnect the system or its rapid-shutdown equipment, and reports a monitoring alert promptly." : trade === "concrete" ? "The Owner keeps the surface clean, avoids de-icing salt and harsh chemicals where possible, maintains the sealant or sealer as recommended, keeps drainage flowing away from the slab, and does not drive vehicles beyond the specified load on the slab." : trade === "painting" ? "The Owner waits for the full cure time before washing, uses mild soap and water rather than abrasive cleaners, touches up minor marks as recommended, and fixes moisture leaks that would blister or peel the coating." : trade === "hvac" || trade === "plumbing" || trade === "steam" || trade === "electrical" ? "The Owner changes filters, keeps vents, drains and flue clear, maintains heat and water circulation, uses the system within its design capacity, and schedules the manufacturer's recommended service. The Owner does not alter wiring, controls, piping or valves." : "The Owner keeps the assembly clean and dry, does not walk on, load, alter or paint the finished surface, keeps vents, weeps and drainage paths clear, and promptly fixes any moisture or structural problem that could affect the Work."
      ] },
      { h: "Claim procedure and response times", p: [
        `To make a claim, the Owner gives written notice to ${company.name} at ${company.email} or ${company.phone} with the Property address, a description of the defect, the date it was noticed and photographs where possible. For an active water leak, the Contractor responds within twenty-four (24) hours; the Owner should take reasonable steps to prevent further damage, including moving valuables and putting a container under the leak. For any other claim, the Contractor inspects within ten (10) Business Days after receiving the notice.`
      ] },
      { h: "Remedy and repair standard", p: [
        "If the Contractor confirms a covered defect, the Contractor repairs or replaces the defective work at its own cost, including labour, materials, access, disposal and any inspection required, using the same or an equivalent product. The Contractor completes the repair within ten (10) Business Days after inspection, weather and material availability permitting, and restores the surrounding area to at least its condition before the repair. If the Contractor fails to respond or complete a covered repair, the Owner may have it corrected by another qualified contractor and the Contractor reimburses the reasonable cost, subject to the Contractor's right to inspect first and to the exclusions in this Warranty."
      ] },
      { h: "Limitation, statutory rights and governing law", p: [
        "The Contractor's obligation under this Warranty is to repair or replace a covered defect as stated in this Warranty. The Warranty does not extend any limitation period, does not create an obligation to upgrade the Work to a newer standard, and does not limit any right the Owner has under the Consumer Protection Act (Alberta), the Safety Codes Act, the Sale of Goods Act, the Insurance Act or any other law that cannot be limited by agreement. Any exclusion or limitation in this Warranty applies only to the extent permitted by law.",
        "This Warranty is governed by the laws of Alberta and the laws of Canada that apply in Alberta. A dispute under this Warranty may be resolved under the dispute resolution clause of the customer contract, which preserves the Owner's right to go to the courts of Alberta and to use any adjudication or lien process under the Prompt Payment and Construction Lien Act (Alberta). The Owner may also contact Service Alberta's Consumer Investigations Unit about a consumer complaint."
      ] },
      { h: "Records, privacy and certificate", p: [
        `The Contractor keeps this Warranty, the completion photographs, the takeoff, the manufacturer's documents, the completion acceptance and the warranty claim record on the job file for the Warranty Period and any longer period required by law. The Contractor may use photographs that do not identify the Owner or the Property address for training, quality and insurance review, and will not publish photographs identifying the Owner, the Property or the interior without the Owner's written consent. A copy of this Warranty is given to the Owner at completion or on request, and a replacement copy may be requested from ${company.email}.`
      ] }
    ];
  };
  var onBehalfClause = (behalf, party = "party") => {
    if (!behalf) return [];
    return [{
      h: `Signature on behalf - consent on file`,
      p: [
        `The electronic signature applied for the ${party} was applied by ${behalf.by || "an authorized representative"}, an authorized representative of ${contractCompany().name}, with the express consent of the ${party}. The consent reference is ${behalf.consent || "on file"}, recorded ${fmtDateTime(behalf.at || (/* @__PURE__ */ new Date()).toISOString())}.`,
        "The consent record and any attached email, signed consent form or written authorization are filed with the signed agreement. Signing on behalf does not change the parties, the price, the scope, the subscription, the commission or any other term of the Agreement. A copy of the signed Agreement and consent record is available to the party on request."
      ]
    }];
  };
  var onBehalfBlock = (behalf, party = "party") => {
    if (!behalf) return [];
    return [{
      title: `SIGNED ON BEHALF - CONSENT ON FILE`,
      rows: [
        ["Party", party],
        ["Signed for the party by", behalf.by || "Authorized representative"],
        ["Consent reference", behalf.consent || "On file"],
        ["Method", behalf.method || "Written consent on file"],
        ["Recorded", fmtDateTime(behalf.at || (/* @__PURE__ */ new Date()).toISOString())],
        ["Attachment", behalf.attachment || (behalf.pasted ? "Consent text attached" : "Consent record on file")]
      ]
    }];
  };
  var termsHtml = (clauses, cls = "") => clauses.map((c, i) => {
    const first = String(c.p[0] || "");
    const brc = "Buyer's Right to Cancel.";
    const lead = first.startsWith(brc) ? `<b>${esc(brc)}</b>${esc(first.slice(brc.length))}` : esc(first);
    return `<div class="contract-clause"><p><b>${i + 1}. ${esc(c.h)}.</b> ${lead}</p>${c.p.slice(1).map((x) => `<p${cls ? ` class="${cls}"` : ""}>${esc(x)}</p>`).join("")}</div>`;
  }).join("");
  var scopeSchedule = (w, steps) => {
    const list = Array.isArray(steps) && steps.length ? steps : (typeof tradeScopeSteps === "function" ? tradeScopeSteps(docTrade(w), w) : []);
    if (!list.length) return [];
    return [{
      title: "Schedule B - Scope of work sequence and site standards",
      clauses: list.map((x, i) => ({ h: `Step ${x.n || i + 1} - ${x.t || "Work step"}`, p: [x.d || ""], unnumbered: true }))
    }];
  };
  var documentText = (doc) => {
    const lines = [];
    lines.push("TIGER STRIPED");
    lines.push(doc.heading || "CONTRACT");
    lines.push("=".repeat(78));
    if (doc.contractNo) lines.push(`Agreement no.: ${doc.contractNo}`);
    if (doc.workOrder) lines.push(`Work order: ${doc.workOrder}`);
    lines.push(`Template version: ${doc.version || CONTRACT_TEMPLATE_VERSION}`);
    if (doc.portal) lines.push(`Portal: ${doc.portal}`);
    (doc.meta || []).forEach(([k, v]) => {
      const value = String(v ?? "").trim();
      if (!value) return;
      wrapText(`${k}: ${value}`, 102).forEach((line2, idx) => lines.push(idx === 0 ? line2 : `    ${line2}`));
    });
    lines.push("");
    const clauses = (doc.clauses || []).filter((c) => c && c.h);
    if (clauses.length) {
      lines.push("CONTENTS");
      clauses.forEach((c, i) => lines.push(`  ${String(i + 1).padStart(2, " ")}. ${c.h}`));
      (doc.schedules || []).forEach((s) => lines.push(`  Schedule - ${s.title}`));
      lines.push("");
    }
    clauses.forEach((c, i) => {
      lines.push(`${i + 1}. ${String(c.h).toUpperCase()}`);
      (c.p || []).forEach((p) => {
        lines.push("");
        wrapText(p, 102).forEach((line2) => lines.push(`   ${line2}`));
      });
      lines.push("");
    });
    (doc.schedules || []).forEach((s) => {
      lines.push("");
      lines.push(String(s.title).toUpperCase());
      lines.push("-".repeat(78));
      (s.clauses || []).forEach((c, i) => {
        lines.push("");
        lines.push(c.unnumbered ? String(c.h).toUpperCase() : `${i + 1}. ${String(c.h).toUpperCase()}`);
        (c.p || []).forEach((p) => {
          if (!p) return;
          lines.push("");
          wrapText(p, 102).forEach((line2) => lines.push(`   ${line2}`));
        });
      });
      lines.push("");
    });
    lines.push("");
    lines.push("=".repeat(78));
    lines.push("SIGNATURES AND EXECUTION");
    lines.push("");
    (doc.signBlocks || []).forEach((b) => {
      lines.push(String(b.title || "").toUpperCase());
      (b.rows || []).forEach(([k, v]) => {
        wrapText(`${k}: ${v ?? ""}`, 102).forEach((line2, idx) => lines.push(idx === 0 ? line2 : `    ${line2}`));
      });
      lines.push("");
    });
    lines.push("-".repeat(78));
    wrapText(doc.note || `Template version ${CONTRACT_TEMPLATE_VERSION}. Prepared for the Contractor's use and for review by legal counsel. This document is not legal advice.`, 102).forEach((line2) => lines.push(line2));
    return lines.join("\n");
  };
  var customerContractText = (w, facts = {}) => {
    const trade = docTrade(w);
    const t = tradeOf(trade);
    const product = productOf(w);
    const book = customerPriceBook(w);
    const pkg = facts.packageInfo || (typeof contractPackagesFor === "function" ? contractPackagesFor(w) : null);
    const pkgLabel = String(facts.packageLabel || (pkg && pkg.label) || "Better");
    const pkgProduct = String(facts.packageProduct || (pkg && pkg.productLabel) || product);
    const company = contractCompany();
    const signedAt = facts.signedAt || (/* @__PURE__ */ new Date()).toISOString();
    const dates = contractTargetDates(w, signedAt);
    const signer = facts.signer || w.customer || "Owner";
    const ownerEmail = String(w.customerEmail || w.email || "").trim();
    const meta = [
      ["Owner", w.customer || ""] ,
      ["Owner email", ownerEmail],
      ["Property", `${w.address || ""}${w.city ? `, ${w.city}` : ""}${w.postal ? ` ${w.postal}` : ""}, Alberta`],
      ["Contractor", company.name],
      ["Business address", company.address],
      ["Telephone", company.phone],
      ["Email", company.email],
      ["GST registration no.", company.gst || "Not provided"],
      ["Place of contract", contractPlace()],
      ["Trade", t.label],
      ["Product", pkgProduct],
      ["Package", `${pkgLabel} package${pkgProduct ? ` - ${pkgProduct}` : ""}`],
      ["Quantity", qtyText(w)],
      ["Measured area", `${numFmt(w.areaSqft || 0)} sq ft`],
      ["Roof pitch", trade === "roofing" ? pitchText(w) : "Not applicable"],
      ["Contract price (incl. GST)", `${money(book.total)} CAD`],
      ["GST included", `${money(book.gst)}`],
      ["Target start date", `${fmtDate(dates.start, true)} (subject to Start Conditions)`],
      ["Target completion date", `${fmtDate(dates.completion, true)} (subject to permitted extensions)`],
      ["Cancellation notice", "Clause 1 - Buyer's Right to Cancel"]
    ];
    const priceSchedule = {
      title: "Schedule C - Contract price, payment and schedule details",
      clauses: [
        { h: "Itemized price", p: [
          `Work price (labour, materials, equipment, disposal, cleanup and permits included in the scope): ${money(book.price)}.`,
          `Materials procurement fee: ${money(book.procurement)}. Office administration fee: ${money(book.officeFee)}.`,
          `Subtotal before GST: ${money(book.subtotal)}. GST at 5%: ${money(book.gst)}. Total Contract Price: ${money(book.total)} CAD.`
        ], unnumbered: true },
        { h: "Payment terms", p: [
          "Deposit: $0.00. No deposit is collected and no payment is made outside the Escrow before the Work starts. The full Contract Price, including GST, is paid into Escrow after the auction award and the signing of this Agreement and the Escrow Agreement.",
          `Material draw: limited to the exact paid supplier invoice, including GST, supported by the paid invoice or receipt and supplier lien waiver. Completion release: the remaining Escrow after both the Owner and the Contractor accept the completed Work and the supplier invoice is paid. Savings refund: any amount by which the final job cost is less than the Contract Price, including GST on the saving, is refunded to the Owner. Reference: Escrow Payment and Release Agreement ESC-${w.id}.`
        ], unnumbered: true },
        { h: "Schedule and completion", p: [
          `The target commencement date is ${fmtDate(dates.start, true)} and the target completion date is ${fmtDate(dates.completion, true)}, subject to the Start Conditions and permitted extensions. Time is not of the essence. The Work is not less than ${qtyText(w)} using ${pkgProduct}.`,
          `Substantial Completion and Completion Acceptance are recorded under the completion clause. The workmanship warranty is thirty (30) years from Substantial Completion as set out in Schedule A.`
        ], unnumbered: true }
      ]
    };
    const changeOrderSchedule = {
      title: "Schedule D - Change order form",
      clauses: [
        { h: "Change order (complete and sign before changed work starts)", p: [
          "Work order no.: ____________________    Change order no.: CO-______    Date: ____________________",
          "Owner: ______________________________    Property: ____________________________________",
          "Description of changed work, product or quantity: ______________________________________________",
          "__________________________________________________________________________________________",
          "Added or deducted price (before GST): $________________    GST (5%): $________________    Total change: $________________",
          "Change to target completion date: ____________________________________________________________",
          "Funding: the added price is paid into Escrow before the changed work starts. Release follows the escrow rules in the Agreement and the Escrow Agreement.",
          "Owner signature: ______________________________    Date: ____________________",
          `Contractor signature: ______________________________    Date: ____________________    For ${company.name}`
        ], unnumbered: true }
      ]
    };
    const clauses = [...customerTerms(w), ...onBehalfClause(facts.onBehalf, "Owner")];
    return documentText({
      heading: DOC_TITLES[trade] || DOC_TITLES.roofing,
      contractNo: `CTR-${w.id}`,
      workOrder: w.id,
      portal: docPortal(w),
      meta,
      clauses,
      schedules: [
        { title: "Schedule A - Thirty (30) year workmanship warranty", clauses: warrantyTerms(w) },
        ...scopeSchedule(w, facts.scopeSteps),
        priceSchedule,
        changeOrderSchedule
      ],
      signBlocks: [
        { title: "SIGNED FOR TIGER STRIPED", rows: [
          ["Name", company.signer],
          ["Title", "Authorized representative"],
          ["Date", fmtDateTime(signedAt)],
          ["Signature", `/s/ ${company.signer}`]
        ] },
        { title: "SIGNED BY THE OWNER", rows: [
          ["Name", signer],
          ["Capacity", w.customer2 ? `Co-owner / authorized party for ${w.customer || "Owner"}` : "Owner"] ,
          ["Package", `${pkgLabel} package`],
          ["Date", fmtDateTime(signedAt)],
          ["Signature", `/s/ ${signer}`],
          ["Notice address", `${w.address || ""}, ${w.city || ""}, Alberta ${w.postal || ""}`.trim()],
          ["Email for notices", ownerEmail || "On file"]
        ] },
        ...onBehalfBlock(facts.onBehalf, "Owner")
      ],
      note: `Signed electronically by ${signer} on ${fmtDateTime(signedAt)}. Package: ${pkgLabel} package${pkgProduct ? ` (${pkgProduct})` : ""}. Contract price: ${money(book.total)} CAD including GST. Escrow agreement ESC-${w.id} is signed at the same time and forms part of this Agreement. Template version ${CONTRACT_TEMPLATE_VERSION}; prepared for review by legal counsel and not legal advice.`
    });
  };
  var escrowAgreementText = (w, facts = {}) => {
    const company = contractCompany();
    const book = customerPriceBook(w);
    const trade = docTrade(w);
    const isSolar = trade === "solar";
    const signedAt = facts.signedAt || (/* @__PURE__ */ new Date()).toISOString();
    const signer = facts.signer || w.customer || "Owner";
    const clauses = [
      { h: "Parties, property and purpose", p: [
        `This Escrow Payment and Release Agreement (this "Escrow Agreement") is made as of ${fmtDateTime(signedAt)} at ${contractPlace()}, between ${company.name}, with its business address at ${company.address}, telephone ${company.phone}, email ${company.email} (the "Company" or the "Escrow Administrator"), and ${w.customer || "the Owner"}, for the property at ${w.address}, ${w.city}, Alberta ${w.postal || ""} (the "Property").`,
        `The Owner and the Company are parties to the customer contract for work order ${w.id} dated the same date (the "Customer Contract"). This Escrow Agreement forms part of the Customer Contract and governs the receipt, holding, release and refund of the Owner's money for the Work. If there is a conflict between this Escrow Agreement and the Customer Contract, the Customer Contract governs, except that this Escrow Agreement governs the operation of the Escrow account and releases.`
      ] },
      { h: "Definitions", p: [
        `Capitalized terms have the meanings in the Customer Contract. In this Escrow Agreement: "Escrow" means the segregated escrow account and ledger administered by the Company for work order ${w.id}; "Escrow Funds" means all money paid by the Owner into the Escrow, including GST; "Material Release" means a release for the exact amount of a paid supplier invoice for materials delivered to the Property; "Completion Release" means the release of the balance of the Escrow Funds after Completion Acceptance; "Savings Refund" means the amount by which the Contract Price exceeds the final job cost, including GST on the saving, refundable to the Owner; "Owner Acceptance" means the Owner's written or portal-recorded acceptance of the completed Work; and "Company Acceptance" means Tiger Striped's written or portal-recorded quality acceptance after inspection.`
      ] },
      { h: "Establishment and funding of the Escrow", p: [
        `The Owner pays the full Contract Price of ${money(book.total)} CAD, including GST of ${money(book.gst)}, into the Escrow after the auction is awarded and the Customer Contract and this Escrow Agreement are signed. No deposit is collected and no payment is made to the Company outside the Escrow before the Work starts.`, 
        `The Company receives and holds the Escrow Funds in a separate account or segregated ledger identified for work order ${w.id}, kept apart from the Company's operating funds and records, and acts as escrow administrator for the limited purposes of this Escrow Agreement. The Escrow Funds are the Owner's money held for the Work; they are not a loan, advance, deposit or payment to the Company, do not become the Company's property merely because an invoice is issued, and are not available for the Company's general creditors. The Owner receives a receipt for every payment into the Escrow, and the Company maintains a ledger showing every deposit, release and balance.`
      ] },
      { h: "Authorized releases only", p: [
        `The Company may release Escrow Funds only for: (a) the exact amount of a Material Release under clause 5; (b) the Completion Release under clause 6; (c) a Change Order top-up under clause 8; (d) a Savings Refund to the Owner under clause 7; or (e) a refund or return of funds to the Owner under clause 12 or under the Customer Contract or Applicable Law. No other withdrawal, set-off, fee, advance or transfer is permitted. The procurement fee and office administration fee are released only as part of the Completion Release, not earlier.`
      ] },
      { h: "Material release conditions", p: [
        `A Material Release is limited to the exact amount of the supplier invoice for materials delivered to the Property, including GST, and is made only after the Company has paid that supplier invoice in full. Before releasing a Material Release, the Company must have on file the paid supplier invoice, or the supplier's receipt or bank record showing payment in full, and a lien waiver from that supplier. No Material Release is made on account of an unpaid, partially paid or estimated supplier invoice.`, 
        `The total of all Material Releases cannot exceed the supplier invoices actually paid for the Work and cannot exceed the Escrow Funds on deposit. A Material Release is not a payment for labour, margin, overhead, procurement fee or office fee. The Company records the supplier invoice number, supplier name, amount paid, release date and lien waiver in the job ledger, and the Owner may view the record in the portal.`
      ] },
      { h: "Completion release conditions", p: [
        isSolar ? `The Completion Release is made only after the system is installed, commissioned and inspected, the supplier invoice has been paid in full, and both Owner Acceptance and Company Acceptance have been recorded in writing or in the portal.` : `The Completion Release is made only after the Work is complete to the standard in the Customer Contract, the supplier invoice has been paid in full, the punch list has been closed, the site is clean, and both Owner Acceptance and Company Acceptance have been recorded in writing or in the portal.`,
        `Owner Acceptance alone, Company Acceptance alone, a crew sign-off or a verbal statement is not enough. The Company may withhold the Completion Release while any part of the Work is incomplete, defective, damaged or subject to a good-faith deficiency or dispute notice. The Company releases the undisputed balance of the Escrow Funds to itself as payment for the completed Work and files a final receipt and reconciliation showing the Contract Price, all Change Orders, the Material Releases, the Completion Release, any Savings Refund and the closing balance.`
      ] },
      { h: "Savings refund and final reconciliation", p: [
        `If the final job cost is less than the Contract Price because of the auction, a lower supplier or crew cost, a rate reduction or the profit share, the difference, including the GST on the saving, is the Owner's money and is refunded to the Owner from the Escrow at Completion with the final receipt. The Company does not keep a saving that belongs to the Owner and does not use it to pay a fee or charge not disclosed in the Customer Contract.`, 
        `The final reconciliation shows the original Contract Price, every approved Change Order, the total Material Releases, the Completion Release, any amount withheld for a good-faith dispute, the Savings Refund and the final balance of the Escrow. If the reconciliation discloses an overpayment or underpayment, the Company corrects it promptly and provides a revised receipt.`
      ] },
      { h: "Change orders and additional funding", p: [
        `A Change Order under the Customer Contract is paid into the Escrow by the Owner before the changed work starts. The added amount is held with the rest of the Escrow Funds subject to the same release rules, including the requirement for both Owner Acceptance and Company Acceptance of the changed work. The Company may not release a Change Order amount on the basis of the original Work being complete.`
      ] },
      { h: "Records, statements and audit", p: [
        `The Company keeps complete and accurate records of every payment into and out of the Escrow, including dates, amounts, payees, supplier invoices, lien waivers, receipts, acceptances and refunds, for at least seven (7) years after Completion or the longer period required by law. The Owner may ask for a statement of the Escrow at any time and may inspect the records relating to the Owner's own job on reasonable notice.`, 
        `The Company does not pay interest on the Escrow Funds unless Applicable Law requires it. The Company corrects any clerical error in the ledger or a receipt promptly after notice and does not rely on an erroneous entry to deny a release or refund. The Owner's rights under the Consumer Protection Act (Alberta) and the Prompt Payment and Construction Lien Act (Alberta) are not limited by any record in the portal.`
      ] },
      { h: "Holdback, liens and statutory rights", p: [
        `The parties acknowledge that the Prompt Payment and Construction Lien Act (Alberta) (the "PPCLA") applies to the Work. To the extent the PPCLA requires or permits a holdback, the Owner may retain the statutory holdback of ten percent (10%) from any payment otherwise payable, including within the Escrow, for the statutory holdback period. Nothing in this Escrow Agreement waives, limits or contracts out of the PPCLA, including the Owner's obligation to retain holdback, the Contractor's or a subcontractor's prompt payment rights, lien rights and adjudication rights, or the time limits in the Act.`, 
        `The Company provides lien waivers from suppliers whose invoices are paid from the Escrow and pays its subcontractors in accordance with the PPCLA. A party may refer an eligible payment dispute to adjudication under the PPCLA, and the Escrow Administrator must comply with a binding adjudication decision or court order affecting the Escrow Funds.`
      ] },
      { h: "Withholding, disputes and suspension", p: [
        `The Owner may give a written notice of deficiency or dispute stating the amount withheld and the reason, and the Company must keep the disputed amount in the Escrow until the dispute is resolved by agreement, adjudication or a binding court or arbitrator's decision. The undisputed portion of the Completion Release may be released when its conditions are met. The Company may not use a dispute about one item to withhold an unrelated amount that is due and undisputed.`, 
        `If the Work is suspended for a reason not caused by the Owner, including a Force Majeure Event, hidden condition or permit delay, no release is made during the suspension except a Material Release that meets clause 5. If the suspension continues for more than thirty (30) days, either party may terminate under the Customer Contract and clause 12 of this Escrow Agreement applies.`
      ] },
      { h: "Termination and return of funds", p: [
        `On cancellation or termination of the Customer Contract, the Escrow Administrator reconciles the Escrow within ten (10) Business Days after receiving the written notice or after the cancellation period ends. The Owner receives the unused Escrow Funds, including any Savings Refund and GST on it, and the Company is paid only the amount properly earned for Work performed and non-cancellable materials or custom items ordered for the Work, as documented and as permitted by the Customer Contract and Applicable Law.`, 
        `On a cancellation under the Buyer's Right to Cancel in the Customer Contract, the Company refunds the Owner's money within fifteen (15) days as required by the Consumer Protection Act (Alberta) and returns any trade-in or its cash value. A refund is made by the same method as the original payment where practicable, or by another traceable method agreed by the Owner. The Owner's statutory cancellation, refund and complaint rights are not limited by this Escrow Agreement.`
      ] },
      { h: "Escrow administrator duties and liability", p: [
        `The Company administers the Escrow in good faith, with the care, diligence and skill of a reasonable escrow administrator, and in accordance with the Customer Contract, this Escrow Agreement and Applicable Law. The Company is not a bank, trust company or insurer, does not invest the Escrow Funds, and is not liable for a loss caused by a bank failure, a payment processor failure or a Force Majeure Event except to the extent caused by its own negligence, fraud or wilful misconduct.`, 
        `The Company's liability as Escrow Administrator is limited to the amount of the Escrow Funds and any loss caused by its negligence, fraud or wilful misconduct. Nothing in this Escrow Agreement limits a right of the Owner that cannot be limited by law or any liability of the Company under the Customer Contract for the Work.`
      ] },
      { h: "Notices, electronic signatures and general", p: [
        `Notices under this Escrow Agreement are given as provided in the Customer Contract, to the addresses in that Agreement or in the portal. This Escrow Agreement is governed by the laws of Alberta and the laws of Canada that apply in Alberta. The parties agree to sign electronically under the Electronic Transactions Act (Alberta); a typed name or a portal signature has the same effect as a handwritten signature. This Escrow Agreement, the Customer Contract and the documents referred to in them form the entire agreement about the Escrow. If a provision is unenforceable, the rest remains in force. A waiver must be in writing. The dispute resolution clause of the Customer Contract applies to a dispute under this Escrow Agreement, without limiting any statutory right.`
      ] },
      ...onBehalfClause(facts.onBehalf, "Owner")
    ];
    return documentText({
      heading: "ESCROW PAYMENT AND RELEASE AGREEMENT",
      contractNo: `ESC-${w.id}`,
      workOrder: w.id,
      portal: docPortal(w),
      meta: [
        ["Customer contract", `CTR-${w.id}`],
        ["Owner", w.customer || ""],
        ["Property", `${w.address || ""}, ${w.city || ""}, Alberta`],
        ["Company", company.name],
        ["Business address", company.address],
        ["Telephone", company.phone],
        ["Email", company.email],
        ["GST registration no.", company.gst || "Not provided"],
        ["Escrow amount", `${money(book.total)} CAD (including GST of ${money(book.gst)})`],
        ["Escrow administrator", company.name],
        ["Release rules", "Exact paid supplier invoice first; balance only after Owner and Company Acceptance"]
      ],
      clauses,
      signBlocks: [
        { title: "SIGNED FOR TIGER STRIPED", rows: [
          ["Name", company.signer],
          ["Title", "Authorized representative"],
          ["Date", fmtDateTime(signedAt)],
          ["Signature", `/s/ ${company.signer}`]
        ] },
        { title: "SIGNED BY THE OWNER", rows: [
          ["Name", signer],
          ["Capacity", "Owner"],
          ["Date", fmtDateTime(signedAt)],
          ["Signature", `/s/ ${signer}`]
        ] },
        ...onBehalfBlock(facts.onBehalf, "Owner")
      ],
      note: `Signed with customer contract CTR-${w.id} by ${signer} on ${fmtDateTime(signedAt)}. Release conditions: exact supplier invoice paid first; completion release only after Owner acceptance and Tiger Striped acceptance. Template version ${CONTRACT_TEMPLATE_VERSION}; prepared for review by legal counsel and not legal advice.`
    });
  };
  var contractorContractText = (w, facts = {}) => {
    const trade = docTrade(w);
    const t = tradeOf(trade);
    const product = productOf(w);
    const company = contractCompany();
    const signedAt = facts.signedAt || (/* @__PURE__ */ new Date()).toISOString();
    const signer = facts.signer || "";
    const subCompany = String(facts.company || "the Subcontractor").trim() || "the Subcontractor";
    const contact = String(facts.contact || signer || "").trim();
    const total = Number(facts.total) || 0;
    const rate = Number(facts.rate) || 0;
    const dates = contractTargetDates(w, signedAt);
    const clauses = [...contractorTerms(w, { ...facts, company: subCompany, contact, rate, total, signedAt }), ...onBehalfClause(facts.onBehalf, "Subcontractor")];
    return documentText({
      heading: "PARTNER SUBCONTRACTOR AGREEMENT",
      contractNo: `SUB-${w.id}`,
      workOrder: w.id,
      portal: docPortal(w),
      meta: [
        ["Company", company.name],
        ["Business address", company.address],
        ["Telephone", company.phone],
        ["Email", company.email],
        ["GST registration no.", company.gst || "Not provided"],
        ["Subcontractor", subCompany],
        ["Subcontractor contact", contact || "On file"],
        ["Property", `${w.address || ""}, ${w.city || ""}, Alberta${w.postal ? ` ${w.postal}` : ""}`],
        ["Customer", w.customer || "Owner"],
        ["Trade", t.label],
        ["Product", product],
        ["Quantity", qtyText(w)],
        ["Bid rate (labour)", rate ? `${money(rate)} per ${t.unit}` : "See work order"],
        ["Subcontract price (labour, before GST)", `${money(total)} CAD`],
        ["Target start date", `${fmtDate(dates.start, true)} (subject to Start Conditions)`],
        ["Target completion date", `${fmtDate(dates.completion, true)} (subject to permitted extensions)`],
        ["Holdback", "10% retained; released 30 days after crew payment, subject to PPCLA"]
      ],
      clauses,
      schedules: [
        { title: "Schedule A - Subcontractor thirty (30) year workmanship warranty", clauses: subcontractorWarrantyTerms(w, { company: subCompany, contact }) },
        ...scopeSchedule(w, facts.scopeSteps)
      ],
      signBlocks: [
        { title: "SIGNED FOR TIGER STRIPED", rows: [
          ["Name", company.signer],
          ["Title", "Authorized representative"],
          ["Date", fmtDateTime(signedAt)],
          ["Signature", `/s/ ${company.signer}`]
        ] },
        { title: "SIGNED BY THE SUBCONTRACTOR", rows: [
          ["Company", subCompany],
          ["Name", signer || contact],
          ["Capacity", "Authorized representative / principal"],
          ["Date", fmtDateTime(signedAt)],
          ["Signature", signer ? `/s/ ${signer}` : "________________"]
        ] },
        ...onBehalfBlock(facts.onBehalf, `Subcontractor - ${subCompany}`)
      ],
      note: `Partner subcontract agreement for work order ${w.id}. Subcontract price ${money(total)} CAD labour before GST at ${rate ? `${money(rate)} per ${t.unit}` : "the bid rate"}. Payment: 14 days after completion and inspection, from Company funds after the Owner's completion payment leaves Escrow, less the 10% holdback released 30 days after crew payment, subject to the Prompt Payment and Construction Lien Act (Alberta). Template version ${CONTRACT_TEMPLATE_VERSION}; prepared for review by legal counsel and not legal advice.`
    });
  };
  var warrantyText = (w) => {
    const trade = docTrade(w);
    const t = tradeOf(trade);
    const product = productOf(w);
    const company = contractCompany();
    const completed = w.completionAcceptance?.customerAt || w.completionAcceptance?.officeAt || w.contractorPaidAt || w.reportedAt || w.contract?.signedAt || todayISO();
    const clauses = warrantyTerms(w);
    return documentText({
      heading: "THIRTY (30) YEAR WORKMANSHIP WARRANTY CERTIFICATE",
      contractNo: `WAR-${w.id}`,
      workOrder: w.id,
      portal: docPortal(w),
      meta: [
        ["Warranty no.", `W-${w.id}`],
        ["Customer contract", `CTR-${w.id}`],
        ["Warrantor", company.name],
        ["Business address", company.address],
        ["Telephone", company.phone],
        ["Email", company.email],
        ["Owner", w.customer || ""] ,
        ["Property", `${w.address || ""}, ${w.city || ""}, Alberta`],
        ["Trade", t.label],
        ["Product", product],
        ["Quantity", qtyText(w)],
        ["Roof pitch", trade === "roofing" ? pitchText(w) : "Not applicable"],
        ["Warranty period", "30 years from Substantial Completion"],
        ["Substantial Completion (recorded)", fmtDate(completed, true)]
      ],
      clauses,
      signBlocks: [
        { title: "ISSUED FOR TIGER STRIPED", rows: [
          ["Name", company.signer],
          ["Title", "Authorized representative"],
          ["Date", fmtDate(todayISO(), true)],
          ["Issued under", `Customer contract CTR-${w.id}`]
        ] }
      ],
      note: `Warranty certificate W-${w.id}. The thirty (30) year workmanship warranty is given by ${company.name} and runs with the Property. Keep this certificate, the manufacturer documents and the maintenance record with the home. Template version ${CONTRACT_TEMPLATE_VERSION}; prepared for review by legal counsel and not legal advice.`
    });
  };
  var textDataUrl = (text) => "data:text/plain;base64," + btoa(unescape(encodeURIComponent(String(text || ""))));
  /* The signed agreement as a real PDF: the same clauses and schedules, laid out
     with the Tiger Striped letterhead, and every signature block drawn as a
     signed card with the electronic signature shown in pen colour. */
  var buildContractPdf = (text, opts = {}) => {
    const raw = String(text || "").replace(/\r/g, "").split("\n");
    let at = 0;
    if (/^TIGER STRIPED$/i.test((raw[0] || "").trim())) at = 1;
    let title = String(opts.title || "").trim();
    if (!title && raw[at] && !/^=+$/.test((raw[at] || "").trim())) {
      title = raw[at].trim();
      at += 1;
    }
    while (at < raw.length && /^=+$/.test((raw[at] || "").trim())) at += 1;
    const meta = [];
    while (at < raw.length) {
      const ln = raw[at];
      if (!ln.trim()) { at += 1; break; }
      if (/^\s{2,}/.test(ln) && meta.length) {
        meta[meta.length - 1].v += ` ${ln.trim()}`;
      } else {
        const m = /^([^:]{1,48}):\s*(.*)$/.exec(ln.trim());
        if (m) meta.push({ k: m[1].trim(), v: m[2].trim() });
        else meta.push({ k: "", v: ln.trim() });
      }
      at += 1;
    }
    const pages = [];
    let ops = [];
    let y = 0;
    let pageNo = 1;
    const office = typeof pdfOfficeDetails === "function" ? pdfOfficeDetails() : [];
    const brand = pdfBrandHeader({ office });
    ops.push(...brand.ops);
    y = brand.bottom - 6;
    const newPage = () => {
      pages.push(ops.join("\n"));
      ops = [];
      const slim = pdfBrandSlim({ right: `${opts.reference || title || "Contract"} \xB7 continued` });
      ops.push(...slim.ops);
      y = slim.bottom - 8;
      pageNo += 1;
    };
    const ensure = (need = 18) => {
      if (y - need < 92) newPage();
    };
    const write = (value, { size = 9.3, bold = false, font = null, x = M, align = "left", color = PDF_BRAND.ink, yy = null } = {}) => {
      if (value == null || value === "") return;
      const fontId = font || (bold ? "F2" : "F1");
      const xx = align === "right" ? RIGHT - textWidth(value, size, bold, fontId) : x;
      ops.push(`BT ${color} rg /${fontId} ${size} Tf 1 0 0 1 ${xx.toFixed(1)} ${(yy == null ? y : yy).toFixed(1)} Tm (${pdfText(value)}) Tj ET`);
    };
    const kicker = (label, size = 10) => {
      ensure(42);
      y -= 5;
      ops.push(`${PDF_BRAND.copper} RG 1 w ${M} ${y.toFixed(1)} m ${RIGHT} ${y.toFixed(1)} l S`);
      y -= 14;
      wrap(String(label), size, RIGHT - M, true).forEach((ln) => {
        ensure(size * 1.4);
        write(ln, { size, bold: true, color: PDF_BRAND.ink });
        y -= size * 1.35;
      });
      y -= 7;
    };
    if (title) {
      wrap(title, 17, RIGHT - M, true).forEach((ln) => {
        write(ln.toUpperCase(), { size: 17, bold: true, font: "F3", color: PDF_BRAND.ink });
        y -= 21;
      });
      y -= 2;
      ops.push(`${PDF_BRAND.copper} RG 1.4 w ${M} ${y.toFixed(1)} m ${RIGHT} ${y.toFixed(1)} l S`);
      y -= 18;
    }
    if (meta.length) {
      meta.forEach(({ k, v }) => {
        const vw = wrap(v || "-", 9.2, RIGHT - M - 150);
        const kw = k ? wrap(k, 8.1, 138) : [];
        const rows = Math.max(kw.length, vw.length);
        const rowH = rows * 11.8 + 3;
        ensure(rowH);
        const top = y;
        kw.forEach((ln, j) => write(ln, { size: 8.1, bold: true, color: PDF_BRAND.muted, x: M, yy: top - j * 11.8 }));
        vw.forEach((ln, j) => write(ln, { size: 9.2, x: M + 150, yy: top - j * 11.8 }));
        y = top - rowH;
      });
      y -= 6;
    }
    let mode = "body";
    let para = "";
    const flushPara = () => {
      const text2 = para.trim().replace(/\s+/g, " ");
      para = "";
      if (!text2) return;
      wrap(text2, 9.3, RIGHT - M).forEach((ln) => {
        ensure(13.5);
        write(ln, { size: 9.3, color: PDF_BRAND.ink });
        y -= 13.3;
      });
      y -= 8;
    };
    for (; at < raw.length; at += 1) {
      const rawLine = raw[at];
      const line = rawLine.replace(/\s+$/, "");
      const trim = line.trim();
      if (!trim) {
        if (mode === "toc") {
          mode = "body";
          continue;
        }
        flushPara();
        y -= 5;
        continue;
      }
      if (/^=+$/.test(trim) || /^-{5,}$/.test(trim)) continue;
      if (trim === "CONTENTS") {
        mode = "toc";
        continue;
      }
      if (mode === "toc") continue;
      if (trim === "SIGNATURES AND EXECUTION") {
        flushPara();
        ensure(230);
        kicker("Signatures and execution", 12);
        mode = "sign";
        continue;
      }
      if (mode === "sign") {
        if (/^[A-Z][A-Z0-9 &(),.'"\/-]{3,}$/.test(trim)) {
          flushPara();
          ensure(110);
          y -= 4;
          write(trim, { size: 9.2, bold: true, color: PDF_BRAND.copperDeep });
          y -= 16;
          continue;
        }
        const colon = trim.indexOf(":");
        if (colon > 0 && colon <= 32) {
          const key = trim.slice(0, colon).trim();
          const val = trim.slice(colon + 1).trim();
          if (/^signature$/i.test(key)) {
            flushPara();
            ensure(76);
            y -= 4;
            ops.push(`q ${PDF_BRAND.warm} rg ${M} ${(y - 42).toFixed(1)} ${(RIGHT - M).toFixed(1)} 46 re f Q`);
            ops.push(`${PDF_BRAND.line} RG 0.8 w ${M} ${(y - 42).toFixed(1)} ${(RIGHT - M).toFixed(1)} 46 re S`);
            write("ELECTRONIC SIGNATURE", { size: 7.2, bold: true, color: PDF_BRAND.copperDeep, yy: y - 6 });
            const isBlank = !val || /^_+$/.test(val);
            const sig = isBlank ? "Not signed" : val;
            write(sig, { size: 18, font: "F4", color: "0.07 0.16 0.36", yy: y - 31 });
            if (!isBlank) {
              const uw = Math.min(RIGHT - M - 20, Math.max(110, textWidth(sig, 18, false, "F4") + 18));
              ops.push(`0.07 0.16 0.36 RG 0.9 w ${(M + 10).toFixed(1)} ${(y - 38).toFixed(1)} m ${(M + 10 + uw).toFixed(1)} ${(y - 38).toFixed(1)} l S`);
            }
            y -= 56;
            continue;
          }
          const kw = wrap(key, 8.1, 138);
          const vw = wrap(val || "-", 9.3, RIGHT - M - 150);
          const rowH = Math.max(kw.length, vw.length) * 11.8 + 4;
          ensure(rowH);
          const top = y;
          kw.forEach((ln, j) => write(ln, { size: 8.1, bold: true, color: PDF_BRAND.muted, x: M, yy: top - j * 11.8 }));
          vw.forEach((ln, j) => write(ln, { size: 9.3, bold: /^(name|company)$/i.test(key), x: M + 150, yy: top - j * 11.8 }));
          y = top - rowH;
          continue;
        }
        wrap(trim, 8.1, RIGHT - M).forEach((ln) => {
          ensure(10.6);
          write(ln, { size: 8.1, color: PDF_BRAND.muted });
          y -= 10.5;
        });
        continue;
      }
      if (/^\s{2,}/.test(line)) {
        para += ` ${trim}`;
        continue;
      }
      flushPara();
      const headingLine = (/^\d+\.\s+/.test(trim) && trim === trim.toUpperCase()) || (trim === trim.toUpperCase() && trim.length > 3 && /[A-Z]/.test(trim) && trim !== "TIGER STRIPED");
      if (headingLine) {
        kicker(trim, 10);
        continue;
      }
      para += ` ${trim}`;
    }
    flushPara();
    if (!pages.length || ops.length) pages.push(ops.join("\n"));
    const gst = contractCompany().gst;
    const footerLeft = `Tiger Striped - Alberta${gst ? ` - GST no. ${gst}` : ""}`;
    const totalPages = pages.length;
    const paged = pages.map((content, idx) => [
      content,
      ...pdfBrandFoot({ left: footerLeft, left2: opts.footer || "", right: totalPages > 1 ? `Page ${idx + 1} of ${totalPages}` : (opts.reference || "Signed copy") })
    ].join("\n"));
    return pdfBytesFromPages(paged, pdfBrandImages(), { title: opts.title || opts.reference || "Tiger Striped contract" });
  };
  var contractPdfFile = (text, opts = {}) => {
    const bytes = buildContractPdf(text, opts);
    return {
      dataUrl: `data:application/pdf;base64,${pdfBase64(bytes)}`,
      bytes: bytes.length,
      size: `${Math.max(1, Math.round(bytes.length / 1024))} KB`,
      mime: "application/pdf"
    };
  };
  var salesTerms = (app, ref) => {
    const company = contractCompany();
    const salesCount = Math.max(1, ((typeof get === "function" ? get()?.roofing?.salesStaff : null) || []).length || 1);
    const salesPlan = typeof salesTeamPlanFor === "function" ? salesTeamPlanFor(salesCount) : { seats: salesCount <= 1 ? 1 : salesCount <= 2 ? 2 : 3, fee: salesCount <= 1 ? 400 : salesCount <= 2 ? 800 : 2500, tier: salesCount <= 1 ? "1 seat" : salesCount <= 2 ? "2 seats" : "3+ seats", range: salesCount <= 1 ? "1 salesman" : salesCount <= 2 ? "2 salesmen" : "3+ salesmen" };
    const seat = salesPlan.fee;
    const seatGst = gstOn(seat);
    const pct = Math.round((typeof SALES_COMMISSION_PCT === "number" ? SALES_COMMISSION_PCT : 0.08) * 100);
    const region = String(app.city || "Calgary").trim() || "Calgary";
    const associate = String(app.company || app.contact || "the Sales Associate").trim();
    const contact = String(app.contact || "").trim();
    const email = String(app.email || app.contactEmail || "").trim();
    const refId = `EMP-${app.id}`;
    return [
      { h: "Parties and engagement", p: [
        `This Sales Associate Agreement (the "Agreement") is made as of the date of electronic signature in the signature block (the "Effective Date"), at ${contractPlace()}, between ${company.name}, with its business address at ${company.address}, telephone ${company.phone}, email ${company.email} (the "Company"), and ${associate}, ${contact ? `attention ${contact}` : "having its contact details on file with the Company"}${email ? `, email ${email}` : ""} (the "Sales Associate").`,
        `The Company engages the Sales Associate to represent the Company and sell the renovation trades offered on the Company's platform in and around ${region}, Alberta (the "Territory"), on the terms of this Agreement. The Sales Associate accepts the engagement and confirms that they have read this Agreement and have had the opportunity to obtain independent legal advice.`
      ] },
      { h: "Recitals, role and authority", p: [
        `The Company operates a managed renovation platform that measures and prices work, offers work to qualified partner contractors through a sealed-bid auction, and holds the customer's payment in escrow for the job. The Sales Associate's role is to develop customer relationships, prepare and follow up quotes using the Company's takeoff and pricing tools, explain the Company's process accurately, and close sales that meet the Company's pricing, disclosure and quality standards.`, 
        `The Sales Associate works in the Territory on the quote inbox, the sales desk and the customer files, and may sell any trade posted on the Company's platform - currently roofing, siding, masonry stone, solar, heating and cooling, electrical, plumbing, hydronic and steam, framing and carpentry, drywall, welding, windows and doors, eavestrough, painting, insulation and concrete - for which the Company has a live offer. The Company may add, change or withdraw a trade offer without notice and without liability to the Sales Associate.`, 
        `The Sales Associate has no authority to: (a) vary a posted price, discount, scope, warranty or payment term; (b) sign or amend a customer contract or an escrow agreement; (c) accept cash, a deposit or a direct payment from a customer; (d) promise a start or completion date that the Company has not confirmed; (e) waive any customer right under the Consumer Protection Act (Alberta); or (f) bind the Company to any expense, supplier, subcontractor or settlement. The Company's customer contract is between the Company and the customer and is signed electronically after the auction is awarded.`
      ] },
      { h: "Independent contractor status", p: [
        `The Sales Associate is an independent contractor and not an employee, partner, agent, joint venturer or franchisee of the Company. "Sales Associate" is a role and service designation only. The Sales Associate controls the manner and means of performing their duties, sets their own hours subject to customer appointments and Company meetings, uses their own phone, computer, vehicle and transportation, may work for other businesses that do not compete with the Company, and is not entitled to employment insurance, CPP or EI contributions from the Company, paid vacation, overtime, sick pay, pension, benefits or severance except where required by law.`, 
        `The Sales Associate is responsible for their own income tax, GST registration and remittance if registered, CPP, EI, business licence, vehicle insurance and business expenses. The Sales Associate must not represent themselves as an employee of the Company and must not create the impression that they can bind the Company beyond the authority in this Agreement.`
      ] },
      { h: "Duties, quoting and customer protection", p: [
        `The Sales Associate must: (a) respond to quote requests promptly and professionally; (b) use the Company's takeoff, measurement, pricing and contract system and record every customer conversation, appointment and follow-up in the quote inbox; (c) explain the scope, price, auction, escrow, warranty and cancellation rights accurately; (d) deliver or present the Buyer's Right to Cancel notice and the customer contract before or at signing; (e) refer every complaint, warranty claim, change request and payment question to the Company's office the same day; and (f) complete the training and compliance acknowledgements the Company requires.`,
        `The Sales Associate must comply with the Consumer Protection Act (Alberta), the Personal Information Protection Act (Alberta), the Competition Act (Canada), the Occupational Health and Safety Act (Alberta) when attending a job site, and all other Applicable Law. The Sales Associate must not use high-pressure or misleading sales practices, misrepresent the Company's identity, price, scope, licensing, warranty or timeline, promise a kickback or incentive that is not approved in writing, sign a customer's name or initial a customer document, or offer a discount outside the Company's posted pricing.`, 
        `Any sale, quote or customer representation made outside the Company's posted price and system is not binding on the Company, and the Sales Associate is responsible for any loss the Company suffers because of an unauthorized promise or misrepresentation.`
      ] },
      { h: "Commission and payment", p: [
        `The Sales Associate earns a commission of ${pct}% of the sold price of every job the Sales Associate closes in the Territory, calculated on the pre-GST sold price actually collected by the Company, exclusive of taxes and third-party fees. Commission is earned and payable when the customer's payment for the job is received and the job closes, and is shown on the Sales Associate's commission statement and the work order.`, 
        `No commission is payable on a cancelled or refunded job, on an unpaid invoice, on a quote that was not accepted, or on a job won by another associate unless the Company approves a split in writing. If a customer is refunded after commission has been paid, the unearned portion may be recovered from future commission or reimbursed by the Sales Associate within thirty (30) days after written notice. The Company may change the commission rate on thirty (30) days' written notice; a change applies only to jobs priced after the notice takes effect.`, 
        `Commission is paid by direct deposit or the payment method on file with the Company's billing run, together with a statement showing the job, sold price, commission rate and amount. The Sales Associate must report any commission error within thirty (30) days after the statement.`
      ] },
      { h: "Sales seat subscription and billing", p: [
        `The Sales Associate pays the sales team seat plan for the current team of ${salesCount} salesman${salesCount === 1 ? "" : "men"}: ${salesPlan.tier} (${salesPlan.range}) at ${money(seat)} per month plus 5% GST (${money(round2(seat + seatGst))} per month). Sales seats follow the size of the sales team: 1 salesman is 1 seat at ${money(400)} a month, 2 salesmen are 2 seats at ${money(800)} a month, and 3+ salesmen are 3 seats at the ${money(2500)} package. The plan covers the sales portal, quote inbox, sales desk, customer files, pricing tools and document library. The first two weeks from the hire date are free, and billing starts after that on the Company's billing run.`, 
        `The seat fee is separate from commission and is not credited against commission. The Company may charge the seat fee to the payment method on file or deduct it from commission or other funds payable to the Sales Associate after written notice. The Company may suspend platform access for non-payment after written notice. The Company may change the seat fee on thirty (30) days' written notice, and the Sales Associate may end this Agreement before the change takes effect. Fees are non-refundable except where required by law.`
      ] },
      { h: "Sales tax (GST)", p: [
        `Sales tax: the sales seat fee is charged at 5% GST under the Excise Tax Act (Canada). The seat fee is ${money(seat)} per month plus GST of ${money(seatGst)}, for a total of ${money(round2(seat + seatGst))} per month.${company.gst ? ` The Company's GST registration number is ${company.gst}.` : ""} Commission is calculated on the pre-GST sold price actually collected. The Sales Associate is responsible for their own GST registration and remittance on commission and any other income.`
      ] },
      { h: "Expenses, equipment and taxes", p: [
        `The Sales Associate supplies their own phone, computer, internet, vehicle, fuel, parking and general business expenses. The Company does not reimburse expenses unless the Company's office approves the expense in writing before it is incurred. The Sales Associate must not charge a customer for a brochure, measurement, estimate, travel or any other item unless the Company's posted pricing authorizes it.`, 
        `The Sales Associate is responsible for all taxes, levies and withholdings on their own income and for any GST registration and remittance. The Company may withhold or report an amount only where required by law. If the Canada Revenue Agency or another authority determines that the Sales Associate is an employee for tax purposes, the Sales Associate and the Company will cooperate to comply with the determination without changing the business terms of this Agreement beyond what the law requires.`
      ] },
      { h: "Term, renewal and termination", p: [
        `This Agreement is month to month, starting on the hire date shown in the hiring letter and continuing until ended under this clause. Either Party may end this Agreement at any time with fourteen (14) days' written notice, without cause and without further obligation except for commission earned before the end date, fees owing and obligations that survive.`, 
        `The Company may suspend or terminate this Agreement immediately, without notice or payment in lieu, if the Sales Associate: (a) commits fraud, theft, forgery or dishonesty; (b) misrepresents the Company, a price, a scope, a warranty or a timeline to a customer; (c) takes or offers a bribe, kickback or unauthorized payment; (d) breaches confidentiality, privacy or non-solicitation; (e) harasses, discriminates against or threatens a customer or co-worker; (f) loses a required licence or fails a compliance requirement; or (g) repeatedly fails to follow the Company's quoting, disclosure or record-keeping rules after written warning.`,
        `On termination, the Sales Associate is paid commission earned on jobs closed and collected before the end date, less any amount owing to the Company. Commission on quotes still open at the end date belongs to the Company unless the Company agrees in writing to pay a share. The Sales Associate must return all Company property, records and customer information and cooperate in a smooth handover of open customers. The Sales Associate is not entitled to notice pay, severance or damages for lost opportunity except as required by law.`
      ] },
      { h: "Conduct, conflicts of interest and workplace respect", p: [
        `The Sales Associate must act honestly, ethically and in the best interests of the Company and its customers, avoid conflicts of interest, and disclose in writing any outside business, family relationship or financial interest that could influence a sale or a referral. The Sales Associate must not accept a gift, commission, referral fee or benefit from a supplier, contractor or customer that could reasonably be seen as improper.`, 
        `The Sales Associate must treat customers, co-workers, contractors and the public with dignity and respect, must not harass, discriminate against or threaten anyone, and must not attend a customer's home or job site impaired by alcohol or drugs. The Sales Associate must follow the Company's safety instructions and any site signage when visiting a job site.`
      ] },
      { h: "Confidentiality and Company information", p: [
        `The Sales Associate must keep confidential the Company's pricing, takeoffs, supplier and contractor rates, customer lists, leads, sales scripts, quote data, auction information, software, financial records and business plans, and must not use or disclose them except to perform this Agreement. The Sales Associate must not copy, forward, download or remove Company records except as required for their duties and must return or delete all Company information at the end of this Agreement.`, 
        `The confidentiality obligation continues for three (3) years after this Agreement ends, and indefinitely for customer personal information, trade secrets and material that is confidential by law. A breach of this clause may cause irreparable harm to the Company and the Company may seek injunctive relief in addition to damages.`
      ] },
      { h: "Privacy, customer data and records", p: [
        `The Sales Associate collects, uses and discloses customer personal information only as necessary to prepare a quote, arrange a measurement, explain the Company's process and follow up on a sale, and must comply with the Personal Information Protection Act (Alberta) and the Company's privacy policy. The Sales Associate must not use customer information for their own marketing, sell or share it with another business, access a customer file without a business reason, or keep customer data on a personal device after termination.`, 
        `Any privacy complaint, access request or data breach the Sales Associate becomes aware of must be reported to the Company's privacy contact immediately. Customer records, quotes, notes and lead information created in the course of this Agreement belong to the Company, whether stored in the Company's portal or on the Sales Associate's device. The Sales Associate must delete any Company customer data from personal devices and accounts within seven (7) days after termination and confirm the deletion in writing.`
      ] },
      { h: "Intellectual property and brand use", p: [
        `The Company's name, logo, trade-marks, portal, pricing system, documents, templates, photographs and content are and remain the Company's property. The Sales Associate may use them only as authorized and only while this Agreement is in force. The Sales Associate must not register a domain, business name, social media account or trade-mark that is confusingly similar to the Company's, and must not present themselves as the owner of the Company or of a customer relationship.`, 
        `Any marketing, social media post, review, testimonial or advertisement the Sales Associate creates about the Company must be truthful, must comply with the Competition Act (Canada) and the Consumer Protection Act (Alberta), must not use a fake review or incentive, and must be approved by the Company before publication if it refers to the Company's brand or pricing.`
      ] },
      { h: "Non-solicitation and non-interference", p: [
        `During this Agreement and for twelve (12) months after it ends, the Sales Associate must not, directly or indirectly, solicit or attempt to solicit a customer or lead the Sales Associate dealt with or learned about through the Company for a competing renovation, roofing or home-improvement service; solicit a Company contractor, employee or sales associate to leave the Company; or use the Company's confidential customer list for any purpose other than this Agreement.`, 
        `This clause does not prevent the Sales Associate from responding to a general advertisement not targeted at Company customers, or from dealing with a customer with whom the Sales Associate had a pre-existing relationship, if the relationship was disclosed to the Company before the sale. The Sales Associate acknowledges that the restrictions are reasonable to protect the Company's goodwill and customer relationships.`
      ] },
      { h: "Platform availability and no guarantee of leads", p: [
        `The Company provides the sales portal, quote inbox and pricing tools on an "as available" basis and may maintain, update, suspend or change them. The Company does not guarantee any number of leads, quotes, appointments or sales, or any level of commission, income or territory exclusivity. The Sales Associate is not an exclusive representative and the Company may engage other sales associates, contractors or channels in the Territory.`, 
        `The Company is responsible for performing the customer contract, delivering the Work through its partner contractors, honoring the thirty (30) year workmanship warranty and administering the escrow. The Sales Associate is not responsible for the performance of the Work or the Company's warranty obligations, and must not promise that the Sales Associate personally will perform, supervise or warrant the Work.`
      ] },
      { h: "Warranties, indemnity and liability", p: [
        `The Sales Associate represents and warrants that they have the right to enter into this Agreement, that they will comply with Applicable Law and the Company's policies, that all information they give the Company and customers is accurate and complete, and that they hold any licence, registration or insurance required for their activities.`, 
        `The Sales Associate indemnifies the Company against direct loss, damage, fines, penalties and reasonable legal costs arising from the Sales Associate's misrepresentation, unauthorized promise or discount, breach of confidentiality, privacy breach, fraud, dishonesty, breach of this Agreement or wilful misconduct. The Company indemnifies the Sales Associate against direct loss arising from the Company's breach of this Agreement or its own negligence, except to the extent caused by the Sales Associate.`, 
        `Neither Party is liable for indirect or consequential loss, including lost profit, lost commission or loss of opportunity. The Company's aggregate liability to the Sales Associate under this Agreement is limited to the commission payable for the three (3) month period before the claim arose. Nothing in this clause limits liability that cannot be limited by law, or the Sales Associate's obligation to repay unearned commission or return Company property.`
      ] },
      { h: "Notices", p: [
        `A notice under this Agreement must be in writing and sent by email to the address in this Agreement or on the Company's portal, or by hand delivery. Notices to the Company go to ${company.email}, attention: Office Manager. Notices to the Sales Associate go to the email address in this Agreement or on file in the portal. A notice sent by email before 5:00 p.m. Mountain Time on a Business Day is treated as received that day, and otherwise on the next Business Day. A Party may change its notice address by written notice.`
      ] },
      { h: "Dispute resolution and governing law", p: [
        `The Parties first try to resolve any dispute by good-faith discussion within ten (10) Business Days after written notice. If that fails, either Party may propose mediation in Alberta, with the mediator's fee shared equally. If mediation does not resolve the dispute, the Parties agree that the dispute will be finally resolved by binding arbitration under the Arbitration Act (Alberta) before a single arbitrator in Calgary, Alberta, unless the Parties agree in writing to another arbitrator or venue. The arbitrator's award is final and binding and may be entered as a judgment in any court of competent jurisdiction.`, 
        `This Agreement is governed by the laws of Alberta and the laws of Canada that apply in Alberta. The Parties submit to the jurisdiction of the courts of Alberta for any matter not subject to arbitration. Either Party may seek urgent injunctive relief from a court to protect confidentiality, privacy or property.`
      ] },
      { h: "Electronic signatures and general provisions", p: [
        `The Parties agree to sign this Agreement electronically under the Electronic Transactions Act (Alberta). A typed name in the signature block or an electronic signature in the Company's portal has the same effect as a handwritten signature. This Agreement may be signed in counterparts and delivered electronically, and each Party may rely on the Company's stored copy as evidence of the signed Agreement.`, 
        `This Agreement, the hiring letter and the Company's platform rules referred to in it form the entire agreement between the Parties about the Sales Associate's engagement and replace any earlier discussion or representation. No amendment is binding unless in writing and signed by both Parties. If a provision is unenforceable, the rest remains in force. A waiver must be in writing. Clauses about confidentiality, privacy, non-solicitation, intellectual property, commission adjustments, indemnity, liability, notices and dispute resolution survive termination. The Parties confirm that they have read this Agreement, understand it, and have had the opportunity to seek independent legal advice.`
      ] }
    ];
  };
  var salesAgreementText = (app, ref, signature, signedAt, onBehalf2 = null) => {
    const company = contractCompany();
    const signed = Boolean(signedAt);
    const salesCount = Math.max(1, ((typeof get === "function" ? get()?.roofing?.salesStaff : null) || []).length || 1);
    const salesPlan = typeof salesTeamPlanFor === "function" ? salesTeamPlanFor(salesCount) : { seats: salesCount <= 1 ? 1 : salesCount <= 2 ? 2 : 3, fee: salesCount <= 1 ? 400 : salesCount <= 2 ? 800 : 2500, tier: salesCount <= 1 ? "1 seat" : salesCount <= 2 ? "2 seats" : "3+ seats" };
    const seat = salesPlan.fee;
    const pct = Math.round((typeof SALES_COMMISSION_PCT === "number" ? SALES_COMMISSION_PCT : 0.08) * 100);
    const region = String(app.city || "Calgary").trim() || "Calgary";
    const clauses = [...salesTerms(app, ref), ...onBehalfClause(onBehalf2, "Sales Associate")];
    return documentText({
      heading: "SALES ASSOCIATE AGREEMENT",
      contractNo: `EMP-${app.id}`,
      portal: company.name,
      meta: [
        ["Company", company.name],
        ["Business address", company.address],
        ["Telephone", company.phone],
        ["Email", company.email],
        ["GST registration no.", company.gst || "Not provided"],
        ["Sales Associate", app.company || app.contact || ""] ,
        ["Contact", app.contact || ""] ,
        ["Region", `${region}, Alberta`],
        ["Trade coverage", "All trades offered on the Tiger Striped platform"],
        ["Commission", `${pct}% of the pre-GST sold price actually collected`],
        ["Sales team seat plan", `${salesPlan.tier} (${salesPlan.range}) \u00B7 ${money(seat)} per month plus 5% GST (${money(round2(seat + gstOn(seat)))} per month)`],
        ["Free trial", "First 2 weeks from hire date"],
        ["Term", "Month to month; 14 days' written notice"]
      ],
      clauses,
      signBlocks: [
        { title: "SIGNED FOR TIGER STRIPED", rows: [
          ["Name", company.signer],
          ["Title", "Hiring desk / authorized representative"],
          ["Date", signed ? fmtDateTime(signedAt) : "________________"],
          ["Signature", signed ? `/s/ ${company.signer}` : "________________"]
        ] },
        { title: "SIGNED BY THE SALES ASSOCIATE", rows: [
          ["Name", signed ? signature : app.contact || ""],
          ["Company / business name", app.company || "Independent"],
          ["Date", signed ? fmtDateTime(signedAt) : "________________"],
          ["Signature", signed ? `/s/ ${signature}` : "________________"]
        ] },
        ...onBehalfBlock(onBehalf2, `Sales Associate - ${app.contact || app.company || ""}`)
      ],
      note: `Sales associate agreement EMP-${app.id}. ${pct}% commission on the pre-GST sold price actually collected; sales team seat plan ${salesPlan.tier} (${salesPlan.range}) at ${money(seat)} per month plus GST; first two weeks free; month-to-month with 14 days' written notice. Signed ${signed ? `by ${signature} on ${fmtDateTime(signedAt)}` : "pending signature"}. Template version ${CONTRACT_TEMPLATE_VERSION}; prepared for review by legal counsel and not legal advice.`
    });
  };
  var foremanTerms = (app, ref) => {
    const company = contractCompany();
    const gstReg = company.gst ? ` The Company's GST registration number is ${company.gst}.` : "";
    const mainFee = 2500;
    const rating = (typeof ROSTER_MIN_RATING === "number" ? ROSTER_MIN_RATING : 3.9).toFixed(1);
    const partner = String(app.company || app.contact || "the Partner").trim();
    const contact = String(app.contact || "").trim();
    const city = String(app.city || "Calgary").trim() || "Calgary";
    const crew = Number(app.crew) || Number(ref?.crew) || 4;
    const subPlan = typeof partnerSeatPlanFor === "function" ? partnerSeatPlanFor({ crew }) : { seats: crew <= 4 ? 1 : crew <= 8 ? 2 : 3, fee: crew <= 4 ? 400 : crew <= 8 ? 800 : 2500, tier: crew <= 4 ? "1 seat" : crew <= 8 ? "2 seats" : "3+ seats", range: crew <= 4 ? "up to 4 workers" : crew <= 8 ? "up to 8 workers" : "12+ workers" };
    const subFee = subPlan.fee;
    const subGst = gstOn(subFee);
    const trade = String(app.trade || "roofing");
    const tradeLabel = trade === "solar" ? "solar PV" : trade === "roofing" ? "roofing" : (typeof tradeOf === "function" ? tradeOf(trade).label.toLowerCase() : trade);
    const email = String(app.email || app.contactEmail || "").trim();
    return [
      { h: "Parties and background", p: [
        `This Partner Subcontractor and Subscription Agreement (the "Agreement") is made as of the date of electronic signature in the signature block (the "Effective Date"), at ${contractPlace()}, between ${company.name}, with its business address at ${company.address}, telephone ${company.phone}, email ${company.email}${gstReg} (the "Company"), and ${partner}, ${contact ? `attention ${contact}` : "having its contact details on file with the Company"}${email ? `, email ${email}` : ""}, operating ${crew} worker${crew === 1 ? "" : "s"} out of ${city}, Alberta (the "Partner" or the "Subcontractor").`,
        `The Company operates a managed renovation platform that measures and prices work, offers work to qualified partner contractors through a sealed-bid auction, holds the customer's payment in escrow, and contracts with homeowners in its own name. The Partner wishes to join the Company's contractor network, receive auction access and bid for work in and around ${city}, Alberta (the "Territory"). The Partner confirms that it has read this Agreement and the hiring letter, and has had the opportunity to obtain independent legal advice.`
      ] },
      { h: "Partner designation and independent contractor status", p: [
        `The Partner is one of the Company's carefully selected partners and is held in the highest regard. "Partner" is a service and marketing designation only. The Partner is an independent contractor and not an employee, partner, joint venturer, agent or franchisee of the Company. Nothing in this Agreement creates a legal partnership, agency, trust, employment or fiduciary relationship.`,
        `The Partner supplies its own tools, equipment, vehicles, transportation, supervision, crew, payroll, source deductions, CPP and EI contributions, WCB premiums, licences, insurance and business expenses; controls the manner and means of performing its work; sets its own hours subject to each job schedule; may work for other customers; and is not an employee of the Company. Nothing in this Agreement guarantees any volume of work, any number of bids or any territory exclusivity. The Partner is free to bid on any job it is qualified to perform and may decline any job.`
      ] },
      { h: "Definitions and interpretation", p: [
        `In this Agreement: "Applicable Law" means the laws of Alberta and Canada that apply in Alberta, including the Prompt Payment and Construction Lien Act (Alberta) (the "PPCLA"), the Occupational Health and Safety Act (Alberta) and OHS Code, the Workers' Compensation Act (Alberta), the Safety Codes Act, the Personal Information Protection Act (Alberta) ("PIPA"), the Electronic Transactions Act (Alberta) and the Arbitration Act (Alberta), as amended. "Business Day" means a day other than a Saturday, Sunday or Alberta statutory holiday.`, 
        `"Auction" means the Company's sealed-bid process for awarding a work order to a partner contractor. "Bid Fee" means the fee posted on the platform at the time a bid is placed. "Job Agreement" means the separate Partner Subcontractor Agreement signed for a particular work order, which incorporates this Agreement and sets the scope, price, schedule and warranty for that job. "Partner Subscription" means the monthly fee for the Partner's access to the partner portal, auction feed and work orders. "Owner" means the homeowner who contracted with the Company. "Roster" means the list of active partner contractors eligible to bid.`,
        `Headings are for convenience only. The singular includes the plural. "Including" means "including without limitation". A reference to a statute includes its regulations and amendments. If there is a conflict between this Agreement and a Job Agreement, the Job Agreement governs the scope, price, schedule and warranty for that job, and this Agreement governs the general relationship, platform access, fees, conduct and insurance.`
      ] },
      { h: "Term, territory and trade coverage", p: [
        `This Agreement starts on the Effective Date and continues month to month until ended under this Agreement, unless the hiring letter states a different start date. The Partner is engaged for work in the Territory and, where certified, qualified and insured, for ${tradeLabel} and any other trade posted on the Company's auction feed, including roofing, siding, masonry stone, solar, heating and cooling, electrical, plumbing, hydronic and steam, framing and carpentry, drywall, welding, windows and doors, eavestrough, painting, insulation and concrete.`, 
        `The Company may add, change, restrict or withdraw a trade offer, change the auction rules or fees on notice, or suspend the Partner from bidding for a trade in its reasonable discretion. The Partner must not bid on work it is not licensed, certified, insured and equipped to perform.`
      ] },
      { h: "Platform access, sealed-bid auction and bidding", p: [
        `The Company grants the Partner access to the partner portal, auction feed, job chat, safety forms, payment records and document library for the Term. Work is won by sealed bid at the posted price per unit for the trade. Bids stay sealed from other contractors until the auction closes. The Bid Fee shown on the platform when the bid is placed is paid to the Company (plus GST) and is non-refundable unless the Company cancels the auction or the Work is not awarded.`, 
        `The Partner must not rig, manipulate or share bids, collude with another contractor, use another contractor's identity or licence, bid in bad faith, submit a bid below the posted floor or above the posted ceiling, or attempt to access another contractor's bid or account. The Company may reject an incomplete, non-compliant or suspicious bid, verify the Partner's licence, insurance and WCB coverage, withdraw a bid, re-award an auction or suspend the Partner for a breach. A bid is an offer to perform the Work at the bid price on the Job Agreement terms if awarded.`, 
        `The Company does not guarantee any number of work orders, bid wins, revenue or profit. The Partner acknowledges that the Company's customer pricing, takeoffs, supplier rates and auction data are confidential and must not be shared with any other contractor or customer.`
      ] },
      { h: "Partner subscription, fees and main partner option", p: [
        `The Partner pays the Partner crew seat plan for ${crew} worker${crew === 1 ? "" : "s"}: ${subPlan.tier} (${subPlan.range}) at ${money(subFee)} per month plus 5% GST (${money(round2(subFee + subGst))} per month). Crew seats follow crew size: 1 seat ${money(400)} a month for up to 4 workers, 2 seats ${money(800)} a month for up to 8 workers, and the 3+ seat package at ${money(2500)} a month for 12+ workers (which also covers crews of 9 to 11). The first two weeks from the hire date are free, and billing starts after that on the Company's billing run. The plan covers the partner portal, auction feed, work orders, job chat, safety forms, payment records and document library for the Partner.`, 
        `The Partner Subscription may be paid from the Partner's funds held by the Company after a job or by the payment method on file. If a payment fails, the Company may suspend bidding access and platform access after written notice. The Company may change the Partner Subscription on thirty (30) days' written notice; the Partner may end this Agreement before the change takes effect. Fees are non-refundable except where required by law or stated in this Agreement.`, 
        `The Partner may be offered an optional main partner appointment at ${money(mainFee)} per month plus GST, subject to the Company's separate written approval, which carries the platform features and priority described in the portal. A main partner appointment does not change the Partner's independent status or any Job Agreement term and may be ended on thirty (30) days' written notice. Bid Fees, the Partner Subscription and any other fee are separate from the Job Agreement price and may be set off against funds payable to the Partner after written particulars.`,
        `Sales tax: GST is charged at 5% under the Excise Tax Act (Canada) on the Partner Subscription, on each Bid Fee and on any main partner appointment.${gstReg} The labour price in each Job Agreement is stated before GST. The Partner charges GST on its Proper Invoices only if it is registered for GST and gives the Company its GST registration number before any GST is paid. Each Party is responsible for its own income tax and remittances.`
      ] },
      { h: "Work orders and Job Agreements", p: [
        `Each job the Partner wins requires a separate Job Agreement signed electronically before the Work starts. The Job Agreement incorporates this Agreement, the work order, the bid, the scope sequence, the specifications, the insurance and safety requirements and the thirty (30) year workmanship warranty. The Job Agreement states the labour price, the unit rate, the quantity, the target dates and the payment terms for that job.`, 
        `If the Partner is awarded a job and fails to sign the Job Agreement, fails to meet the Start Conditions (signed customer contract, fully funded Escrow, material release recorded and safety plan), or fails to mobilize when required, the Company may withdraw the award and offer the job to another contractor, at the Partner's liability for the Bid Fee and any documented cost caused by the failure. The Company's customer contract is between the Company and the Owner; the Partner has no direct contract with the Owner and must not ask the Owner for payment, a change or a waiver of any term.`
      ] },
      { h: "Licensing, standards and code compliance", p: [
        `The Partner must hold and maintain every licence, permit, certification and trade qualification the Work requires, including a business licence, a master electrician and electrical contractor licence for electrical or solar work, a licensed plumbing contractor for plumbing work, a licensed gasfitter for gas work, ABSA registration and welding qualification for pressure work, CWB certification for structural welding, and a licensed installer for solar work. The Partner must give the Company copies of its licences, certificates, WCB clearance and insurance certificates before the first job and on each renewal.`, 
        `The Partner must perform all Work in a good and workmanlike manner, to the National Building Code – 2023 Alberta Edition, the Safety Codes Act, the applicable trade codes and standards, the manufacturer's installation instructions and the Job Agreement. The Partner must follow the Company's quality checklist and photograph concealed work before covering it. Work that does not conform is defective and must be corrected at the Partner's cost.`
      ] },
      { h: "Workmanship warranty and customer rating", p: [
        `Every job the Partner performs carries the Company's thirty (30) year workmanship warranty from Substantial Completion, and the Partner gives the warranty in Schedule A of each Job Agreement. The Partner must respond to a leak within twenty-four (24) hours in the first two years and within forty-eight (48) hours afterward, inspect within five (5) Business Days, and correct a covered defect at its own cost within five (5) Business Days after inspection. If the Partner fails to do so, the Company may correct the defect and back-charge the Partner the reasonable cost plus fifteen percent (15%) administration.`, 
        `Customer reviews set the Partner's rating. A rating at or below ${rating} stars results in removal from the Roster, withdrawal of open bids and cancellation of the Partner Subscription. The Company may also suspend or remove the Partner for a safety violation, licence, insurance or WCB lapse, deficient work, non-payment of fees, dishonesty, collusion or conduct that harms the Company, an Owner, another worker or the platform. The Partner may be reinstated only if the Company approves in writing.`
      ] },
      { h: "Safety and daily sign-off", p: [
        `The Partner is the employer of its crew for occupational health and safety purposes and must comply with the Occupational Health and Safety Act (Alberta) and the OHS Code. The Partner prepares a site-specific safety plan and fall protection plan, and every worker signs the daily fall protection, site safety and weather sign-off before work starts. The Partner supplies PPE, fall protection, ladders, scaffolds, guardrails and first aid, and trains its crew on the hazards of the Work.`, 
        `No work is performed in high wind above 40 km/h, lightning, heavy rain, frost on the work surface or poor visibility that makes fall protection unsafe. No worker may work impaired by alcohol, drugs or fatigue, work without required fall protection, or work near a live electrical conductor without de-energizing, testing and locking it out. Hot work requires a permit and fire watch. The Partner must report every injury, near miss and dangerous incident to the Company promptly.`, 
        `The Partner must keep the work area clear, use the Company's signage and barricades, respect the Owner's home and privacy, and leave the Property clean at the end of each day. The Company may remove a worker from the Property for a safety or conduct violation, and the Partner remains responsible for that worker.`
      ] },
      { h: "Insurance and WCB", p: [
        `Before the first job and continuously while this Agreement is in force, the Partner must maintain: (a) commercial general liability insurance of not less than $5,000,000 per occurrence naming the Company and the Owner as additional insureds on a primary and non-contributory basis; (b) commercial automobile liability insurance of not less than $2,000,000 for every vehicle used on the Work; (c) WCB-Alberta coverage in good standing for every worker, with a clearance letter on request; and (d) all licences, permits and certifications required for the trade.`, 
        `The Partner gives the Company certificates before the first day and on each renewal, and gives thirty (30) days' written notice before cancelling or materially reducing coverage. A lapse in insurance, WCB coverage or a licence must be reported immediately and is grounds for immediate suspension of bidding and work. The Company may withhold payment for the period of a lapse without penalty.`
      ] },
      { h: "Payment, holdback and escrow flow-down", p: [
        `The Partner is paid under each Job Agreement by direct deposit from the Company's funds within fourteen (14) days after Completion and inspection, and in accordance with the payment timelines of the PPCLA. Payment is made after the Owner's completion payment has been released from Escrow under the customer contract and after both the Owner and the Company have accepted the Work. The Partner is not paid directly from Escrow, and the Partner must not ask the Owner for payment or a deposit.`, 
        `The Company retains a ten percent (10%) holdback under each Job Agreement and releases it thirty (30) days after the crew payment is released, once the Work is accepted and the punch list is closed, subject to the PPCLA and any longer statutory holdback. The Partner may submit a Proper Invoice as required by section 32.1 of the PPCLA and may use the prompt payment, lien and adjudication rights under the PPCLA. Materials and equipment are supplied by the Company and remain the Company's property until installed.`, 
        `The Partner must not perform extra work without a written Change Order issued by the Company. The Company may set off Bid Fees, the Partner Subscription, back-charges, corrections, unreconciled advances and other amounts the Partner owes under this Agreement or a Job Agreement, after written particulars. Nothing in this clause limits rights that cannot be excluded by law or under the PPCLA.`
      ] },
      { h: "Customer relations and conduct", p: [
        `The Partner must act professionally and honestly toward Owners, Company staff, inspectors and other contractors, must not harass, discriminate against or threaten any person, and must not discuss the Company's pricing, margins, fees or another contractor with an Owner. The Partner must refer every complaint, payment question, warranty claim or change request to the Company's office the same day.`, 
        `The Partner must not solicit a Company customer for competing work, ask an Owner for a tip or a review outside the Company's process, offer an incentive for a review, criticize another contractor, or take a photograph of the interior of an Owner's home for any purpose other than the job record. The Partner must not use the Owner's tools, utilities, washrooms or belongings without permission and must not leave the Property unclean or unsafe.`
      ] },
      { h: "Confidentiality, privacy and data", p: [
        `The Partner must keep confidential the Company's pricing, takeoffs, supplier rates, customer lists, bid information, software, platform rules and business records, and must not use or disclose them except to perform the Work. This obligation continues for three (3) years after this Agreement ends and indefinitely for personal information and trade secrets. The Partner must return or destroy Company records on request.`, 
        `The Partner collects, uses and discloses the Owner's personal information only as necessary to perform the Work and in compliance with PIPA. The Partner must not use Owner information for marketing, must not share it with any other customer or contractor, must limit access to its crew to what the Work requires, must report any privacy breach to the Company without delay, and must return or destroy the information when the Work is complete or on termination. Photographs, measurements and job records created for the Company belong to the Company and must be uploaded to the job file.`
      ] },
      { h: "Non-solicitation and non-interference", p: [
        `During this Agreement and for twenty-four (24) months after it ends, the Partner must not directly solicit an Owner of a job awarded through the Company or a lead introduced by the Company for competing work, or solicit the Company's employees, contractors, partners or customers to leave the Company or its platform, or encourage any person to breach an agreement with the Company.`, 
        `This restriction does not prevent the Partner from responding to a general advertisement not targeted at Company customers, or from working for a customer it already had before the Company introduced the job, if the Partner discloses that relationship in writing before bidding. The Partner acknowledges that the restriction is reasonable to protect the Company's goodwill, customer relationships and confidential information.`
      ] },
      { h: "Indemnity and liability", p: [
        `The Partner indemnifies and holds harmless the Company, the Owner, the Company's insurers and their respective directors, officers, employees and agents from and against all claims, losses, damages, fines, penalties, liens, legal and defence costs arising out of or in connection with: (a) the Partner's performance of the Work; (b) any act, omission, negligence, wilful misconduct or breach of this Agreement or a Job Agreement by the Partner or its workers; (c) injury or death to a worker or other person caused by the Partner; (d) property damage caused by the Partner; (e) failure to maintain insurance, WCB coverage, licences or safety compliance; and (f) any lien or claim registered by the Partner or its suppliers or sub-tier subcontractors, except to the extent caused by the Company's own negligence or breach.`, 
        `The Partner's liability for bodily injury, death, property damage, fraud, wilful misconduct, gross negligence or a breach of the insurance, licensing or safety clauses is not limited. Subject to that exception, the Partner's aggregate liability to the Company under this Agreement is limited to the greater of the fees paid under this Agreement in the twelve (12) months before the claim and the price of the affected Job Agreement. Neither Party is liable for indirect or consequential loss, except where the law does not allow that limit.`, 
        `The Company indemnifies the Partner against direct loss caused by the Company's negligence or breach of this Agreement, except to the extent caused by the Partner. The Partner has no authority to admit liability on behalf of the Company or to settle a claim without the Company's written consent.`
      ] },
      { h: "Term and termination", p: [
        `Either Party may end this Agreement at any time with thirty (30) days' written notice, without cause. The Partner must complete every accepted Job Agreement in force on the end date unless the Company agrees otherwise, and remains responsible for warranty work on completed jobs. The Company may suspend or terminate this Agreement immediately for a safety violation, loss of licence, insurance or WCB coverage, dishonesty, collusion, solicitation of an Owner, non-payment of fees, a rating at or below ${rating} stars, or a breach that is not cured within five (5) Business Days after written notice.`, 
        `On termination, the Partner's access to the portal and auction feed ends, open bids may be withdrawn, the Partner Subscription is cancelled, and the Partner must return all Company materials, keys, access cards, records and equipment and delete all Company customer data from personal devices. Final payment for accepted Work is made under the Job Agreement, less set-offs allowed by this Agreement. The Partner is not entitled to notice pay, severance, lost profit on unperformed Work or damages for removal from the Roster, except as required by law. Clauses that survive by their nature continue in force.`
      ] },
      { h: "Dispute resolution, adjudication and governing law", p: [
        `The Parties first try to resolve a dispute by good-faith discussion between the Partner's principal and the Company's office manager within ten (10) Business Days after written notice. If that fails, either Party may propose mediation in Alberta, with the mediator's fee shared equally. If mediation does not resolve the dispute, the Parties agree that the dispute will be finally resolved by binding arbitration under the Arbitration Act (Alberta) before a single arbitrator in Calgary, Alberta, unless the Parties agree in writing to another arbitrator or venue. The arbitrator's award is final and binding and may be entered as a judgment in any court of competent jurisdiction.`, 
        `Nothing in this clause prevents a Party from using the prompt payment, lien or adjudication process under the PPCLA, from enforcing a lien, or from seeking urgent injunctive relief to protect safety, property, confidentiality or platform integrity. This Agreement is governed by the laws of Alberta and the laws of Canada that apply in Alberta.`
      ] },
      { h: "Notices, electronic signatures and general provisions", p: [
        `A notice under this Agreement must be in writing and sent by email or hand delivery to the address in this Agreement or on file in the portal. Notices to the Company go to ${company.email}, attention: Office Manager; notices to the Partner go to the email and business address on file in the portal. A notice sent by email before 5:00 p.m. Mountain Time on a Business Day is treated as received that day, and otherwise on the next Business Day.`, 
        `The Parties agree to sign this Agreement electronically under the Electronic Transactions Act (Alberta). A typed name in the signature block or an electronic signature in the Company's portal has the same effect as a handwritten signature. This Agreement may be signed in counterparts and delivered electronically, and each Party may rely on the Company's stored copy as evidence of the signed Agreement.`, 
        `This Agreement, the hiring letter, the Job Agreements and the platform rules referred to in it form the entire agreement between the Parties about the Partner's participation in the network and replace any earlier discussion or representation. No amendment is binding unless in writing and signed by both Parties, except a change to fees or platform rules made on the notice required by this Agreement. If a provision is unenforceable, the rest remains in force and the unenforceable provision is replaced with a valid provision closest to its purpose. A waiver must be in writing. Clauses about warranty, insurance, indemnity, liability, confidentiality, privacy, non-solicitation, payment, fees, holdback, lien rights, dispute resolution and records survive termination. The Parties confirm that they have read and understood this Agreement and have had the opportunity to seek independent legal advice.`
      ] }
    ];
  };
  var foremanAgreementText = (app, ref, signature, signedAt, onBehalf2 = null) => {
    const company = contractCompany();
    const signed = Boolean(signedAt);
    const mainFee = 2500;
    const rating = (typeof ROSTER_MIN_RATING === "number" ? ROSTER_MIN_RATING : 3.9).toFixed(1);
    const crew = Number(app.crew) || Number(ref?.crew) || 4;
    const subPlan = typeof partnerSeatPlanFor === "function" ? partnerSeatPlanFor({ crew }) : { seats: crew <= 4 ? 1 : crew <= 8 ? 2 : 3, fee: crew <= 4 ? 400 : crew <= 8 ? 800 : 2500, tier: crew <= 4 ? "1 seat" : crew <= 8 ? "2 seats" : "3+ seats", range: crew <= 4 ? "up to 4 workers" : crew <= 8 ? "up to 8 workers" : "12+ workers" };
    const subFee = subPlan.fee;
    const city = String(app.city || "Calgary").trim() || "Calgary";
    const trade = String(app.trade || "roofing");
    const tradeLabel = trade === "solar" ? "Solar PV" : trade === "roofing" ? "Roofing" : (typeof tradeOf === "function" ? tradeOf(trade).label : trade);
    const clauses = [...foremanTerms(app, ref), ...onBehalfClause(onBehalf2, "Partner")];
    return documentText({
      heading: "PARTNER SUBCONTRACTOR AND SUBSCRIPTION AGREEMENT",
      contractNo: `AGR-${app.id}`,
      portal: company.name,
      meta: [
        ["Company", company.name],
        ["Business address", company.address],
        ["Telephone", company.phone],
        ["Email", company.email],
        ["GST registration no.", company.gst || "Not provided"],
        ["Partner", app.company || app.contact || ""] ,
        ["Contact", app.contact || ""] ,
        ["Territory", `${city}, Alberta and surrounding area`],
        ["Crew size", `${crew} worker${crew === 1 ? "" : "s"}`],
        ["Primary trade", tradeLabel],
        ["Trade coverage", "All trades posted on the auction feed where certified, qualified and insured"],
        ["Partner crew seat plan", `${subPlan.tier} (${subPlan.range}) \u00B7 ${money(subFee)} per month plus 5% GST (${money(round2(subFee + gstOn(subFee)))} per month)`],
        ["Free trial", "First 2 weeks from hire date"],
        ["Optional main partner appointment", `${money(mainFee)} per month plus GST, subject to separate written approval`],
        ["Rating standard", `Removal from roster at ${rating} stars or below`],
        ["Term", "Month to month; 30 days' written notice"]
      ],
      clauses,
      signBlocks: [
        { title: "SIGNED FOR TIGER STRIPED", rows: [
          ["Name", company.signer],
          ["Title", "Hiring desk / authorized representative"],
          ["Date", signed ? fmtDateTime(signedAt) : "________________"],
          ["Signature", signed ? `/s/ ${company.signer}` : "________________"]
        ] },
        { title: "SIGNED BY THE PARTNER", rows: [
          ["Company", app.company || app.contact || ""] ,
          ["Name", signed ? signature : app.contact || ""],
          ["Capacity", "Principal / authorized representative"],
          ["Date", signed ? fmtDateTime(signedAt) : "________________"],
          ["Signature", signed ? `/s/ ${signature}` : "________________"]
        ] },
        ...onBehalfBlock(onBehalf2, `Partner - ${app.company || app.contact || ""}`)
      ],
      note: `Partner subcontractor and subscription agreement AGR-${app.id}. Partner crew seat plan ${subPlan.tier} (${subPlan.range}) at ${money(subFee)} per month plus GST; first two weeks free; sealed-bid auction access; separate Job Agreement required for every work order; thirty (30) year workmanship warranty; ${rating}-star rating standard. Signed ${signed ? `by ${signature} on ${fmtDateTime(signedAt)}` : "pending signature"}. Template version ${CONTRACT_TEMPLATE_VERSION}; prepared for review by legal counsel and not legal advice.`
    });
  };
