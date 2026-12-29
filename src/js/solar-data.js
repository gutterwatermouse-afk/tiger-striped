  // files/js/solar-data.js
  var ALBERTA_COMPANIES = [
    { name: "Flux Renewables", city: "Calgary", covers: "Calgary, Edmonton, Cochrane, Airdrie, Okotoks, Red Deer, Lethbridge, Medicine Hat", note: "Master-electrician led, in-house crews, 180+ Alberta installs, permits and utility enrolment handled in-house." },
    { name: "Zeno Renewables", city: "Calgary", covers: "Calgary and southern Alberta", note: "Residential and commercial rooftop, battery add-ons, aggressive referral program." },
    { name: "Kuby Energy", city: "Calgary", covers: "Calgary, Airdrie, Cochrane, Okotoks", note: "Solar plus heat pumps and EV chargers, strong monitoring support." },
    { name: "Nova Renewables", city: "Calgary", covers: "Calgary and area", note: "Employee crews from survey to inspection, quote-to-live in six to eight weeks." },
    { name: "Stellar Upgrades", city: "Edmonton", covers: "Edmonton, St. Albert, Sherwood Park, Spruce Grove, Red Deer", note: "550+ Alberta systems, $2.80/W Essential package, EPCOR and Fortis interconnection work." },
    { name: "Xolar", city: "Edmonton", covers: "Edmonton, Calgary, Red Deer, Lethbridge", note: "Package pricing per kW with Growatt or SolarEdge inverters, batteries and heat pumps." },
    { name: "Greenamp Solar & Energy", city: "Nisku", covers: "26 Alberta municipalities including Edmonton, Calgary, Leduc, Beaumont", note: "Permits, applications and agreements handled for every municipality it works in." },
    { name: "Gridworks Energy Group", city: "Edmonton", covers: "Edmonton, Calgary, Red Deer, Whitecourt, western Canada", note: "100% Indigenous owned, installing since 1998, 25-year system warranty." },
    { name: "Get Energy", city: "Alberta-wide", covers: "Province-wide through installer partners", note: "Broker model, about $2.80/W on a straightforward residential roof." }
  ];
  var PANEL_NOTES = {
    Thornova: "Value line used on volume builds \u2014 500 W, black frame, 25-year product and performance warranty.",
    "Canadian Solar": "Canadian-manufactured value line, widely stocked in Alberta, strong hail and snow-load record.",
    Jinko: "Tier 1 volume line, good watts per square foot, 25-year product warranty.",
    LONGi: "Tier 1 mono line, strong low-light output through Alberta winters.",
    "Q CELLS": "Premium Tier 1, excellent degradation numbers, common on higher-end residential quotes.",
    REC: "Premium line with the best warranty on the list and the highest cost per kW."
  };
  var SCOPE_STEPS = [
    { n: 1, t: "Site survey and shading study", d: "Measure the roof planes, pitch, rafter spacing and condition, check the service panel and meter, and run a shading study for the south, west and east planes. Photograph the attic and the electrical service. Nothing is quoted before this visit." },
    { n: 2, t: "Usage review and system sizing", d: "Pull twelve months of consumption from the utility bill. Under Alberta's Micro-generation Regulation the array is sized to the home's own annual use, usually 6\u201312 kW. A 6 kW system makes roughly 7,400 kWh a year in Edmonton and about 7,700 in Calgary." },
    { n: 3, t: "Design and structural check", d: "Lay out the array module by module, confirm snow load and wind uplift for the roof, choose the panel line and inverter, and produce the stamped electrical drawing and the roof attachment plan." },
    { n: 4, t: "Building and electrical permits", d: "Apply to the municipality for the building and electrical permits and, where required, the development permit. The stamped drawings, load calculations and equipment cut sheets go in with the application." },
    { n: 5, t: "Utility micro-generation application", d: "File the micro-generation application with the wires owner \u2014 ENMAX in Calgary, EPCOR in Edmonton, FortisAlberta, ATCO or a rural co-op. This is the step that authorises the bi-directional meter and the export credit." },
    { n: 6, t: "Material order and delivery", d: "Panels, inverter, optimizers, rail, flashing, PV wire, conduit, rapid shutdown devices, disconnect, monitoring gateway and labels are ordered to the approved design and delivered to site the day before the install." },
    { n: 7, t: "Roof protection and layout", d: "Protect the roof and landscaping, mark the array on the deck to the drawing, verify the rafter layout, and stage the rail and modules on the roof." },
    { n: 8, t: "Racking, mounts and flashing", d: "Set the roof mounts into the rafters, flash every penetration, then build the rail grid to the layout. Flashing is the part that decides whether the roof stays watertight for the next 30 years." },
    { n: 9, t: "Panels and module electronics", d: "Set the modules, clamp them to the rail with mid and end clamps, and fit the DC optimizers or rapid shutdown devices at each module." },
    { n: 10, t: "DC and AC wiring", d: "Run PV wire in conduit, land the strings in the inverter, install the AC disconnect beside the meter, label every conductor, and torque every termination to the manufacturer spec." },
    { n: 11, t: "Inspection and utility sign-off", d: "Municipal and electrical inspection of the array, the wiring and the labelling, then the utility inspection and the meter swap to a bi-directional meter. The system cannot be energised before this." },
    { n: 12, t: "Commissioning, monitoring and handover", d: "Energise the system, verify string voltages and production against the design, pair the monitoring gateway, walk the homeowner through the app, and hand over the permits, the warranty package and the monitoring login." }
  ];

