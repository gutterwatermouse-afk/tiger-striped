  // files/js/permits.js
  var EXEMPTIONS = {
    roofing: "Patch repairs under 25% of the roof area, a single missing shingle, a leak repair around one flashing, or maintenance that does not change the covering, sheathing, structure or ventilation. Photograph the repair, note the date and keep the record with the job. If the scope grows past a patch, the building permit is required before the next day of work.",
    siding: "Repairing a few damaged panels, replacing trim, or painting within the same cladding system, with no change to the weather barrier, sheathing or wall assembly. Keep the product and colour record with the job.",
    stone: "Repointing mortar, cleaning, or replacing individual stones in an existing veneer without changing the ties, flashing, lath or support. Any new veneer area or changed support needs the building permit.",
    solar: "A plug-in balcony kit or a stand-alone off-grid system that is not connected to the building wiring or the utility. Anything mounted on a roof, tied to the panel, or export-connected needs the electrical permit, the building permit and the utility application.",
    hvac: "A filter change, a thermostat swap, a belt or a blower cleaning. Replacing a furnace, coil, condenser, duct system, venting or gas line needs the gas and HVAC permits.",
    electrical: "Replacing a lamp, a switch cover, a receptacle faceplate or a plug-in appliance. Any new circuit, panel work, service change or wiring inside a wall needs the electrical permit.",
    plumbing: "A faucet washer, an aerator, a toilet flapper or a shower head. Moving or replacing pipe, a fixture, a water heater or a drain needs the plumbing permit.",
    steam: "Bleeding radiators, replacing a thermostat or a zone valve actuator on an existing certified boiler. A boiler replacement, a pressure boundary change or a new gas train needs the pressure equipment and gas permits.",
    carpentry: "Non-structural trim, cabinetry, a deck board replacement or a fence repair under the local height limit. New framing, beams, openings or structural repairs need the building permit.",
    drywall: "Patching, repainting or re-boarding a wall without moving wiring, plumbing or structure. A basement development, a new room, a garage suite or any change to means of escape needs the building permit.",
    welding: "Tack repairs on non-structural equipment in a designated welding area with a fire watch. Structural steel, load-bearing connections, guards, rails or work in a fire-restricted area needs the building permit and the hot work permit.",
    windows: "A straight replacement of a window or door into the same opening, same size, with no change to the header, egress or the envelope assembly, is normally exempt \u2014 confirm with the local authority and keep the unit labels with the job. Widening an opening, cutting a new one, adding a bay or changing an egress window needs the building permit.",
    eavestrough: "A like-for-like replacement of trough, downspouts and hangers in the same location, with the discharge landing in the same place, is normally exempt. Changing the drainage, adding a soakaway or regrading the lot needs the lot grading approval, and work in a floodway or on a party-wall boundary needs the building permit.",
    painting: "Repainting interior or exterior surfaces with no change to the assembly is exempt. Removing or disturbing lead paint in a pre-1990 house (especially pre-1960), or painting a designated heritage resource, has its own rules \u2014 check the local heritage bylaw and use lead-safe practice.",
    insulation: "Topping up insulation over an intact air barrier and vapour barrier is exempt. A new assembly, a basement or attic conversion, a change to egress or fire separation, or spray foam over a change of use needs the building permit and the inspection that goes with it.",
    concrete: "A straight replacement of a slab in the same footprint and grade is normally exempt. A new slab, a grade change, a retaining wall over 1 m, a slab over a basement or any change to lot drainage needs the building permit and Alberta One-Call locates before digging."
  };
  var P2 = (trade, p) => ({ trade, ...p });
  var PERMITS = [
    /* Roofing */
    P2("roofing", {
      id: "roof-covering",
      label: "Building permit \u2014 roof covering replacement",
      authority: "Municipal building services",
      code: "National Building Code – 2023 Alberta Edition \xB7 9.26.1 and 9.26.5",
      fee: 185,
      lead: "5\u201310 business days",
      validity: "12 months",
      when: "Required when more than 25% of the roof covering is replaced, when sheathing, framing or ventilation changes, or when a new roof line is created. A patch under that threshold is exempt \u2014 record the repair instead.",
      scope: "Remove the existing covering down to the deck, inspect and repair the sheathing, install ice dam protection at the eaves and valleys, underlayment, new flashing at walls, chimneys and skylights, ridge and hip cap, and the new covering to the manufacturer's specification. Ventilation must meet the code balance for the roof area.",
      inspections: [
        ["Deck and flashings", "Sheathing condition, nailing pattern, ice and water membrane at eaves and valleys, step and counter-flashing at walls, drip edge and roof-to-wall transitions."],
        ["Final", "Covering installation, ridge and hip cap, vents, penetration seals, chimney and skylight flashing, and that the ventilation path is open and unobstructed."]
      ],
      attaches: ["Site plan or aerial showing the roof area", "Manufacturer specification for the chosen shingle", "Takeoff with the measured squares and waste", "WCB clearance letter and liability certificate"]
    }),
    P2("roofing", {
      id: "roof-structure",
      label: "Building permit \u2014 roof structure alteration",
      authority: "Municipal building services",
      code: "National Building Code – 2023 Alberta Edition \xB7 Part 9, structural",
      fee: 320,
      lead: "10\u201320 business days",
      validity: "12 months",
      when: "Required when rafters, trusses, beams, purlins or the roof pitch change, when a dormer or new opening is cut, or when solar or mechanical equipment adds load to the roof structure.",
      scope: "Alter the roof structure to the sealed drawings: rafters or trusses, beams, hangers, blocking, sheathing and connections, with the pitch and ventilation corrected and the load path carried to the walls and foundation. Engineered drawings are required for any member that is not prescriptively sized.",
      inspections: [
        ["Structural rough-in", "Member sizes and species, span and spacing, connections, hangers, blocking, beam bearing and the engineer's sealed drawings on site."],
        ["Final", "Completed structure, sheathing, fire blocking, ventilation and the approved drawings retained in the permit file."]
      ],
      attaches: ["Sealed structural drawings", "Engineer's letter of schedule", "Site plan", "WCB clearance letter"]
    }),
    /* Siding */
    P2("siding", {
      id: "siding-cladding",
      label: "Building permit \u2014 exterior cladding replacement",
      authority: "Municipal building services",
      code: "National Building Code – 2023 Alberta Edition \xB7 9.27",
      fee: 165,
      lead: "5\u201310 business days",
      validity: "12 months",
      when: "Required when more than 10% of the wall cladding is replaced, when the weather barrier or sheathing is opened, or when windows, doors or the wall assembly change. Small repairs to the same system are exempt.",
      scope: "Remove the existing cladding, inspect and repair the sheathing, install or repair the weather barrier with the correct laps, flash windows, doors, corners and penetrations, then install the new siding, soffit, fascia and trim with the required clearances above grade and at the roof line.",
      inspections: [
        ["Weather barrier", "Sheathing condition, weather barrier laps and fastening, window and door flashing, corner and penetration detailing, and the rain screen gap where specified."],
        ["Final", "Cladding installation, clearances to grade and roof, trim and corner details, soffit and fascia, and that all penetrations are sealed."]
      ],
      attaches: ["Elevation drawing or measured wall area", "Product specification and colour", "Window and door schedule if changed", "WCB clearance letter"]
    }),
    P2("siding", {
      id: "siding-development",
      label: "Development permit \u2014 exterior alteration",
      authority: "Municipal planning department",
      code: "Municipal land use bylaw",
      fee: 250,
      lead: "15\u201330 business days",
      validity: "24 months",
      when: "Required when the exterior appearance changes in a land-use district that regulates character, when the building height or footprint changes, or when the property is in a heritage or design overlay.",
      scope: "Confirm the proposed cladding, colour, height and massing against the land use bylaw and any design guidelines, and obtain the development approval before the building permit is issued.",
      inspections: [
        ["Plan review", "Setback, height, massing, cladding materials and colour against the approved drawings and the bylaw."],
        ["Final", "Built form matches the approved development permit; any variance is documented."]
      ],
      attaches: ["Site plan and elevation drawings", "Materials and colour schedule", "Bylaw variance letter if any", "Owner authorization"]
    }),
    /* Stone */
    P2("stone", {
      id: "stone-veneer",
      label: "Building permit \u2014 masonry veneer",
      authority: "Municipal building services",
      code: "National Building Code – 2023 Alberta Edition \xB7 9.20 and 9.27",
      fee: 240,
      lead: "10\u201315 business days",
      validity: "12 months",
      when: "Required for any new or replaced masonry veneer, changes to the support, ties or flashing, or veneer over 5.5 m in height. Repointing and single-stone replacement are exempt.",
      scope: "Install the veneer with a drained and ventilated cavity: sheathing, weather barrier, lath and scratch coat or the manufactured panel system, corrosion-resistant ties at the engineered spacing, flashing and weep screed at the base and over openings, and movement joints where required. Support the veneer on the foundation or an engineered shelf angle.",
      inspections: [
        ["Lath, ties and flashing", "Weather barrier, lath attachment, tie type and spacing, weep screed, flashing over openings and at the roof line, and the cavity clearance."],
        ["Final", "Veneer bond and joint finish, flashing and weep detail, movement joints, and that the veneer is clear of grade and roofing."]
      ],
      attaches: ["Elevation showing the veneer extent", "Stone and tie specifications", "Engineer's detail for any shelf angle", "WCB clearance letter"]
    }),
    /* Solar */
    P2("solar", {
      id: "solar-electrical",
      label: "Electrical permit \u2014 grid-tied solar PV",
      authority: "Electrical safety authority",
      code: "Canadian Electrical Code 2024 \xB7 Section 64",
      fee: 295,
      lead: "5\u201310 business days",
      validity: "12 months",
      when: "Required for every solar array connected to the building wiring, whether or not it exports to the grid. A plug-in appliance is the only exception.",
      scope: "Install the array, rapid shutdown, DC and AC disconnects, inverter, optimizers or string wiring, conduit, grounding and bonding, monitoring, and the utility-required labelling. The interconnection must be reviewed against the service capacity and the utility's micro-generation rules.",
      inspections: [
        ["Rough-in", "DC string voltages and conductor sizing, conduit support, rapid shutdown, inverter placement and clearances, grounding and bonding, and the AC disconnect location."],
        ["Final and commissioning", "Labels, voltage and polarity, insulation resistance, inverter commissioning report, rapid shutdown test and the utility witness if required."]
      ],
      attaches: ["Single-line electrical drawing", "Module and inverter datasheets", "Structural attachment detail", "Utility micro-generation approval"]
    }),
    P2("solar", {
      id: "solar-building",
      label: "Building permit \u2014 rooftop solar array",
      authority: "Municipal building services",
      code: "National Building Code – 2023 Alberta Edition \xB7 structural and 9.26",
      fee: 210,
      lead: "10\u201315 business days",
      validity: "12 months",
      when: "Required when a solar array is mounted on a roof or structure, because the array adds dead load and wind and snow load to the roof and its connections.",
      scope: "Verify the roof structure for the added dead, wind and snow load, seal every penetration with flashed and sealed mounting, keep the required setback from ridge, eaves and edges, and leave the roof covering serviceable around the array.",
      inspections: [
        ["Attachment", "Roof structure, rail and mount spacing, flashed penetrations, setback from edges and ridges, and the engineer's load letter."],
        ["Final", "Array layout, sealing, clearance for service and snow shedding, and the roof warranty documentation."]
      ],
      attaches: ["Engineer's load letter", "Roof framing or truss layout", "Racking specification", "Site plan"]
    }),
    P2("solar", {
      id: "solar-microgen",
      label: "Micro-generation interconnection application",
      authority: "Distribution utility",
      code: "Alberta Micro-generation Regulation",
      fee: 0,
      lead: "20 business days or more",
      validity: "24 months",
      when: "Required for any system that connects to the distribution grid, including net-metered systems that never export.",
      scope: "Submit the interconnection application with the array size, inverter, single-line diagram and protection settings, obtain the utility approval to connect, and complete the witness test before the meter is exchanged.",
      inspections: [
        ["Utility review", "Array and inverter ratings, protection settings, anti-islanding, service capacity and the metering plan."],
        ["Witness test", "Utility verifies the disconnect, labelling, protection and commissioning before the bi-directional meter is installed."]
      ],
      attaches: ["Interconnection application form", "Single-line diagram", "Inverter certificate", "Electrical permit number"]
    }),
    /* HVAC */
    P2("hvac", {
      id: "hvac-gas",
      label: "Gas permit \u2014 furnace and appliance replacement",
      authority: "Municipal gas authority",
      code: "Natural Gas and Propane Installation Code \xB7 CSA B149.1",
      fee: 175,
      lead: "3\u20137 business days",
      validity: "12 months",
      when: "Required whenever a gas-fired furnace, boiler, water heater, fireplace or range is installed or replaced, or when the gas line, venting or combustion air changes.",
      scope: "Install the appliance to the manufacturer's instructions and B149.1: gas piping and shut-off, union and sediment trap, venting and termination, combustion air, clearance to combustibles, condensate, and the electrical connection. Commission with a combustion analysis and label the shut-off.",
      inspections: [
        ["Rough-in gas", "Pipe size and support, shut-off, union, sediment trap, venting and termination, combustion air and clearance to combustibles."],
        ["Final", "Gas leak test, combustion analysis, manifold pressure, venting, condensate, thermostat operation and the appliance label."]
      ],
      attaches: ["Appliance specification", "Venting layout", "Gas piping diagram", "Gas fitter certification"]
    }),
    P2("hvac", {
      id: "hvac-mech",
      label: "HVAC permit \u2014 forced-air system alteration",
      authority: "Municipal building services",
      code: "National Building Code – 2023 Alberta Edition \xB7 9.32 and 6.2",
      fee: 165,
      lead: "5\u201310 business days",
      validity: "12 months",
      when: "Required when ductwork, the air handler, HRV, cooling coil or the distribution design changes, or when the system serves a new or renovated space.",
      scope: "Size the system to the heat loss and gain, install the furnace or air handler, coil, plenum, trunk and branch ducts, registers, returns, HRV and condensate, seal the ducts and commission the airflow to the room-by-room design.",
      inspections: [
        ["Rough-in", "Equipment clearances, plenum and duct sizing, support, fire dampers and fire stopping, return air path and condensate."],
        ["Final", "Airflow and static pressure, room-by-room balance, thermostat and HRV operation, and the commissioning record."]
      ],
      attaches: ["Heat loss and gain calculation", "Duct layout", "Equipment specification", "HRV specification"]
    }),
    /* Electrical */
    P2("electrical", {
      id: "elec-service",
      label: "Electrical permit \u2014 service and panel",
      authority: "Electrical safety authority",
      code: "Canadian Electrical Code 2024 \xB7 Sections 6, 8 and 26",
      fee: 285,
      lead: "3\u20137 business days",
      validity: "12 months",
      when: "Required for any service change, meter base, mast, panel replacement, panel upgrade, sub-panel or bonding and grounding change.",
      scope: "Install the service, meter base, mast, grounding electrode and bonding, main panel and breakers, surge protection where specified, and the load calculation for the connected load. The utility disconnect and reconnect are coordinated with the inspection.",
      inspections: [
        ["Service rough-in", "Meter base and mast, service conductors, grounding electrode and bonding, panel location and working clearance, and the load calculation."],
        ["Final", "Panel labelling, breaker sizing, AFCI and GFCI protection, bonding, torque and the utility reconnect approval."]
      ],
      attaches: ["Load calculation", "Single-line diagram", "Panel schedule", "Utility service request"]
    }),
    P2("electrical", {
      id: "elec-rewire",
      label: "Electrical permit \u2014 branch circuit wiring",
      authority: "Electrical safety authority",
      code: "Canadian Electrical Code 2024 \xB7 Sections 2 and 26",
      fee: 220,
      lead: "3\u20137 business days",
      validity: "12 months",
      when: "Required for new or relocated circuits, receptacles, lighting, switches, dedicated appliances, smoke and CO alarms, or any wiring inside a wall.",
      scope: "Install branch circuits in the approved wiring method with boxes, supports and protection, AFCI and GFCI protection where the code requires, dedicated circuits for appliances, and smoke and CO alarms interconnected through the dwelling.",
      inspections: [
        ["Rough-in", "Cable and conduit routing, box fill and support, protection at framing, bonding, circuit grouping, and smoke and CO wiring."],
        ["Final", "Devices, polarity, GFCI and AFCI tests, panel labelling, and the inspection certificate."]
      ],
      attaches: ["Floor plan with device locations", "Panel schedule", "Fixture schedule", "Smoke and CO alarm plan"]
    }),
    /* Plumbing */
    P2("plumbing", {
      id: "plumb-dwv",
      label: "Plumbing permit \u2014 drain, waste and vent",
      authority: "Municipal plumbing authority",
      code: "National Plumbing Code of Canada 2020 \xB7 Part 2",
      fee: 195,
      lead: "3\u20137 business days",
      validity: "12 months",
      when: "Required for any new, relocated or replaced drain, waste or vent pipe, fixture drain, stack, trap or building drain connection.",
      scope: "Install the drain, waste and vent system with correct pipe size and slope, traps and venting, cleanouts at the required locations, fixture connections, and the transition to the building drain. Protect every trap with a vent and maintain the water seal.",
      inspections: [
        ["Rough-in", "Pipe size and slope, venting, trap arms, cleanouts, support, and the pressure or water test on the DWV system."],
        ["Final", "Fixture connections, trap seals, cleanout access, and that every fixture drains and vents correctly."]
      ],
      attaches: ["Drainage plan", "Fixture schedule", "Pipe specification", "Plumber certification"]
    }),
    P2("plumbing", {
      id: "plumb-water",
      label: "Plumbing permit \u2014 water distribution and repipe",
      authority: "Municipal plumbing authority",
      code: "National Plumbing Code of Canada 2020 \xB7 Part 2",
      fee: 180,
      lead: "3\u20137 business days",
      validity: "12 months",
      when: "Required for a full or partial repipe, a new water service, a pressure-reducing valve, a backflow device, or a water heater replacement in some municipalities.",
      scope: "Install the potable water distribution with correct pipe sizing, isolation valves, pressure control, thermal expansion control, backflow protection, and the water heater with its TPR valve, discharge pipe and drain pan. Pressure-test the system before closing walls.",
      inspections: [
        ["Rough-in", "Pipe sizing and support, valve locations, pressure-reducing and backflow devices, water heater TPR and discharge, and the pressure test."],
        ["Final", "Flow and pressure at fixtures, hot water temperature, backflow test, and no leaks at any joint."]
      ],
      attaches: ["Water distribution plan", "Fixture and water heater specification", "Backflow test report if required", "Plumber certification"]
    }),
    /* Steamfitting */
    P2("steam", {
      id: "steam-boiler",
      label: "Pressure equipment permit \u2014 hydronic boiler",
      authority: "Alberta pressure equipment authority",
      code: "Alberta Pressure Equipment Safety Regulation \xB7 ASME IV",
      fee: 420,
      lead: "10\u201320 business days",
      validity: "12 months",
      when: "Required for a new or replaced hydronic boiler, a change to the pressure boundary, a new expansion or safety valve, or a change of fuel or firing rate.",
      scope: "Install the boiler with its pressure relief, expansion tank, air separation, circulators, isolation and drain valves, low-water cut-off, high-limit control, venting and combustion air. Register the installation and prepare the pressure test and the manufacturer's data report for the inspector.",
      inspections: [
        ["Installation", "Boiler rating plate and data report, pressure relief piping and discharge, expansion and air control, low-water cut-off, high limit and the pressure test."],
        ["Final", "Combustion analysis, operating and safety controls, venting, labelling, and the registration and inspection certificate."]
      ],
      attaches: ["Boiler data report", "Piping and instrument drawing", "Relief valve sizing", "Gas fitter and steamfitter certification"]
    }),
    P2("steam", {
      id: "steam-gas",
      label: "Gas permit \u2014 boiler gas train",
      authority: "Municipal gas authority",
      code: "Natural Gas and Propane Installation Code \xB7 CSA B149.1",
      fee: 210,
      lead: "3\u20137 business days",
      validity: "12 months",
      when: "Required whenever the gas supply, burner, gas train, venting or combustion air for a boiler is installed or altered.",
      scope: "Install the gas train with the correct pipe size, shut-off, regulator, sediment trap, union, manifold and burner controls, the venting and combustion air, and commission with a combustion analysis across high and low fire.",
      inspections: [
        ["Rough-in gas", "Pipe size and support, shut-off and regulator, sediment trap, venting and combustion air, and clearance to combustibles."],
        ["Final", "Leak test, manifold pressure, combustion analysis at high and low fire, safety shut-off and the appliance label."]
      ],
      attaches: ["Gas piping diagram", "Boiler and burner specification", "Venting layout", "Gas fitter certification"]
    }),
    /* Carpentry */
    P2("carpentry", {
      id: "carp-frame",
      label: "Building permit \u2014 structural framing",
      authority: "Municipal building services",
      code: "National Building Code – 2023 Alberta Edition \xB7 Part 9, structural",
      fee: 340,
      lead: "10\u201320 business days",
      validity: "12 months",
      when: "Required for new framing, beams, headers, floor or roof openings, foundations, additions, garages and any change to the structural load path.",
      scope: "Build the structural framing to the sealed drawings: footings and foundation, beams and posts, floor and wall framing, headers and lintels, roof framing, sheathing, fire blocking and the connections that carry load to the foundation.",
      inspections: [
        ["Foundation and framing", "Footing size and depth, foundation walls, anchor bolts, beam and post sizes, header spans, stud spacing, sheathing and fire blocking."],
        ["Final", "Completed structure, connections, fire and draft stopping, and the sealed drawings retained on file."]
      ],
      attaches: ["Sealed structural drawings", "Site plan and grade", "Truss or joist layout", "WCB clearance letter"]
    }),
    /* Drywall */
    P2("drywall", {
      id: "dry-finish",
      label: "Building permit \u2014 interior finishing and basement development",
      authority: "Municipal building services",
      code: "National Building Code – 2023 Alberta Edition \xB7 9.10, 9.29 and 9.33",
      fee: 260,
      lead: "5\u201315 business days",
      validity: "12 months",
      when: "Required for a basement development, a new room, a secondary suite, a garage suite, or any change to sleeping rooms, egress windows, fire separation or ventilation.",
      scope: "Frame and insulate the new partitions, install vapour barrier and fire separation, board, tape, coat and sand to the specified finish level, and maintain egress, smoke and CO alarms, ventilation and the furnace room clearances throughout.",
      inspections: [
        ["Framing, insulation and rough-in", "Partition layout, insulation and vapour barrier, fire separation, egress window size and sill height, electrical and plumbing rough-in, and ventilation."],
        ["Final", "Board and finish, fire-rated assemblies, egress operation, smoke and CO alarms, and the completed permit file."]
      ],
      attaches: ["Floor plan with room labels", "Egress window schedule", "Fire separation detail", "Ventilation calculation"]
    }),
    /* Welding */
    P2("welding", {
      id: "weld-structural",
      label: "Building permit \u2014 structural steel welding",
      authority: "Municipal building services",
      code: "National Building Code – 2023 Alberta Edition \xB7 Part 4 and CSA W59",
      fee: 390,
      lead: "10\u201320 business days",
      validity: "12 months",
      when: "Required for structural steel, load-bearing connections, guards, rails, canopies, mezzanines or any welded member that carries load or protects a fall.",
      scope: "Fabricate and weld the steel to the sealed drawings and CSA W59: member sizes, weld procedures and qualification, fit-up, preheat, distortion control, bolted connections, galvanizing or coating, and the inspection of every load-bearing weld.",
      inspections: [
        ["Fabrication", "Member sizes, weld procedures and welder qualification, fit-up and preheat, and the visual and dimensional check."],
        ["Final", "Weld inspection (visual and non-destructive where specified), coating, connections and the engineer's completion letter."]
      ],
      attaches: ["Sealed structural drawings", "Weld procedure specifications", "Welder qualification certificates", "Engineer's inspection plan"]
    }),
    P2("welding", {
      id: "weld-hotwork",
      label: "Hot work permit \u2014 cutting, welding and grinding",
      authority: "Municipal fire department or site safety officer",
      code: "National Fire Code – 2023 Alberta Edition \xB7 hot work",
      fee: 0,
      lead: "Same day to 2 business days",
      validity: "One shift or the stated work period",
      when: "Required whenever welding, cutting, grinding or any spark-producing work happens outside a designated welding area, including on a roof, in a garage or near combustible construction.",
      scope: "Complete the hot work permit before the first spark: clear combustibles within 11 m or protect them, cover openings, provide fire extinguishers and a fire watch, check the area after the work, and record the permit number and the fire watch name.",
      inspections: [
        ["Pre-work", "Combustible clearance, fire blanket or shielding, extinguishers, ventilation, fire watch and the permit posted at the work area."],
        ["Post-work", "Fire watch maintained for at least 60 minutes after the last spark, area checked for smouldering material, and the permit signed off."]
      ],
      attaches: ["Hot work permit form", "Fire watch name", "Extinguisher inspection tag", "Site safety plan"]
    }),
    /* Windows & doors */
    P2("windows", {
      id: "window-replacement",
      label: "Building permit \u2014 window and door replacement",
      authority: "Municipal building services",
      code: "National Building Code – 2023 Alberta Edition \xB7 9.6, 9.7 and 9.9",
      fee: 145,
      lead: "3\u201310 business days",
      validity: "12 months",
      when: "Required when an opening is widened or cut new, when a bay or bow is added, when the egress opening changes, or when a header or the wall assembly is altered. A straight replacement into the same opening is normally exempt \u2014 confirm with the local authority and keep the unit labels with the job.",
      scope: "Install the rated unit to the manufacturer's instructions: inspect and repair the rough opening, fit a sill pan and flash the head, jambs and sill to the weather barrier with the correct laps, foam and seal the air barrier, add or size the header where the opening changes, keep the egress opening and safety glazing compliant, cap the exterior, case the interior, and remove the old unit.",
      inspections: [
        ["Rough opening and flashing", "Opening size, header and support, sheathing repair, sill pan, flashing laps over the weather barrier, air barrier continuity, and the egress clear opening where a sleeping room is affected."],
        ["Final", "Unit installation and operation, safety glazing, egress, exterior capping and sealant, interior casing, and the product labels retained on file."]
      ],
      attaches: ["Opening schedule with sizes", "NAFS and energy labels for every unit", "Egress calculation for sleeping rooms", "WCB clearance letter"]
    }),
    P2("windows", {
      id: "window-egress",
      label: "Building permit \u2014 egress window or window well",
      authority: "Municipal building services",
      code: "National Building Code – 2023 Alberta Edition \xB7 9.9.10 and 9.14",
      fee: 210,
      lead: "5\u201315 business days",
      validity: "12 months",
      when: "Required whenever a sleeping room is created or changed, or an egress window or window well is cut into a foundation wall. That includes a basement bedroom, a secondary suite and a garage suite.",
      scope: "Cut the opening to the sealed drawings, carry the load with an engineered lintel or beam, install the rated egress unit with the clear opening maintained, build the window well to the required size with drainage and a ladder or steps where the well is deeper than the code allows, and restore the exterior grade and waterproofing.",
      inspections: [
        ["Structural and foundation", "Opening size, lintel or beam, foundation reinforcing, waterproofing and the window well drainage and dimensions."],
        ["Final", "Egress clear opening and sill height, window operation, safety glazing, window well access, and the sealed drawings retained on file."]
      ],
      attaches: ["Sealed structural drawings", "Egress window schedule", "Window well detail", "Site plan with grade"]
    }),
    P2("eavestrough", {
      id: "eav-drainage",
      label: "Lot grading approval \u2014 changed drainage",
      authority: "Municipal planning and development",
      code: "National Building Code – 2023 Alberta Edition \xB7 9.14 and the municipal lot grading bylaw",
      fee: 95,
      lead: "5\u201315 business days",
      validity: "12 months",
      when: "Required when the roof drainage is redirected, when a soakaway or dry well is added, when the lot is regraded, or when the discharge crosses a property line. A like-for-like replacement that sends water where the old run did is normally exempt.",
      scope: "Show the roof drainage plan, the downspout discharge points, the swale and the grading away from both the house and the property line, and confirm the discharge does not create a nuisance on the neighbouring lot. Keep the approved plan and the as-built grade with the job record.",
      inspections: [
        ["Plan review", "Downspout locations, discharge points, swale capacity, setbacks and the effect on the neighbouring lot."],
        ["Final", "As-built grades away from the foundation, downspout extensions, soakaway location and that the water leaves the property as approved."]
      ],
      attaches: ["Roof drainage plan", "Site grading plan", "Downspout discharge detail", "Photos of the existing drainage"]
    }),
    P2("insulation", {
      id: "ins-assembly",
      label: "Building permit \u2014 new insulation assembly",
      authority: "Municipal building services",
      code: "National Building Code – 2023 Alberta Edition \xB7 9.25 and 9.36",
      fee: 165,
      lead: "5\u201315 business days",
      validity: "12 months",
      when: "Required for a basement development, an attic or garage conversion, a change to fire separation or egress, or spray foam where the assembly changes. A top-up over an intact barrier is normally exempt.",
      scope: "Show the assembly: insulation type and R-value, air barrier and vapour barrier continuity, ventilation and clearance at heat sources, fire separation, and egress and smoke and CO alarms where rooms change. The inspection checks the barrier before the board goes on.",
      inspections: [
        ["Insulation and vapour barrier", "R-value installed, air barrier continuity, vapour barrier and sealing at penetrations, baffles and ventilation, clearances at flues and lights."],
        ["Final", "Completed assembly, hatch cover, fire separation, and alarms and ventilation where the scope included them."]
      ],
      attaches: ["Assembly drawing", "Insulation product and R-value record", "Air barrier detail", "Ventilation calculation where required"]
    }),
    P2("concrete", {
      id: "conc-slab",
      label: "Building permit \u2014 new slab, grade or retaining wall",
      authority: "Municipal building services",
      code: "National Building Code – 2023 Alberta Edition \xB7 Part 9 and the lot grading bylaw",
      fee: 185,
      lead: "5\u201315 business days",
      validity: "12 months",
      when: "Required for a new slab or footing, a grade change, a retaining wall over 1 m, a slab over a basement, or any change to lot drainage. A straight replacement in the same footprint is normally exempt.",
      scope: "Show the slab size and thickness, the reinforcement, the base and drainage, the footings founded below frost where load-bearing, the retaining wall design and the grading away from the building and the property line. Alberta One-Call locates come before any excavation.",
      inspections: [
        ["Forms and reinforcement", "Subgrade and compacted base, forms and elevations, reinforcement and chairs, vapour barrier, and footing depth below frost."],
        ["Final", "Thickness, finish and joints, falls away from the building, retaining wall dimensions and drainage, and that the grades match the approved plan."]
      ],
      attaches: ["Site and grading plan", "Slab and footing detail", "Retaining wall design where applicable", "Alberta One-Call locate confirmation"]
    })
  ];
  var permitsFor = (trade) => PERMITS.filter((p) => p.trade === trade);
  var permitById = (trade, id) => PERMITS.find((p) => p.trade === trade && p.id === id) || null;
  var exemptionFor = (trade) => ({
    id: "exempt",
    trade,
    label: "No permit required \u2014 record the exemption",
    authority: "Self-documented exemption",
    code: "Alberta Safety Codes Act \xB7 minor repair exemption",
    fee: 0,
    lead: "No application",
    validity: "Keep with the job record",
    when: "Use this only when the whole scope falls inside the exemption for the trade. If any part of the work crosses the line, the permit is required before work starts.",
    scope: EXEMPTIONS[trade] || "Minor repair or like-for-like maintenance that does not change the structure, the system or its safety devices.",
    inspections: [],
    attaches: ["Photographs of the area before and after", "Material and product record", "Note explaining why the scope is exempt"]
  });
  var line = (label, value) => `${label.padEnd(22, " ")}${value || "\u2014"}`;
  var wrap2 = (text, width = 86) => {
    const words = String(text || "").split(/\s+/);
    const rows = [];
    let row2 = "";
    words.forEach((word) => {
      if ((row2 + " " + word).trim().length > width) {
        rows.push(row2.trim());
        row2 = word;
      } else row2 = `${row2} ${word}`;
    });
    if (row2.trim()) rows.push(row2.trim());
    return rows.join("\n");
  };
  var heading = (title) => `
${title}
${"=".repeat(Math.max(12, title.length))}`;
  var permitText = (w, permit, options2 = {}) => {
    const trade = TRADES[w.trade] || TRADES.roofing;
    const at = options2.at || /* @__PURE__ */ new Date();
    const squares = w.counts ? squaresFor(w.bundles) : Number(w.squares) || 0;
    const units = w.trade === "roofing" ? `${numFmt(Number(w.bundles) || 0)} bundles (${numFmt(squares)} squares)` : `${numFmt(Number(w.bundles) || 0)} ${trade.unitMany}`;
    return [
      "TIGER STRIPED",
      "Alberta exterior trades \xB7 permit application package",
      "==================================================",
      line("Permit reference", `PERMIT-${w.id}-${String(permit.id).toUpperCase()}`),
      line("Prepared", `${fmtDate(at)} ${fmtTime(at)}`),
      line("Prepared by", options2.by || "Tiger Striped office"),
      "",
      "PROPERTY",
      line("Owner", w.customer || "\u2014"),
      line("Address", `${w.address || "\u2014"}, ${w.city || "\u2014"}, AB ${w.postal && w.postal !== "\u2014" ? w.postal : ""}`.trim()),
      line("Work order", `${w.id} \xB7 ${w.title || trade.label}`),
      line("Trade", trade.label),
      line("Scope quantity", units),
      line("Product", w.product || "\u2014"),
      line("Contract value", `$${Number(w.estimate || 0).toFixed(2)} CAD plus GST`),
      heading("1. PERMIT APPLIED FOR"),
      permit.label,
      "",
      line("Authority", permit.authority),
      line("Code basis", permit.code),
      line("Permit fee", permit.fee ? `$${Number(permit.fee).toFixed(2)}` : "No fee"),
      line("Lead time", permit.lead),
      line("Validity", permit.validity),
      heading("2. WHY THIS PERMIT IS REQUIRED"),
      wrap2(permit.when),
      heading("3. SCOPE OF WORK THE PERMIT COVERS"),
      wrap2(permit.scope),
      heading("4. WHAT THIS PERMIT DOES NOT COVER"),
      wrap2("Work outside the scope above, structural changes not shown on the drawings, gas, electrical or plumbing work by another trade, and any change ordered by the inspector. A change to the scope needs an amendment before the work continues. Separate permits are required for each trade and are filed with this work order."),
      permit.inspections.length ? `${heading("5. INSPECTIONS REQUIRED")}
${permit.inspections.map((x, i) => `${i + 1}. ${x[0]}
   ${wrap2(x[1], 82).split("\n").join("\n   ")}`).join("\n\n")}` : `${heading("5. INSPECTIONS REQUIRED")}
No inspection is booked for an exempt scope. Photographs and this record are the evidence.`,
      heading(permit.inspections.length ? "6. DOCUMENTS ATTACHED" : "6. RECORDS KEPT"),
      permit.attaches.map((x) => `- ${x}`).join("\n"),
      heading(permit.inspections.length ? "7. FEES AND TIMELINES" : "7. FEES AND TIMELINES"),
      wrap2(`The permit fee is ${permit.fee ? `$${Number(permit.fee).toFixed(2)} and is included in the contract price` : "not applicable"}. The authority's stated lead time is ${permit.lead}. Work does not start until the permit is issued, and the permit is posted at the address for the duration of the work. The permit is valid for ${permit.validity}; an expired permit needs a renewal before work restarts.`),
      heading("8. RESPONSIBILITIES"),
      wrap2("Tiger Striped applies for the permit, pays the fee where included, posts the permit, books every inspection, keeps the approved drawings and inspection reports on the job, and corrects any deficiency the inspector notes. The property owner provides access, confirms ownership and existing conditions, discloses any unpermitted work, and signs the authorization that accompanies this application."),
      heading("9. DECLARATION"),
      wrap2("The information in this application is true to the best of our knowledge and the work will be carried out to the Alberta Safety Codes Act, the National Building Code – 2023 Alberta Edition, the Canadian Electrical Code, the National Plumbing Code, CSA B149.1 or CSA W59 as applicable, and the manufacturer's instructions."),
      "",
      "For the authority",
      "Permit number: ____________________________     Issued: ______________",
      "Inspector: _______________________________     Phone: _______________",
      "",
      "For Tiger Striped",
      "Name: _______________________________  Signature: ____________________",
      "Date: _______________________________  Role: ________________________",
      "",
      "Filed with work order " + w.id + " in Documents & invoices."
    ].join("\n");
  };
  var permitContractText = (w, permit, signer, at, by) => {
    const trade = TRADES[w.trade] || TRADES.roofing;
    return [
      "TIGER STRIPED",
      "PERMIT AUTHORIZATION AND DECLARATION",
      "====================================",
      `Work order: ${w.id}`,
      `Property: ${w.address || "\u2014"}, ${w.city || "\u2014"}, AB`,
      `Owner: ${w.customer || "\u2014"}`,
      `Permit: ${permit.label}`,
      `Authority: ${permit.authority}`,
      `Trade: ${trade.label}`,
      "",
      "1. PARTIES",
      `This authorization is between ${w.customer || "the property owner"} (the owner) and Tiger Striped (the contractor) for the work described in work order ${w.id} at ${w.address || "the property"}, ${w.city || "Alberta"}.`,
      "",
      "2. AUTHORIZATION TO APPLY",
      `The owner authorizes Tiger Striped to apply for, pay for where included, hold and post the following permit on the owner's behalf: ${permit.label} (${permit.code}). The authority is ${permit.authority}, the fee is ${permit.fee ? `$${Number(permit.fee).toFixed(2)}` : "nil"}, and the stated lead time is ${permit.lead}.`,
      "",
      "3. SCOPE",
      wrap2(permit.scope, 84),
      "",
      "4. OWNER RESPONSIBILITIES",
      "The owner confirms lawful possession of the property, provides safe access to the work area and to the utility shut-offs, discloses any existing unpermitted work or known deficiency, and provides any drawings, surveys or documents in the owner's possession. The owner will not direct work that falls outside the permit scope without an amendment.",
      "",
      "5. CONTRACTOR RESPONSIBILITIES",
      "Tiger Striped will apply for the permit, post it at the address, build to the approved scope and the applicable code, book every required inspection, keep the inspection reports and approved drawings with the job, correct deficiencies noted by the authority, and leave the permit and this authorization in the work order file.",
      "",
      "6. INSPECTIONS",
      permit.inspections.length ? permit.inspections.map((x) => `- ${x[0]}: ${x[1]}`).join("\n") : "- No inspection is required for the exempt scope. The exemption record and photographs are filed with the job.",
      "",
      "7. FEES, CHANGES AND RE-INSPECTION",
      `The permit fee is ${permit.fee ? `$${Number(permit.fee).toFixed(2)} and is included in the contract price` : "not applicable"}. A change to the scope, an added trade or a failed inspection needs an amendment or a re-inspection, which may carry an authority fee. Tiger Striped will obtain the owner's approval before any change that increases the contract price.`,
      "",
      "8. VALIDITY AND CANCELLATION",
      `The permit is valid for ${permit.validity}. The owner may cancel this authorization in writing before the application is submitted; after submission the authority's refund policy applies. If the permit expires unused, a renewal is required before work continues.`,
      "",
      "9. ELECTRONIC SIGNATURE",
      "Signed electronically under Alberta's Electronic Transactions Act. The signer confirms they are the owner or authorized to sign for the owner, have read this authorization, and agree to the responsibilities above.",
      "",
      "SIGNED",
      `Name: ${signer}`,
      `Date: ${fmtDate(at)} at ${fmtTime(at)}`,
      `On behalf of: ${w.customer || "Property owner"}`,
      `Witness / office: ${by || "Tiger Striped office"}`,
      "",
      "Signature: " + signer,
      "",
      `Filed with work order ${w.id} in Documents & invoices.`
    ].join("\n");
  };

