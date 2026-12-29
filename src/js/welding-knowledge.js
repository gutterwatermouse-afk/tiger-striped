  // files/js/welding-knowledge.js
  var WELD_BRANDS = [
    {
      rank: 1,
      brand: "Lincoln Electric",
      lines: "Power MIG, Invertec, Ranger engine drives, electrodes",
      score: 9.5,
      verdict: "The shop standard",
      why: "Lincoln is the machine and filler most Alberta shops already own, which matters when a crew walks onto someone else's job: the settings, the gun and the consumables are familiar. The Ranger engine drives are the mobile rig of choice for field work, and the E7018 and ER70S-6 lines are stocked everywhere from Nisku to Grande Prairie.",
      watch: 'A machine that runs beautifully on 240 V single phase in the shop will not run a 1/16" flux-core wire at 400 A in the field. Match the process to the power you actually have on site.',
      type: "Power sources, engine drives and consumables"
    },
    {
      rank: 2,
      brand: "Miller Electric",
      lines: "Millermatic, Dynasty TIG, Trailblazer, Multimatic",
      score: 9.3,
      verdict: "Best TIG and aluminum",
      why: "The Dynasty AC/DC inverter is the TIG machine most aluminum and stainless welders ask for by name: square wave, adjustable frequency and balance, and a footprint that fits a service truck. The Multimatic covers MIG, stick and TIG in one box, which is what a repair rig needs.",
      watch: "An inverter TIG is only as good as its torch and gas supply. A worn collet body or a leaking hose will ruin a stainless root long before the machine settings do.",
      type: "TIG, MIG and multiprocess machines"
    },
    {
      rank: 3,
      brand: "ESAB",
      lines: "Rebel, Warrior, Aristo, OK electrode line",
      score: 9,
      verdict: "Best for pipe and heavy plate",
      why: "ESAB's pipe and heavy-plate reputation is earned: the OK 53.70 and 7018 electrodes run clean roots, and the Warrior and Aristo power sources hold an arc through a long fill pass on a thick wall. Common on pipeline and pressure work where the procedure is strict.",
      watch: "Electrode condition decides the weld. A can of 7018 that sat open on a truck bed overnight has absorbed moisture and needs a rod oven, not a longer arc.",
      type: "Pipe, pressure and heavy fabrication"
    },
    {
      rank: 4,
      brand: "Fronius",
      lines: "TransSteel, TPS/i, MagicWave",
      score: 8.9,
      verdict: "Best arc control",
      why: "Fronius machines hold a short arc with almost no spatter and log the welding data, which is why aerospace, stainless sanitary and high-end fabrication shops pay for them. The TPS/i platform is genuinely better on thin aluminum than a transformer machine.",
      watch: "Premium arc control does not fix bad fit-up. A 3 mm gap on 1.5 mm sheet will still burn through on any machine ever built.",
      type: "High-end MIG/TIG and stainless work"
    },
    {
      rank: 5,
      brand: "Hypertherm",
      lines: "Powermax plasma cutters, consumables",
      score: 8.8,
      verdict: "The cutting standard",
      why: "Almost every fabrication shop in Alberta owns a Powermax. Clean, fast cuts on plate and sheet with a consumable life that is predictable, and the same torch family from a 30 A portable to a 105 A shop unit \u2014 which is what keeps a cutting table honest.",
      watch: "Plasma needs dry, clean air. A wet compressor line eats electrodes and gives a ragged cut edge that no amount of grinding fixes properly.",
      type: "Plasma cutting"
    },
    {
      rank: 6,
      brand: "CWB Group",
      lines: "W47.1 / W47.2 / W55.3 certification, welder testing",
      score: 9.4,
      verdict: "The ticket that counts",
      why: "In Canada the CWB is the body that qualifies welders and certifies companies under CSA W47.1 (steel), W47.2 (aluminum) and W55.3 (resistance). A Red Seal says you finished the apprenticeship; a CWB ticket in the right process and position says you can weld to the code on this job, and most tickets are retested every two years.",
      watch: "The ticket is tied to the company and the process. Change employer, process or position and the qualification may not travel with you.",
      type: "Certification and qualification"
    },
    {
      rank: 7,
      brand: "Air Liquide / Linde",
      lines: "Shielding gases, argon, CO2, mixes, cylinders",
      score: 8.7,
      verdict: "The gas supply",
      why: "The shielding gas is half the weld on MIG and all of it on TIG. 75/25 argon-CO2 for carbon steel short arc, 100% CO2 for deeper penetration on heavy plate, 100% argon for TIG and aluminum, and tri-mix for stainless. Cylinder supply and delivery is what keeps a rig running.",
      watch: "The wrong mix changes the arc, the penetration profile and the fume. A stainless job run on a carbon-steel mix will fail the procedure before it fails the eye.",
      type: "Shielding and purge gases"
    },
    {
      rank: 8,
      brand: "Walter Surface Technologies",
      lines: "Grinding discs, flap wheels, wire brushes, cut-off",
      score: 8.5,
      verdict: "The finishing side",
      why: "Half of welding is preparation and cleanup: bevels, fit-up, spatter removal, blending a toe and polishing a stainless weld back to a sanitary finish. Walter's discs and blends hold up on 350W plate and are stocked in every Alberta welding supplier.",
      watch: "A disc rated for 13,300 rpm on a grinder turning 11,000 is fine; the reverse is not. Check the rating every time a disc goes on.",
      type: "Abrasives and surface finishing"
    }
  ];
  var WELD_PROCESSES = [
    {
      name: "SMAW \u2014 shielded metal arc (stick)",
      short: "Stick",
      used: "Structural steel, repairs, field work, pipe roots and fill",
      filler: "E6010 for a root, E7018 for fill and cap",
      note: "The process that built the province. One cable, one electrode holder and a rod oven, and it works in wind and cold. Slower deposition and more cleanup than wire, which is why shops only use it where the code or the site demands it."
    },
    {
      name: "GMAW \u2014 gas metal arc (MIG)",
      short: "MIG",
      used: "Shop fabrication, thin sheet, production runs, aluminum with a spool gun",
      filler: "ER70S-6 solid wire on steel; 4043 or 5356 on aluminum",
      note: "Fast, clean and easy to automate, but it does not like wind: the shielding gas blows away outdoors. Short-circuit transfer on sheet, spray transfer on thick plate in the flat position."
    },
    {
      name: "FCAW \u2014 flux-cored arc",
      short: "Flux-core",
      used: "Heavy structural steel, field erection, thick plate, wind-exposed work",
      filler: "E71T-1 (gas-shielded) or E71T-8 (self-shielded)",
      note: "The high-deposition workhorse for structural steel. Self-shielded wire tolerates wind, which is why it is the field welding process on Alberta steel jobs. Leaves a slag that has to be cleaned between passes."
    },
    {
      name: "MCAW \u2014 metal-cored arc",
      short: "Metal-core",
      used: "Production fabrication, robotic cells, thick section welds",
      filler: "Metal-cored wire with a CO2 or tri-mix shield",
      note: "Deposits like flux-core without the slag, so it runs in a robot cell and needs almost no cleaning. Less tolerant of poor fit-up than flux-core, and the gas has to be right."
    },
    {
      name: "GTAW \u2014 gas tungsten arc (TIG)",
      short: "TIG",
      used: "Pipe roots, stainless, aluminum, thin sheet, sanitary and food grade",
      filler: "ER80S-B2 on chrome, ER308L/316L on stainless, 4043/5356 on aluminum",
      note: "The most controllable and slowest process: an independent arc, a foot pedal and a filler rod added by hand. It gives the cleanest root and the prettiest cap, which is why pressure and sanitary work is TIG-rooted."
    },
    {
      name: "SAW \u2014 submerged arc",
      short: "Sub-arc",
      used: "Shop only: long straight seams, beam webs, tank shells, heavy plate",
      filler: "Wire and granular flux, laid over the joint",
      note: "The arc is buried under a blanket of flux, so there is no visible arc, no spatter and very high deposition. It needs the work to be flat and rotated, so it lives on positioners and tank rotators, not on a service truck."
    },
    {
      name: "OFC & gouging \u2014 oxy-fuel cutting, carbon-arc gouging",
      short: "Cut & gouge",
      used: "Cutting plate, bevelling, removing a bad weld, back-gouging a root",
      filler: "None \u2014 fuel gas and oxygen, or a carbon electrode and air",
      note: "Every weld starts with a cut and often with a gouge. A clean bevel and a properly back-gouged root decide whether the weld can penetrate; a ragged cut edge is a defect waiting for the inspector."
    }
  ];
  var WELD_POSITIONS = [
    { code: "1F / 1G", name: "Flat", what: "The weld is horizontal and the arc sits on top of the joint. Easiest, fastest, highest deposition.", note: "Most shop fabrication is done in flat position on a positioner, which is why a shop can beat a field crew on price." },
    { code: "2F / 2G", name: "Horizontal", what: "The weld runs horizontally on a vertical face. The puddle wants to sag out of the joint.", note: "The common structural position on a beam web and the one a CWB test usually starts with." },
    { code: "3F / 3G", name: "Vertical", what: "The weld runs straight up or down. Up is stronger and slower; down is faster and only allowed where the procedure permits it.", note: "Vertical-up on 350W plate is the position that separates a ticketed welder from a good one." },
    { code: "4F / 4G", name: "Overhead", what: "The weld is above the welder and the puddle falls away from the joint. Lowest deposition, highest skill.", note: "A CWB all-position ticket includes overhead, which is why four plate tests cost more than one." },
    { code: "6G", name: "Pipe, 45\xB0 fixed", what: "A pipe fixed at 45\xB0 and welded all the way around without turning it: flat, vertical and overhead in one joint.", note: "The pipe welder's benchmark. A 6G ticket on carbon steel is the most portable welding qualification in the industry." }
  ];
  var WELD_MATERIALS_GUIDE = [
    { part: "Mild steel (A36)", job: "The default structural and fabrication steel: beams, columns, frames, trailers, racks.", note: "Cheap and forgiving, but it rusts the moment the mill scale is ground off. Primer within the day on anything that lives outside." },
    { part: "CSA G40.21 350W", job: "Canadian structural steel specified by strength rather than by ASTM grade: 350 MPa yield, used on engineered buildings and bridges.", note: "The W means weldable, but the procedure still has to be written for the grade and thickness. Do not substitute A36 on a stamped drawing." },
    { part: "Carbon steel pipe (A106 / A53)", job: "Process pipe, gas lines, steam and hydronic spools.", note: "Pressure work: the joint needs a WPS qualified to ASME IX, a welder qualified to that procedure, and ABSA involvement on registered equipment." },
    { part: "Stainless (304 / 316L)", job: "Food, sanitary, chemical, architectural and brewery work.", note: "316L for chlorides and washdown, 304 for the rest. Heat input and purge decide whether the inside of the weld is clean or sugared \u2014 and a sugared root fails a sanitary inspection." },
    { part: "Aluminum (6061 / 5052)", job: "Railings, truck bodies, boats, signs, light frames.", note: "Needs AC TIG or a push-pull spool gun, a clean stainless brush and its own dedicated abrasives: steel contamination embeds and rusts later." },
    { part: "E7018 electrode", job: "Low-hydrogen stick electrode for structural fill and cap, and for anything that has to hold under load.", note: "Low-hydrogen means it must stay dry: a rod oven at 250\u2013300\xB0F, or a sealed can opened that day. Moisture is the most common cause of porosity and cracking." },
    { part: "E6010 electrode", job: "Cellulose stick electrode for pipe roots and dirty or rusty field steel: a forceful, deep-biting arc.", note: "Fast-freeze and hard to run neatly, but it burns through mill scale and paint where a 7018 would just sit on top and leave lack of fusion." },
    { part: "ER70S-6 solid wire", job: "MIG wire for carbon steel: the default in every shop.", note: "The wire and the drive rolls have to match the diameter, and the liner has to be clean. A kinked liner gives a stuttering arc that looks like a machine fault." },
    { part: "E71T-1 flux-cored wire", job: "Gas-shielded flux-core for heavy structural steel and field work.", note: "Slag between passes has to come off completely. A trapped slag line is a planar defect and the first thing an inspector finds on a bend test." },
    { part: "TIG filler: ER80S, ER308L/316L, 4043/5356", job: "Matching filler to the base metal: chrome-moly, stainless, aluminum.", note: "The wrong filler can look perfect and crack in service. 4043 on a 6061 railing is normal; 4043 on a 5083 marine job is not." },
    { part: "Shielding gas", job: "Protects the molten puddle from the air: 75/25 argon-CO2 for steel MIG, 100% CO2 for deep penetration, 100% argon for TIG and aluminum, tri-mix for stainless.", note: "Flow rate matters as much as the mix: too little and the weld pores, too much and the arc becomes turbulent and draws in air anyway." },
    { part: "Tungsten electrodes", job: "The non-consumable electrode in TIG: 2% lanthanated for general work, ceriated for thin sheet, pure tungsten for aluminum on AC.", note: "Grind the point lengthwise, not across, and keep a dedicated grinder. A contaminated tungsten ruins the arc and the weld in one touch." },
    { part: "Abrasives and wire brushes", job: "Bevels, fit-up, spatter removal, blending toes and polishing stainless.", note: "Stainless and aluminum get their own dedicated discs and brushes, marked and kept away from carbon steel. Contamination shows up as rust blooms months later." },
    { part: "PPE: helmet, jacket, gloves, respirator", job: "Arc flash, UV, spatter, fume and hot slag.", note: "Welding fume is a known carcinogen. In a shop that means extraction at the arc; in a confined space it means supplied air, not a paper mask." }
  ];
  var WELD_JOINTS = [
    { name: "Square-groove butt", where: 'Thin plate and sheet, up to about 1/4"', note: "No bevel, just a gap. Easy to set up and easy to burn through if the gap is uneven.", code: "CSA W59" },
    { name: "Single-V groove", where: 'Plate from 1/4" to about 3/4", the everyday structural joint', note: "A 60\xB0 included angle, a root gap and a land. The bevel and the gap are what let the arc reach the root.", code: "CSA W59" },
    { name: "Double-V groove", where: 'Plate over 3/4" where both sides can be reached', note: "Halves the weld volume and controls distortion by balancing the heat on both sides.", code: "CSA W59" },
    { name: "Fillet weld (T-joint)", where: "Beam-to-column, stiffeners, brackets, most fabrication", note: "The most common weld in structural steel. Leg size and throat are specified on the drawing; a lumpy oversized fillet is not a better weld.", code: "CSA W59" },
    { name: "Lap joint", where: "Sheet, plate and repair patches", note: "Forgiving on fit-up, but the faying surface has to be clean or the weld simply bridges over rust.", code: "CSA W59" },
    { name: "Pipe root, hot, fill and cap", where: "Pressure and process piping", note: "Four passes with four different jobs: the root has to penetrate without icicles, the hot pass refines it, fill builds the wall, the cap finishes the profile.", code: "ASME IX" },
    { name: "Stud and plug welds", where: "Shear studs, doubler plates, restoring a stripped hole", note: "A stud gun and a ferrule for shear studs; a plug weld for a repair. Both are tested by bend or by hammer, not by eye.", code: "CSA W59" }
  ];
  var WELDING_RULES = [
    {
      title: "Structural welding needs a CWB-certified company, not just a good welder",
      body: "CSA W47.1 certifies the company's welding operation \u2014 its procedures, its supervision, its welders and its inspection \u2014 and the CWB audits it. Every welder on that work must be qualified by the CWB for the process and position they are using, and most qualifications are retested every two years."
    },
    {
      title: "A Red Seal certificate and a CWB ticket are two different things",
      body: "The Red Seal proves the apprenticeship was completed and the trade knowledge is there. It does not qualify anyone to weld structural or pressure work. The CWB ticket is process- and position-specific, tied to a certified employer, and expires. A job that needs both needs both."
    },
    {
      title: "Pressure welding in Alberta runs through ABSA and ASME IX",
      body: "Pressure equipment \u2014 boilers, pressure vessels, process piping \u2014 is registered with ABSA, and the welding procedure has to be qualified to ASME BPVC Section IX, with welders qualified to that procedure and records kept. A structural ticket does not carry over to a pressure joint."
    },
    {
      title: "Every production weld follows a WPS backed by a PQR",
      body: "A welding procedure specification names the process, filler, current, voltage, travel speed, preheat, interpass and joint detail. It is supported by a procedure qualification record: a test weld that was mechanically tested. Weld outside the WPS and the joint is unqualified, however good it looks."
    },
    {
      title: "Preheat and interpass temperature are part of the procedure",
      body: "Thick sections, high-carbon steels and cold Alberta days all need preheat before the arc starts, and an interpass limit so the weld does not overheat between passes. Skipping it is how a weld passes visual and cracks a week later."
    },
    {
      title: "Distortion is controlled, not hammered out afterwards",
      body: "Balance the heat, back-step the weld, clamp or fixture the part, and let it cool in restraint. A warped beam or a bowed trailer frame cannot be straightened without leaving residual stress and often a cracked weld."
    },
    {
      title: "Non-destructive testing is chosen by the code and the joint",
      body: "Visual inspection on everything; dye penetrant on surface-breaking defects; magnetic particle on ferrous welds; ultrasonic or radiographic testing on full-penetration and pressure joints. The welder does not get to choose the method, and a repaired weld usually gets re-tested."
    },
    {
      title: "Welding fume, hot work and confined spaces are the real safety risks",
      body: "Welding fume causes cancer and metal fume fever; the arc is an intense UV source that will burn skin and eyes through a shirt; and a hot work permit, a fire watch and a clear 11 metres are required before a torch or an electrode goes into an existing building. Confined-space welding needs supplied air and a standby person."
    },
    {
      title: "The drawing symbol is a contract, not a suggestion",
      body: "A weld symbol names the joint, the size, the length, the spacing, the process and whether it is all around or field-welded. Welding smaller, shorter or in the wrong place because it looks better is a non-conformance the inspector will find."
    },
    {
      title: "Aluminum has its own code and its own habits",
      body: "Aluminum structural work is certified under CSA W47.2 and welded to CSA W59.2, with its own filler selection, pre-weld cleaning and no preheat in the steel sense. It also has no fatigue limit, so a vibrating aluminum joint is designed differently from a steel one."
    }
  ];
  var WELDING_COSTS = [
    { item: "Mobile welding, base hourly rate", low: 95, high: 165, unit: "per hour, rig and consumables included" },
    { item: "Call-out / truck fee", low: 50, high: 150, unit: "flat, per visit" },
    { item: "Certified code work premium", low: 20, high: 40, unit: "added per hour (structural, pressure, food grade)" },
    { item: "Minimum charge", low: 2, high: 4, unit: "hours, nearly universal" },
    { item: "After-hours / emergency", low: 1.5, high: 2, unit: "\xD7 the base rate" },
    { item: "Shop fabrication labour", low: 85, high: 140, unit: "per hour" },
    { item: "Structural steel, fabricated and delivered", low: 2.5, high: 5.5, unit: "per lb" },
    { item: "Structural fillet weld, installed", low: 4, high: 9, unit: "per inch of weld" },
    { item: "Pressure pipe weld, installed", low: 9, high: 22, unit: "per inch of weld" },
    { item: "CWB welder qualification test", low: 175, high: 640, unit: "per plate to all four positions" },
    { item: "CWB company certification, CSA W47.1", low: 1796, high: 1796, unit: "per year, base fee 3\u20138 welders" },
    { item: "Welder wage, Alberta", low: 25.67, high: 52.89, unit: "per hour, median $38.29" }
  ];
  var WELD_FAQ = [
    { q: "Is welding a Red Seal trade?", a: "Yes. Welder has been a Red Seal trade since 1979 and is designated in all thirteen provinces and territories, NOC 72106. Alberta's apprenticeship is three periods of 1,560 hours with 240 classroom hours each, then a journeyperson certificate with an optional Red Seal endorsement." },
    { q: "Do I need a CWB ticket if I am a Red Seal welder?", a: "For structural work under CSA W47.1, yes. The CWB qualifies the individual welder for a specific process and position and certifies the employer's welding operation. A Red Seal does not replace it, and most CWB tickets are retested every two years." },
    { q: "How long does it take to become a welder in Alberta?", a: "Three years: 4,680 hours on the job and 24 weeks of classroom over three periods. Entrance is English 10-2 and Math 10-3, and the classroom is offered at eleven Alberta colleges including NAIT, SAIT, Lakeland, Keyano, Lethbridge Polytechnic and Red Deer Polytechnic." },
    { q: "Why is welding quoted by the inch or the hour instead of by the job?", a: "Because weld length, position, material and code drive the time far more than the size of the part. A flat shop fillet and a 6G stainless root can be the same length and ten times the work. Good quotes give a rate, an estimated length and the certification the job needs." },
    { q: "What is the difference between structural and pressure welding?", a: "Structural welding holds up a building and follows CSA W59 with CWB qualification. Pressure welding holds in steam, gas or liquid and follows ASME IX with ABSA registration in Alberta, procedure qualification, and non-destructive testing on the joints. The tickets, the procedures and the inspection are all separate." },
    { q: "Can you weld aluminum and stainless?", a: "Yes, with the right process and filler: AC TIG or a spool gun for aluminum, DC TIG for stainless, dedicated stainless brushes and discs, and a purge on the back of a stainless root. Contamination and heat input are what ruin both." },
    { q: "What is a 6G ticket?", a: "A pipe welded in the 45\xB0 fixed position, all the way around without turning it \u2014 flat, vertical and overhead in one joint. It is the benchmark pipe qualification and the most portable one a welder can hold." },
    { q: "Why does a weld that looks perfect still fail?", a: "Because appearance says nothing about fusion or the root. Lack of penetration, lack of fusion, trapped slag and porosity all hide under a smooth cap until a bend test, an ultrasonic scan or a radiograph finds them. That is why the procedure and the welder qualification exist." },
    { q: "What does a mobile welding call cost in Alberta?", a: "Roughly $95\u2013$165 an hour for the rig, welder and consumables, plus a $50\u2013$150 call-out, with a two to four hour minimum. Certified structural or pressure work adds $20\u2013$40 an hour, and after-hours runs 1.5 to 2 times the base rate." },
    { q: "Is welding fume actually dangerous?", a: "Yes. Welding fume is a recognised carcinogen and causes metal fume fever, and the UV arc burns eyes and skin. Shop work needs extraction at the arc, field work needs ventilation or respiratory protection, and confined spaces need supplied air and a standby person." },
    { q: "What is hardfacing?", a: "Building up a worn surface \u2014 a bucket edge, a plow blade, a crusher tooth \u2014 with a hard overlay so it wears longer than the base metal. It is a repair process, priced by the hour or the pound of overlay, and it is a big part of mobile welding in Alberta's oilfield and aggregate work." },
    { q: "Can a welder work in the cold?", a: "Yes, but the procedure changes. Steel gets brittle, preheat becomes mandatory on thick sections, and wind makes shielding gas useless outdoors. Winter field work usually means stick or self-shielded flux-core, a heated shelter and a preheat check with a temperature stick." }
  ];
  var WELD_FACTS = [
    { k: "Apprenticeship", v: "3 periods \xB7 1,560 hrs each" },
    { k: "Total on-the-job", v: "4,680 hours" },
    { k: "Classroom", v: "240 hrs (8 weeks) per period" },
    { k: "Red Seal since", v: "1979 \xB7 NOC 72106" },
    { k: "Alberta colleges", v: "11 offer the classroom" },
    { k: "Main processes", v: "SMAW \xB7 GMAW \xB7 FCAW \xB7 MCAW \xB7 GTAW \xB7 SAW" },
    { k: "Structural code", v: "CSA W59 \xB7 CWB W47.1" },
    { k: "Pressure code", v: "ASME IX \xB7 ABSA" },
    { k: "Aluminum code", v: "CSA W59.2 \xB7 CWB W47.2" },
    { k: "CWB ticket life", v: "2 years, then retest" },
    { k: "Alberta welder wage", v: "$25.67\u2013$52.89/hr \xB7 median $38.29" },
    { k: "Arc temperature", v: "About 3,600\xB0C at the arc" }
  ];
  var ALBERTA_WELDING_COMPANIES = [
    { name: "Ironbark Welding", city: "Calgary", covers: "Calgary \xB7 Foothills \xB7 Red Deer", note: "Structural fabrication, mobile repair and CWB-certified field welding. This is the portal's own shop." },
    { name: "Iron Ridge Fabrication", city: "Edmonton", covers: "Edmonton \xB7 Fort Saskatchewan \xB7 Sturgeon County", note: "Structural steel and custom skids for industrial clients, shop and field." },
    { name: "Prairie Arc Welding", city: "Red Deer", covers: "Central Alberta", note: "Mobile rigs, farm and aggregate repair, hardfacing and line boring." },
    { name: "Northgate Steel Works", city: "Edmonton", covers: "Edmonton \xB7 Grande Prairie", note: "Beams, columns and connection design for commercial buildings." },
    { name: "Bonnyville Pipe & Fabrication", city: "Bonnyville", covers: "Lakeland \xB7 Cold Lake \xB7 Lloydminster", note: "Pipe spools, pressure piping and ABSA-registered work for the oilfield." },
    { name: "Foothills Metalworks", city: "Okotoks", covers: "Calgary \xB7 High River \xB7 Brooks", note: "Architectural and ornamental: railings, gates, stairs and signage." },
    { name: "Lakeland Stainless", city: "Lloydminster", covers: "East-central Alberta \xB7 west Saskatchewan", note: "Sanitary stainless for food, brewing and dairy, TIG roots and purged pipe." },
    { name: "Chinook Aluminum & Marine", city: "Calgary", covers: "Southern Alberta", note: "Aluminum railings, truck bodies, docks and boat repair under CSA W47.2." }
  ];
  var WELD_QUALITY = [
    { factor: "Procedure and certification", weight: "Highest", detail: "The right WPS, the right CWB or ABSA qualification and the paperwork to prove it. Without this the weld does not count, however good it looks." },
    { factor: "Fit-up and preparation", weight: "High", detail: "Bevel angle, root gap, cleanliness and alignment. Most weld defects are decided before the arc starts." },
    { factor: "Weld profile and appearance", weight: "High", detail: "Even legs, consistent ripple, no undercut, no spatter, and a cap that blends into the plate instead of sitting on it." },
    { factor: "Penetration and NDT results", weight: "High", detail: "Fusion through the root, no trapped slag, and a joint that passes the test the code asks for." },
    { factor: "Distortion and dimensional control", weight: "Medium", detail: "The part comes out straight and square, within the drawing tolerance, without residual stress built in." },
    { factor: "Schedule and site conduct", weight: "Medium", detail: "Hot work permits, fire watch, fume control, cleanup and a crew that leaves the site safe and tidy." }
  ];
  var WELD_STEPS = [
    { n: 1, t: "Read the drawing and the weld symbols", d: "Joint type, size, length, process and whether the weld is all around or field-welded. Every later decision comes from this sheet." },
    { n: 2, t: "Check the procedure and the tickets", d: "Match the WPS to the material and thickness, and confirm the welder and the company hold the CWB or ABSA qualification this joint needs." },
    { n: 3, t: "Cut, bevel and fit up", d: "Plasma or saw cut, grind the bevel, set the root gap and alignment, and tack in a way that will not pull the part out of square." },
    { n: 4, t: "Clean to bare metal", d: "Mill scale, oil, paint and moisture come off the joint and 25 mm either side. Stainless and aluminum get their own dedicated abrasives." },
    { n: 5, t: "Preheat if the procedure calls for it", d: "Thick sections and cold days need preheat, checked with a temperature stick or a gauge, and an interpass limit between passes." },
    { n: 6, t: "Set the machine and the gas", d: "Amperage, voltage, wire speed and gas flow set to the procedure and the position, with the return clamp on clean metal." },
    { n: 7, t: "Weld the joint", d: "Root, hot pass, fill and cap, with the slag or spatter cleaned between passes so a defect cannot hide under the next one." },
    { n: 8, t: "Inspect and test", d: "Visual on every weld; PT, MT, UT or RT where the code requires it. A failed weld is gouged out and re-welded, not painted over." },
    { n: 9, t: "Finish, protect and mark", d: "Grind or blend the welds that show, wire-brush and prime, and stamp or tag the piece so it can be traced to the welder and the procedure." },
    { n: 10, t: "Hand over the package", d: "Drawings marked up, WPS and qualification records, NDT reports and the certification the customer's inspector will ask for." }
  ];

