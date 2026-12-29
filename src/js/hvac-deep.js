  // files/js/hvac-deep.js
  var HVAC_DEEP = [
    {
      id: "load",
      group: "HVAC engineering",
      title: "Load calculation: the number every other decision obeys",
      lede: "A furnace is not sized by the square footage on the listing. CSA F280 builds a room-by-room heat loss at the winter design temperature and a heat gain at the summer design. The equipment, duct sizes, register locations and even the thermostat schedule follow from that calculation.",
      blocks: [
        { h: "What the loss is made of", p: "Conduction through walls, roof, windows, doors and slab; thermal bridging at studs, plates and balcony slabs; infiltration and exfiltration from wind and stack effect; mechanical ventilation from the HRV or ERV; and duct gain or loss when ducts run outside the conditioned envelope. Internal gains from people, lights and appliances reduce the net loss but do not make a cold room warm." },
        { h: "Sizing limits", p: "Alberta practice sizes the furnace to cover 100% of the calculated loss and not exceed 130% of it. Oversizing is a comfort defect: short, hot cycles, uneven temperatures, a blower outside its efficient band and a heat exchanger that sees more thermal stress. A two-stage or modulating furnace is the correct way to add reserve, not another 20,000 BTU." },
        { h: "Cooling comes from the same load", p: "The sensible and latent gain gives the tonnage. One ton is 12,000 BTU/h, but the nominal 400 cfm/ton is a sea-level guide, not a law. At Alberta altitude the air is thinner, so the same sensible load needs more cfm; a dry house also has a different sensible heat ratio than a humid one. Size the coil and condenser to the calculated gain, not to the furnace cabinet." },
        { h: "Duct loss belongs in the number", p: "A duct buried in a cold crawlspace, run through a garage or cooked in an attic is not delivering the plenum temperature to the room. Manual J applies a duct loss and gain; if the design ignores it, the register is short even when the furnace is right. Sealing and insulating the duct is part of the system, not an upgrade." },
        { h: "Field data that changes the answer", p: "Orientation, glazing U-value and solar heat gain coefficient, insulation R-values, airtightness in ACH50, HRV/ERV airflow, foundation type, door undercuts and return paths, and whether the basement is finished. A south-facing great room with a large window can need cooling while the north bedrooms need heat at the same time." },
        { h: "The mistakes that show up later", p: "Using floor area alone; ignoring the basement; adding a suite without adding ventilation; sizing to the old furnace because the old one was fine; confusing input BTU with output BTU; forgetting the garage, sunroom or bonus room; and treating a heat pump like a gas furnace with a different badge." }
      ],
      table: {
        head: ["Load component", "What you need", "What it looks like when it is wrong"],
        rows: [
          ["Conduction", "U-value x area x temperature difference for every assembly", "Cold floors at the perimeter, frosted window edges, rooms that never catch up"],
          ["Infiltration", "Airtightness and wind/stack pressure", "Drafts, high heating bills, snow dust in the attic"],
          ["Ventilation", "HRV/ERV delivered cfm and balance", "Stuffy air in a tight house, or a dry house with ice on the windows"],
          ["Internal gains", "People, cooking, lighting, equipment", "Oversized cooling that short-cycles and never removes humidity"],
          ["Duct gain/loss", "Duct location, R-value, leakage", "Far rooms cold while the plenum is hot"],
          ["Solar", "Orientation, glazing SHGC, overhang", "West rooms bake at 5 pm, east rooms cold at 7 am"]
        ]
      }
    },
    {
      id: "air",
      group: "HVAC engineering",
      title: "Air is the deliverable: cfm, static pressure and psychrometrics",
      lede: "A furnace or heat pump only makes conditioned air. The house feels right when the right number of cfm reaches each room at the right temperature and humidity. That is a pressure problem before it is an equipment problem.",
      blocks: [
        { h: "The three formulas worth memorising", p: "Sensible heat: BTU/h = 1.08 x cfm x temperature rise. Latent heat: BTU/h = 0.68 x cfm x moisture difference in grains. Total heat: BTU/h = 4.5 x cfm x enthalpy difference. The constants assume standard air; correct for altitude and density in Alberta. If a technician cannot show the cfm, the temperature rise is only half a measurement." },
        { h: "Static pressure is the system blood pressure", p: "Measure external static pressure with a manometer at the supply and return plenums, with a clean filter, a dry and wet coil, and every register in its normal position. A typical residential budget is around 0.5 in. w.c. total, but the equipment approved range is the authority. High static means low airflow, noise, hot temperature rise, frozen coils and premature blower failure." },
        { h: "Fan laws and ECM traps", p: "Airflow rises with rpm, pressure with rpm squared and power with rpm cubed. A constant-airflow ECM will speed up to cover a bad duct, hiding the restriction until it hits its static limit and throws a code. The static pressure and the blower chart tell you what the motor is doing; the register airflow tells you what the house is getting." },
        { h: "The return path is half the system", p: "A supply-only design with one small central return starves the blower, whistles at the grille and can depressurise the house enough to backdraft a natural-draft appliance. Size the return for the same airflow as the supply, provide a return path from closed bedrooms through transfer grilles, jump ducts or undercuts, and never block the return with a filter that is too restrictive for the blower." },
        { h: "Psychrometrics without the fog", p: "Dry-bulb is temperature; wet-bulb and dew point describe moisture; enthalpy combines both. A cooling coil removes sensible heat and latent heat at the same time. An oversized coil with a short cycle removes sensible heat quickly but never runs long enough to pull moisture, which is why a cold house can still feel clammy. In Alberta the summer latent load is smaller than in the east, but basement humidity and tight-house moisture still matter." },
        { h: "Balance is measured, not guessed", p: "Use a flow hood or a calibrated balometer at every register, record the number, then adjust dampers and blower speed. Target within about ten percent of design on the main rooms and never close more than about a quarter of the branch dampers to force the far end. A register that feels strong at the boot may be weak at the floor because the boot is undersized or the run is long." }
      ],
      table: {
        head: ["Air target", "Typical residential value", "Why it matters"],
        rows: [
          ["Supply trunk velocity", "600-900 fpm", "Above about 900 fpm the duct becomes the noise source"],
          ["Branch velocity", "400-700 fpm", "High velocity erodes the pressure budget and whistles at the boot"],
          ["Return velocity", "400-600 fpm", "An undersized return starves the blower and raises static"],
          ["External static", "About 0.5 in. w.c. total", "The equipment chart and the filter/coil pressure drop set the real limit"],
          ["Cooling airflow", "About 350-450 cfm/ton", "Latent removal, altitude and coil selection decide the exact number"],
          ["Room balance", "Within about ten percent of design", "A room is only served when it gets its share, not when the plenum is hot"]
        ]
      }
    },
    {
      id: "duct",
      group: "HVAC engineering",
      title: "Manual D: turning a load into a duct budget",
      lede: "Manual D is not a duct sizing table. It is a pressure budget: decide how much static pressure the blower can spend, subtract every device that eats pressure, divide by the effective length of the longest run, and size each segment to that friction rate.",
      blocks: [
        { h: "Available static pressure", p: "Start with the equipment rated external static, then subtract the pressure drop of the filter, the wet coil, the supply and return grilles, the registers, the balancing dampers and any accessory such as a UV lamp or bypass humidifier. What is left is the budget for the ducts. A high-efficiency pleated filter can eat more of that budget than the entire branch system." },
        { h: "Effective length, not tape-measure length", p: "Take the longest supply path and the longest return path, then add the equivalent length of every fitting: elbows, tees, takeoffs, boots, flex, transitions and dampers. A tight 90-degree elbow can be equivalent to many feet of straight duct; a radius elbow with turning vanes is far cheaper. The effective length converts the pressure budget into a friction rate." },
        { h: "Friction rate and sizing", p: "Friction rate = available static x 100 divided by effective length, in inches of water per 100 ft. Size each run at that rate using a duct calculator or the manufacturer slide rule, then check velocity. Round duct carries more air per pound of metal and has lower friction than rectangular; rectangular is used where the ceiling cavity demands it, with an aspect ratio kept at 4:1 or less." },
        { h: "Fittings decide whether the design survives", p: "Use radius elbows, 45-degree laterals and wye fittings rather than square tees. A square-throat elbow needs turning vanes. A takeoff should have a scoop or a damper, not a hole cut in the side of a trunk. Transitions should be gradual, about a 1:4 slope, not a flat plate that creates turbulence and oil-canning." },
        { h: "Sealing, insulation and support", p: "Seal every transverse joint, longitudinal seam, takeoff, boot and plenum connection with mastic or mastic plus mesh. Foil tape is not a substitute for mastic on a duct that moves and dries. Insulate metal ducts in unconditioned space to R-8 with the vapour barrier on the warm side; flex duct must be fully expanded, supported every 4-5 ft and never compressed into a joist bay." },
        { h: "Returns, zoning and the far room", p: "A central return can work in an open plan, but closed bedrooms need a path back to the return. Transfer grilles, jump ducts or door undercuts are part of the duct design. Zoning is not a substitute for duct sizing: a zone damper that closes off half the system raises static pressure and can trip a bypass or a high limit. Design the bypass and the static relief before selling the zone panel." }
      ],
      table: {
        head: ["Duct item", "Design rule", "Failure if ignored"],
        rows: [
          ["Trunk", "Short, straight, 24-26 ga, sealed", "High velocity noise and pressure loss at the far end"],
          ["Branch", "26 ga round or spiral, one damper per run", "Rooms starve when the trunk static is spent early"],
          ["Aspect ratio", "4:1 or less", "A 24 by 6 duct is a high-friction, noisy pretzel"],
          ["Elbow", "Radius at least 1.5 times width, or turning vanes", "A square elbow can cost more than 20 ft of straight duct"],
          ["Transition", "About 1:4 slope, no abrupt step", "Turbulence, oil-canning and a pressure drop that was not in the budget"],
          ["Flex", "R-8, short, straight, fully expanded", "Sag and compression cut airflow and add noise"]
        ]
      }
    },
    {
      id: "metal",
      group: "Sheet metal",
      title: "Sheet metal: gauge, seams, fittings and the shop floor",
      lede: "Sheet metal is a structural air vessel. The gauge, seam, stiffening, hanger spacing and sealing decide whether it delivers the design airflow or leaks and drums for the life of the house.",
      blocks: [
        { h: "Gauge follows pressure and size", p: "Residential branch runs and smaller trunks are commonly 26 ga; larger trunks and plenums go to 24 ga; high-pressure or large commercial work goes to 22 ga or heavier. The gauge is not a price upgrade; it keeps the duct from oil-canning, sagging or failing at the seams. SMACNA pressure classes and the local code govern the final selection." },
        { h: "Seams and stiffening", p: "A Pittsburgh lock is the standard longitudinal seam for rectangular duct; drive cleats and S-cleats join sections; standing seams and button locks appear on exposed work. Cross-breaking or beading stiffens a flat side and reduces drumming. A 1 in. flange or a proper drive cleat is structural, not decoration. Never rely on tape to hold a joint together." },
        { h: "Fittings are where the pressure goes", p: "A radius elbow, a 45-degree lateral, a wye and a gradual transition all preserve pressure. A square-throat elbow with no turning vanes is a turbulence generator. A takeoff should be a manufactured fitting with a scoop or damper, not a crude hole. Boots should match the register and the floor opening; a boot that necks down to a narrow slot throttles the run." },
        { h: "Layout and fabrication", p: "Stretch-out is the flat pattern: circumference for round, perimeter plus seam allowance for rectangular. Bend allowance, notch and crimp allowance, right- and left-hand fittings, and the direction of the Pittsburgh lock all matter. A transition should be laid out with equal taper on all four sides where possible; a one-side offset is a pressure trap and looks like a shop mistake." },
        { h: "Insulation, fire and grease", p: "External wrap goes on the outside with the vapour barrier continuous; internal liner is for acoustic and thermal control and must not be used where it can erode or collect grease. Fire dampers belong in rated assemblies with access, and the duct must not support the ceiling grid. Kitchen grease duct is welded carbon or stainless steel with the required clearance, never galvanized snap-lock." },
        { h: "Hangers, supports and penetrations", p: "Support horizontal rectangular duct at about 8 ft intervals and vertical duct at each floor or per code; flex duct needs continuous support every 4-5 ft. Use straps wide enough not to crush the duct. Seal every penetration through an exterior wall, and never use a duct as a structural brace or a wire raceway." }
      ],
      table: {
        head: ["Sheet metal detail", "Typical specification", "Field note"],
        rows: [
          ["Residential branch", "26 ga galvanized round", "Crimp, seal, one length per 5 ft; no crushed flex at the boot"],
          ["Main trunk", "24-26 ga rectangular, cross-broken", "Pittsburgh lock, drive cleats, mastic at every joint"],
          ["Plenum", "24 ga or heavier, braced", "Must carry the coil weight and the filter rack without drumming"],
          ["Transition", "1:4 taper, symmetrical", "A flat-sided offset is a pressure loss and a noise source"],
          ["Radius elbow", "Centreline radius at least 1.5 times width", "Turning vanes where the radius cannot be achieved"],
          ["Hanger spacing", "About 8 ft horizontal", "Wider straps, no crushing, no ceiling-grid support"]
        ]
      }
    },
    {
      id: "refrigerant",
      group: "HVAC engineering",
      title: "The refrigeration circuit: superheat, subcooling and a clean vacuum",
      lede: "A sealed system is a pressure machine, not a gas tank. The charge is only correct when the metering device, the airflow and the outdoor conditions are all known. Gauges alone are not a diagnosis.",
      blocks: [
        { h: "The cycle in one paragraph", p: "The compressor raises the refrigerant pressure and temperature; the condenser rejects heat to outdoor air and condenses it; the metering device drops the pressure; the evaporator absorbs heat from the airstream and boils it; the compressor pulls the vapour back. Superheat protects the compressor from liquid; subcooling guarantees a solid liquid column at the metering device." },
        { h: "Superheat and subcooling targets", p: "A TXV or EEV is charged by subcooling, typically 8-12 degrees F at the condenser outlet, while a fixed orifice is charged by superheat, typically 5-12 degrees F at the evaporator outlet. Those are starting ranges, not universal specs. The manufacturer charging chart, indoor wet-bulb, outdoor dry-bulb and airflow decide the target. A system with a dirty coil or a wrong blower speed cannot be charged correctly by adding refrigerant." },
        { h: "R-410A, R-32 and A2L", p: "R-410A is a high-pressure blend; R-32 and R-454B are A2L mildly flammable refrigerants with lower GWP and strict charge, ventilation and ignition-source rules. A2L equipment is not serviced like R-410A: use the manufacturer leak detection, recovery and brazing procedure, keep ignition sources out of the space, and follow the charge limit on the nameplate. Never mix refrigerants or top up with an unknown gas." },
        { h: "Brazing and evacuation", p: "Purge nitrogen through the line while brazing to prevent copper oxide scale, and let the joint cool under purge. Pressure-test with dry nitrogen, not oxygen. Evacuate to 500 microns and hold; a decay test that rises quickly means moisture or a leak. Triple evacuation with dry-nitrogen breaks is the standard for a system that has been open. Never use the compressor as a vacuum pump." },
        { h: "Charging by weight and by method", p: "Weigh in the nameplate charge plus the line-set adjustment for a new system, then verify with superheat or subcooling. A critical-charge system with a fixed orifice may need a slight trim, but a TXV system should not be topped up to make the gauge look right. Record ambient, indoor wet-bulb, suction and liquid pressures, superheat, subcooling and airflow on the commissioning sheet." },
        { h: "Leaks and contamination", p: "Electronic leak detection, nitrogen pressure isolation and a soap test on every joint are the reliable sequence. UV dye is a last resort and only with the owner approval. A system that has been open to atmosphere needs a new filter drier, a proper evacuation and sometimes an acid test. Compressor failures send debris into the line set; a suction filter and a flush may be required, not just a new compressor." }
      ],
      table: {
        head: ["Reading", "What it tells you", "What to check next"],
        rows: [
          ["Low suction, high superheat", "Undercharge, restriction or low evaporator load", "Weigh charge, check filter/drier and airflow"],
          ["High suction, low superheat", "Overcharge, oversized orifice or high indoor load", "Verify metering device and indoor wet-bulb"],
          ["High head, high subcooling", "Overcharge, non-condensables or restricted condenser", "Condenser coil, fan, recirculation, charge by weight"],
          ["Low head, low subcooling", "Undercharge or low outdoor load", "Leak test and weigh in the nameplate charge"],
          ["Frozen suction line", "Low airflow, low charge or a restriction", "Filter, blower, coil, TXV and pressure drop"]
        ]
      }
    },
    {
      id: "combustion",
      group: "HVAC engineering",
      title: "Gas, combustion and venting: the part that can hurt someone",
      lede: "A gas appliance is commissioned with instruments, not a match. Manifold pressure, temperature rise, combustion analysis, draft and vent clearances are the proof that the appliance is safe and doing what the nameplate says.",
      blocks: [
        { h: "The gas train", p: "Black iron or approved stainless to the appliance, a drip leg, a union, a shutoff valve and a regulator sized for the load. Pressure-test the line before the appliance is connected. Manifold pressure is set with a manometer: natural gas is commonly around 3.5 in. w.c. and propane around 10-11 in. w.c., but the nameplate and the manufacturer procedure are the authority. Never adjust gas pressure to fix an airflow problem." },
        { h: "Clocking the meter", p: "Input BTU/h = 3,600 x cubic feet metered divided by seconds, multiplied by the heating value of the gas. In Alberta, natural gas heating value is roughly 1,000-1,050 BTU per cubic foot; use the utility number. Clock at least two minutes for a small appliance, longer for a modulating one, and compare the result with the nameplate input. A furnace that is 20 percent over input is oversized and will short-cycle; one that is 20 percent under is restricted or under-fired." },
        { h: "Combustion analysis", p: "Measure O2 or CO2, CO, flue-gas temperature, ambient temperature and draft at steady state. Excess air should be in the manufacturer range, enough to burn cleanly without diluting the efficiency away. Air-free CO should be in the low tens of ppm; a rising CO reading, visible rollout, a failed heat exchanger or a flame that lifts or floats is a shutdown, not a tune-up. Record the numbers and leave the printout." },
        { h: "Condensing appliances and venting", p: "A 90 percent plus appliance has a secondary heat exchanger, produces acidic condensate and vents under positive pressure in ULC-S636 PVC or an approved equivalent. Slope the vent back to the appliance, trap the condensate, protect it from freezing and terminate clear of windows, doors, intakes, regulators and property lines under CSA B149.1. The flue-gas dew point is around 130-140 degrees F; below that, the water comes out in the drain." },
        { h: "Category I versus Category IV", p: "A Category I appliance vents under negative pressure and is not condensing; a Category IV appliance vents under positive pressure and is condensing. The vent material, slope, termination and condensate management are not interchangeable. A mid-efficiency furnace into a chimney that was sized for a natural-draft appliance can be a code violation and a carbon-monoxide risk." },
        { h: "Safety devices are not optional", p: "Flame sensor microamps, ignition trial and lockout, pressure switch proving, high-limit switch, rollout switch, draft proving and the condensate float switch all exist for a reason. Jumping a rollout or a pressure switch to see if it runs is how a heat exchanger gets cracked and a family gets sick. Diagnose the cause, replace the failed safety, and verify combustion after the repair." }
      ],
      table: {
        head: ["Measurement", "Typical reading", "What it means"],
        rows: [
          ["Natural gas manifold", "About 3.5 in. w.c.; nameplate wins", "Low: under-fire and soot risk; high: over-fire and heat stress"],
          ["Propane manifold", "About 10-11 in. w.c.; nameplate wins", "Verify with a manometer, not by flame colour"],
          ["Temperature rise", "Within the nameplate range", "High: low airflow or over-fire; low: under-fire or oversized duct"],
          ["Flue CO, air-free", "Low tens of ppm", "Rising or above the manufacturer limit: shut down and inspect"],
          ["Condensate pH", "Acidic; neutralise where required", "A dry trap or a frozen line is a water leak waiting to happen"]
        ]
      }
    },
    {
      id: "heatpump",
      group: "HVAC engineering",
      title: "Cold-climate heat pumps: capacity, balance point and defrost",
      lede: "An Alberta heat pump is a different design problem from a furnace. Capacity falls as the outdoor temperature falls, the balance point decides when backup takes over, and defrost is a normal operating mode that must be commissioned, not disabled.",
      blocks: [
        { h: "Capacity is a curve, not a number", p: "A cold-climate inverter heat pump holds rated capacity well below freezing and is rated to -30 C, but its output and COP still fall with outdoor temperature. The balance point is where heat-pump capacity equals the building load. Below it, the gas furnace or electric strips make up the difference. Size the heat pump to the load at the design temperature or to the balance point the owner is willing to accept, not to the old furnace BTU label." },
        { h: "Dual fuel and backup", p: "A dual-fuel system uses the heat pump as the first stage and the furnace as the second. The changeover should be controlled by the balance point and the utility price, not by a fixed outdoor temperature copied from a brochure. Electric strips are for defrost tempering and emergency backup; they are expensive heat and should be locked out above the balance point. A heat pump with a 15 kW strip package is an electric furnace with a heat pump attached." },
        { h: "Defrost, snow and water", p: "In heating, the outdoor coil is colder than the air and frost forms. A demand-defrost board reverses the cycle, melts the frost and energises backup heat to prevent a cold blow. The unit must be raised above the snow, clear of roof drip and shaded from direct snow burial; the condensate must drain away and not form an ice dam under the unit. A defrost that runs every 30 minutes regardless of frost is a sensor or board problem, not a feature." },
        { h: "Charging and airflow in heating", p: "Charge a heat pump in heating by subcooling or the manufacturer weigh-in method; the suction pressure alone will lie because the outdoor coil is the evaporator and its load changes with weather. Airflow must be within the range for heating and cooling; a blower set for cooling only can be wrong in heating. Verify aux heat amperage, defrost termination, reversing-valve operation and low-voltage wiring at the same visit." },
        { h: "Cold-climate details that get missed", p: "Line-set length and elevation, crankcase heater operation, snow stand height, wall penetration sealed and sloped, vibration isolation, outdoor unit clearances to the wall and to the neighbour, and the thermostat outdoor sensor. In a retrofit, the electrical service, panel capacity and disconnect are part of the job. A cold-climate heat pump on a 100 A service with a 15 kW strip kit is a service upgrade waiting to be quoted." }
      ],
      table: {
        head: ["Heat-pump check", "Target", "Why"],
        rows: [
          ["Balance point", "Calculated, not guessed", "Sets when the furnace or strips take over"],
          ["Defrost", "Initiates on frost, terminates cleanly", "A stuck reversing valve or sensor ices the coil"],
          ["Aux heat lockout", "Above the balance point", "Strips are the most expensive heat in the house"],
          ["Airflow", "Within the manufacturer heating/cooling range", "Low airflow freezes the indoor coil; high airflow hides capacity"],
          ["Outdoor clearances", "Per installation manual and snow depth", "Recirculation and snow burial cut capacity"]
        ]
      }
    },
    {
      id: "diagnostics",
      group: "Field service",
      title: "Diagnostics: the first test, not the first guess",
      lede: "A service call is a sequence of measurements. The symptom narrows the system; the reading identifies the failed part. Replace parts only after the measurement explains why the part failed.",
      blocks: [
        { h: "The order that saves callbacks", p: "Confirm the complaint and the operating mode; check the filter, the return path and the blower; measure static pressure and temperature rise; then move to refrigerant or combustion. A frozen coil, a high limit and a tripped rollout all look like the furnace quits from the thermostat, but they have different causes and different consequences." },
        { h: "When to shut down and red-tag", p: "Visible heat-exchanger cracks, flame rollout, a CO reading that rises or exceeds the manufacturer limit, a blocked or disconnected vent, a failed draft proving switch that has been bypassed, or a gas leak. Shut the appliance down, tag it, tell the owner in writing and do not return it to service until the cause is corrected and combustion is verified." }
      ],
      table: {
        head: ["Symptom", "First test", "Likely cause", "Correct action"],
        rows: [
          ["High temperature rise", "Static pressure, filter, blower speed", "Low airflow or over-fire", "Correct duct/filter/blower; set gas pressure to nameplate"],
          ["Low temperature rise", "Manifold pressure, clock the meter", "Under-fire, wrong orifice, dirty burners", "Set gas pressure; verify input and combustion"],
          ["Frozen indoor coil", "Filter, blower, suction pressure, superheat", "Low airflow, low charge or a restriction", "Restore airflow; leak-test and charge by weight"],
          ["High head pressure", "Condenser coil, fan, outdoor temp, subcooling", "Dirty coil, fan failure, overcharge, recirculation", "Clean or repair; recover and weigh charge"],
          ["Low suction pressure", "Superheat, indoor wet-bulb, airflow", "Undercharge, restriction, low load", "Leak-test; do not just add refrigerant"],
          ["Furnace short-cycles", "Fault code, limit, pressure switch, flame sensor", "Airflow, venting, gas pressure, board", "Diagnose the safety that opened; never bypass"],
          ["Rollout or burnt smell", "Heat exchanger, flue, draft, combustion", "Blocked flue, cracked exchanger, over-fire", "Shut down and red-tag; repair or replace"],
          ["Condensate leak", "Trap, slope, drain, freeze protection", "Dry trap, blocked drain, frozen line", "Repair trap and slope; protect from frost"],
          ["Noisy ducts", "Velocity, static, fittings, flex sag", "Undersized duct, sharp elbow, oil-canning", "Reduce velocity, add radius or vane, seal and support"],
          ["Hot and cold rooms", "Room-by-room airflow and load", "Duct design, return path, balance", "Balance, add returns or transfers, resize the run"],
          ["Heat pump ices", "Defrost sensor, reversing valve, outdoor fan", "Defrost failure, low charge, snow blockage", "Repair defrost; clear snow; verify charge in heating"],
          ["Blower will not run", "Line voltage, module, capacitor, fault code", "Motor or module, board, wiring, float switch", "Test power and signal; replace the failed component"],
          ["Thermostat blank", "24 V fuse, transformer, float switch, wiring", "Low-voltage short or safety open", "Find the short; never upsize the fuse"],
          ["High CO reading", "Combustion analyser, draft, vent, exchanger", "Combustion air, venting, heat exchanger", "Shut down and red-tag; correct before restart"]
        ]
      }
    },
    {
      id: "commissioning",
      group: "Field service",
      title: "Commissioning, Alberta conditions and the handover",
      lede: "The last hour of the job decides whether the system is a success. Commissioning proves the numbers; the handover makes the homeowner able to keep it that way.",
      blocks: [
        { h: "Before start-up", p: "Permits pulled and posted, gas line pressure-tested, electrical disconnect and breaker correct, condensate trapped and sloped, vent slope and termination to B149.1, clearances to combustibles, filter installed, return air sealed, and the outdoor unit set on a level pad above snow. Photograph the vent termination and the data plate before the panels go on." },
        { h: "Start-up measurements", p: "Manifold pressure, gas input by meter clock, temperature rise, external static pressure, blower speed and amp draw, refrigerant pressures, superheat or subcooling, airflow at each register, condensate flow, defrost on a heat pump, aux heat amps and thermostat configuration. Record the outdoor and indoor conditions. If a number is outside the range, fix it before the handover, not after the first cold snap." },
        { h: "Alberta-specific conditions", p: "Design temperature is -30 C, the ground can be frozen while the attic is hot, and the house is usually forced-air. HRV or ERV ventilation is normal in tight homes; a dry house in January is a ventilation and humidification conversation, not a reason to seal the fresh-air intake. Garage, suite and make-up air need explicit design. Summer wildfire smoke makes a MERV 13 filter and a sealed return path valuable, but the filter pressure drop must be in the static budget." },
        { h: "The handover", p: "Show the filter size and change interval, the thermostat schedule and the emergency-heat switch, the condensate drain and the outdoor unit clearance. Leave the model and serial numbers, the commissioning sheet, the permit inspection and the warranty registration. Tell the owner what a normal defrost sounds like and what to do if the drain freezes. A homeowner who understands the system calls for service earlier and blames the equipment less." },
        { h: "The quality file", p: "Keep the load calculation, duct design, equipment selection, commissioning readings, permit and inspection, and photos of the vent termination, plenum, trap and outdoor pad. That file is what separates a professional installation from a truck-and-a-box change-out when a warranty claim or an insurance question arrives years later." }
      ],
      table: {
        head: ["Commissioning item", "Record", "Pass condition"],
        rows: [
          ["Gas input", "Meter clock and heating value", "Within nameplate tolerance"],
          ["Temperature rise", "Supply minus return", "Inside the nameplate rise range"],
          ["External static", "Supply and return plenum", "Within the blower chart"],
          ["Refrigerant", "Weigh-in or superheat/subcooling", "Manufacturer target at recorded conditions"],
          ["Airflow", "Every register", "Within about ten percent of design"],
          ["Venting", "Slope, termination, clearance photo", "CSA B149.1 and manufacturer"],
          ["Condensate", "Trap, slope, drain, freeze protection", "No leak, no standing water"],
          ["Heat pump", "Defrost, aux amps, balance point", "Terminates cleanly; backup staged"]
        ]
      }
    }
  ];

