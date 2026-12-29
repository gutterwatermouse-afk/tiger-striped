  // files/js/views/sales.js
  var DIFFICULTY = 65;
  var START_ODDS = 55;
  var MIN_ODDS = 30;
  var MAX_ODDS = 85;
  var TONE_DELTA = { strong: 9, ok: 1, weak: -13 };
  var CUSTOMERS = [
    ["K. Sutherland", "374 Webber Greens Dr", "Spruce Grove"],
    ["M. Ross", "148 Maple Ave", "Calgary"],
    ["J. Cardinal", "22 Laurier Pl", "Edmonton"],
    ["D. Whitfield", "88 Riverbend Rd", "Edmonton"],
    ["A. Nguyen", "6113 50 Ave", "Red Deer"],
    ["T. Boucher", "905 12 St S", "Lethbridge"],
    ["S. Patel", "118 Sandstone Dr", "Fort McMurray"],
    ["R. MacLeod", "47 Pinnacle Way", "Grande Prairie"],
    ["L. Fowler", "2030 8 Ave SE", "Medicine Hat"],
    ["C. Bergeron", "76 Norglen Cres", "Airdrie"]
  ];
  var INTRO = {
    Roofing: "We had hail last July and the north slope is missing shingles. We have two other quotes already \u2014 one is quite a bit cheaper than yours.",
    Siding: "The vinyl on the west wall is cracking and the colour has gone chalky. We want the whole house done, soffit and fascia included.",
    "Masonry stone": "We want the front of the house in stone. The budget is tight and the other mason said he can do it for less.",
    "Solar PV": "We are thinking about solar on the south roof. Another company quoted us $2.10 a watt and said the payback is five years. Can you beat it?",
    "Heating & cooling": "Our furnace is twenty-two years old and the AC quit in July. One company quoted a 100,000 BTU furnace and said bigger is better. What would you put in?",
    Electrical: "We bought an EV and the first electrician said we need a full 200 amp service upgrade before he would even quote the charger. The panel is a 1990s Square D and there is space left. Is that right?",
    Plumbing: "The house still has grey Poly-B and one fitting let go last month. One plumber said he can crimp the split and leave the rest, another wants to repipe the whole house. We have no idea which one is right.",
    Steamfitting: "Our boiler is from the 1980s and one radiator never heats. The last company said we should rip it all out and put in a furnace. We like the radiators \u2014 is that really necessary?",
    Carpentry: "We are building a 2,400 sq ft house and the framer\u2019s quote is one number with no takeaway. Another crew said they can frame it for $18 a square foot. We cannot tell whether that is a real price or a warning.",
    Drywall: "Our basement is framed and we have three drywall quotes that differ by six thousand dollars, and every one of them just says \u201Cdrywall\u201D. One guy says he can start Monday.",
    Welding: "We need a steel mezzanine welded up in our shop and one guy quoted us by the hour with no number, another gave us a flat price with no drawings. How is this supposed to work?",
    "Windows & doors": "Our windows are original to the house and two of them fog up between the panes. One company quoted a straight replacement, another said we need new openings and a permit. What do we actually need?",
    Eavestrough: "Our gutters overflow at the corners and the fascia is getting soft. One company wants to replace the whole run, another just wants to clean them. What should we look at first?",
    Painting: "We want the exterior repainted and one quote is half the price of the other. Both say two coats. What is the difference in the prep?",
    Insulation: "Our attic is cold and the snow melts off the roof edge. One contractor says just blow in more insulation, another says we need air sealing first. Which is right?",
    Concrete: "We need a new driveway pad and patio. One quote is for a 4-inch slab, another for 6 inches with rebar. Why the difference, and how do we compare them?"
  };
  var SCRIPTS = {
    Roofing: [
      {
        q: "Your quote is about $4,000 more than the other company. Why should I pay that?",
        choices: [
          { tone: "strong", text: "The other quote is probably re-nailing over the old shingles. Ours is a full tear-off to the deck, ice-and-water at the eaves, synthetic underlay, six-nail Class 4 shingles, new vents and flashing, and a screened partner crew with its own WCB coverage and insurance. I can walk you line by line.", reaction: "Okay \u2014 that explains where the money goes." },
          { tone: "ok", text: "We use better shingles and a fuller scope than most.", reaction: "Mm-hmm. The other guy said his shingles were fine too." },
          { tone: "weak", text: "You get what you pay for. Cheap roofs are cheap for a reason.", reaction: "That is not really an answer. I am not paying more for a slogan." }
        ]
      },
      {
        q: "How long will my roof take, and what happens if it rains halfway through?",
        choices: [
          { tone: "strong", text: "A bungalow like yours is one to two days. We dry in every day before we leave \u2014 no open deck overnight \u2014 and we watch the forecast; if the rain arrives early we tarp and come back. No surprises on the invoice.", reaction: "Good. I cannot have water coming through the ceiling." },
          { tone: "ok", text: "Usually a couple of days, weather permitting.", reaction: "And if it is not permitting?" },
          { tone: "weak", text: "As long as it takes. Weather is weather.", reaction: "That is exactly what I was afraid of." }
        ]
      },
      {
        q: "Will your own crew be on my roof, or is this subcontracted out?",
        choices: [
          { tone: "strong", text: "Tiger Striped\u2019s carefully selected partners are independent subcontractors with their own WCB coverage, same foreman start to finish. I will send the certificate of insurance and the WCB clearance before we start, and you can meet the foreman the morning we arrive.", reaction: "That is what I wanted to hear." },
          { tone: "ok", text: "Carefully selected partner subcontractors do the work, with the same foreman on your job.", reaction: "I would rather know who is on the roof." },
          { tone: "weak", text: "We hire whoever is available that week.", reaction: "No. I am not having strangers on my roof." }
        ]
      },
      {
        q: "What happens if it leaks after you are finished?",
        choices: [
          { tone: "strong", text: "You get the 30-year workmanship warranty. That is in the contract, not a promise on the phone.", reaction: "Put that in writing and I am listening." },
          { tone: "ok", text: "We stand behind our work for a year.", reaction: "A year is not very long for a roof." },
          { tone: "weak", text: "It will not leak. We have been doing this for twenty years.", reaction: "Everyone says that until it rains." }
        ]
      },
      {
        q: "Can you get it done before the snow? I am worried about ice dams this winter.",
        choices: [
          { tone: "strong", text: "Yes \u2014 we hold a two-week window for you. Ice-and-water shield six feet up the eave, balanced intake and exhaust ventilation, and if we cannot dry in before a storm we do not start. That is how ice dams get avoided.", reaction: "Alright, that sounds like a plan." },
          { tone: "ok", text: "We will try to fit you in before the weather turns.", reaction: "Try is not a date." },
          { tone: "weak", text: "We are booked solid. It might be spring.", reaction: "Then I will go with someone who can do it now." }
        ]
      },
      {
        q: "Who pulls the permit, and what happens if the inspection fails?",
        choices: [
          { tone: "strong", text: "We pull the building permit in our name and pay for it, and the inspection is booked by us. If the inspector finds anything, we fix it at our cost and re-book \u2014 you never see a failed inspection or a second invoice for it.", reaction: "Good, because I do not want to be the one chasing the city." },
          { tone: "ok", text: "We take care of the permit and the inspection normally goes fine.", reaction: "Normally is doing a lot of work in that sentence." },
          { tone: "weak", text: "Most roofs here do not need a permit.", reaction: "My neighbour needed one. I am not risking that." }
        ]
      },
      {
        q: "What shingle are you actually putting on, and why that one?",
        choices: [
          { tone: "strong", text: "A Class 4 impact-rated laminate \u2014 the brand and line are written on the quote, not left open. On Alberta hail, Class 4 is worth the small premium and some insurers discount for it. I will leave the manufacturer spec sheet and the colour sample with you.", reaction: "That is the first straight answer I have had on the shingle." },
          { tone: "ok", text: "A good architectural shingle, whichever line is in stock that week.", reaction: "So I might get a different roof than my neighbour paid for?" },
          { tone: "weak", text: "Shingles are shingles. They all come from the same plants.", reaction: "Then why is your price different from the other guy?" }
        ]
      },
      {
        q: "How much do you want up front, and when is the rest due?",
        choices: [
          { tone: "strong", text: "You approve the quote and the work order goes to the partner auction. The winning partner is awarded, you sign the measured customer agreement, the invoice is issued, and the full price goes into escrow. Tiger Striped can draw only the exact paid material invoice while the work runs, and the balance releases only after both you and Tiger Striped accept the finished work and the supplier invoice is paid. No separate deposit, and no money is released for work that is not done.", reaction: "That is fair. I have been burned by paying everything up front before." },
          { tone: "ok", text: "The full invoice into escrow after the auction, and the balance released when we are done.", reaction: "How does the escrow work? That is the part I need to know." },
          { tone: "weak", text: "Half up front, and we will sort the rest out as we go.", reaction: "As we go is exactly what I am afraid of." }
        ]
      },
      {
        q: "Will there be nails in my lawn and my neighbour\u2019s yard?",
        choices: [
          { tone: "strong", text: "Tarps under the work area, magnet sweeps twice a day, and a final pass over your lawn and the neighbour\u2019s side before we leave. Any stray nail we find, we pick up \u2014 and we tell the neighbour we were there.", reaction: "Good. My dog is in that yard all day." },
          { tone: "ok", text: "We try to keep it tidy and sweep at the end.", reaction: "Try is what worries me." },
          { tone: "weak", text: "You cannot roof a house without losing a few nails.", reaction: "In my lawn you can." }
        ]
      },
      {
        q: "What happens if it leaks in year three?",
        choices: [
          { tone: "strong", text: "You call Tiger Striped, not the crew. You get the 30-year workmanship warranty. The partner who installed it does not get to disappear.", reaction: "That is why I wanted a company, not a truck." },
          { tone: "ok", text: "It is covered. Give us a call and we will send someone.", reaction: "Who is someone, and when?" },
          { tone: "weak", text: "It should not leak. We do good work.", reaction: "Should is not a warranty." }
        ]
      }
    ],
    Siding: [
      {
        q: "The other quote is cheaper per square. Why is yours higher?",
        choices: [
          { tone: "strong", text: 'Their price is likely .040" vinyl nailed over the old siding. Ours is .046" panel, foam backer, new house wrap, new J-channel, wrapped corners and full tear-off of the old material. I will show you the two samples side by side.', reaction: "When you put it that way, I can feel the difference." },
          { tone: "ok", text: "We use a thicker panel and better trim.", reaction: "The other guy said the same thing about his." },
          { tone: "weak", text: "Cheaper guys cut corners. That is all there is to it.", reaction: "That is not a real comparison." }
        ]
      },
      {
        q: "Will you cover my plants and clean up the nails? I have a dog and two kids.",
        choices: [
          { tone: "strong", text: "Plants get moved or covered, the ground gets tarps, and we magnet-sweep twice a day plus a final walkthrough with you. Debris leaves the same day \u2014 nothing sits on your lawn overnight.", reaction: "Good, because nails in the grass are my nightmare." },
          { tone: "ok", text: "We clean up as we go and do a sweep at the end.", reaction: "I will be checking." },
          { tone: "weak", text: "Some mess is normal on a job this size.", reaction: "Not in my yard it is not." }
        ]
      },
      {
        q: "What stops moisture from getting trapped behind the new siding?",
        choices: [
          { tone: "strong", text: "House wrap over the sheathing, every opening flashed, foam backer for a drainage gap, and vented starter at the bottom so water can get out. If we open a wall and find rot, we show you photos and price the repair before touching it.", reaction: "That is more detail than either other quote gave me." },
          { tone: "ok", text: "We wrap the house before we install. It is standard practice.", reaction: "Standard is fine, I suppose." },
          { tone: "weak", text: "Vinyl breathes. You do not need to worry about it.", reaction: "That is not what the moisture guy at work told me." }
        ]
      },
      {
        q: "How do I know the colour will not fade in five years?",
        choices: [
          { tone: "strong", text: "The panel has a UV-stabilized capstock built for Alberta sun. I will leave the product sheet and three local addresses where you can look at our work from four years ago.", reaction: "Seeing an older install would settle it for me." },
          { tone: "ok", text: "The colour is part of the product spec. It is a good panel.", reaction: "I would like to see that in writing." },
          { tone: "weak", text: "All vinyl fades a little. That is normal.", reaction: "Then why would I pay your price for it?" }
        ]
      },
      {
        q: "Can you match the soffit and fascia and finish before winter?",
        choices: [
          { tone: "strong", text: "We measure and order the soffit, fascia and eavestrough in the same run so the colour matches. Two-week install window, sealed with cold-weather sealant, and the dates are locked once you approve.", reaction: "Perfect. Let us get the dates locked." },
          { tone: "ok", text: "We should be able to match it and get there in a few weeks.", reaction: "A few weeks is vague, but okay." },
          { tone: "weak", text: "Matching is hard. We will use whatever is in stock.", reaction: "So my house will have three colours on it?" }
        ]
      },
      {
        q: "Do you pull a permit for siding, and who inspects the work?",
        choices: [
          { tone: "strong", text: "Where the code requires it, we pull the permit and the inspection is ours to pass. We also do our own framing and flashing check before the panel goes on, photographed, so there is a record behind the wall.", reaction: "I like that there is a record." },
          { tone: "ok", text: "We handle the permit if the city asks for one.", reaction: "If the city asks? Who decides that?" },
          { tone: "weak", text: "Siding does not need permits. It is just cladding.", reaction: "That is not what the city told my brother." }
        ]
      },
      {
        q: "Can you install in cold weather, or am I waiting until spring?",
        choices: [
          { tone: "strong", text: "Vinyl panels are fine down to about minus 20 if they are stored warm and cut indoors \u2014 we keep the material in the heated trailer and only bring out what we are hanging. Sealants are cold-weather rated. If it drops below the limit we stop rather than crack panels.", reaction: "Then I would rather book it now." },
          { tone: "ok", text: "We can usually work through most of the winter.", reaction: "Usually is not a guarantee." },
          { tone: "weak", text: "Cold weather siding cracks. You should wait for May.", reaction: "Then say that in the quote instead of promising a date." }
        ]
      },
      {
        q: "How does the escrow payment work, and when is the balance released?",
        choices: [
          { tone: "strong", text: "After the auction is awarded, you sign the measured agreement, the invoice is issued, and the full invoice goes into escrow. Tiger Striped can draw only the exact paid material invoice while the work runs, and the balance releases only after both you and Tiger Striped accept the finished work and the supplier invoice is paid. It is written in the contract with the dates, and there is no release for work that is not installed.", reaction: "That is how it should be." },
          { tone: "ok", text: "The full invoice into escrow after the auction, and the balance at the end.", reaction: "What percentage is held back?" },
          { tone: "weak", text: "Full payment before we start is easiest for us.", reaction: "Not a chance. I pay for work, not promises." }
        ]
      },
      {
        q: "Who is on my walls \u2014 your crew or a subcontractor?",
        choices: [
          { tone: "strong", text: "Tiger Striped awards the work to a screened partner contractor through its auction. That partner is an independent subcontractor with its own WCB coverage and insurance, and the same crew lead runs your job from tear-off to the last piece of trim. Tiger Striped holds the contract and the 30-year workmanship warranty.", reaction: "That is what I wanted to hear." },
          { tone: "ok", text: "Mostly our crew, sometimes a sub if we are behind.", reaction: "I would rather know who is here." },
          { tone: "weak", text: "Whoever is available. The work is the same.", reaction: "It is not the same if they are not insured." }
        ]
      },
      {
        q: "What happens in ten years if the colour fades or a panel cracks?",
        choices: [
          { tone: "strong", text: "The panel is made for Alberta freeze-thaw and impact. 30-year workmanship warranty. If a panel cracks we replace it and match the run, not patch it with whatever is on the truck.", reaction: "Ten years is when the cheap jobs start showing." },
          { tone: "ok", text: "It is a good panel. Send us photos and we will look.", reaction: "Look, or fix?" },
          { tone: "weak", text: "Vinyl fades. That is normal for the product.", reaction: "Then why would I pay your price for it?" }
        ]
      }
    ],
    Electrical: [
      {
        q: "The last electrician said I need a full service upgrade before he will quote my EV charger. Do I?",
        choices: [
          { tone: "strong", text: "Maybe, but it is a calculation, not a guess. We do a CEC 8-200 load calculation on the house first. If the service has capacity, the charger goes on its own 60 A circuit. If it does not, an EVEMS lets the charger share the load and throttle when the house is near its limit \u2014 usually far cheaper than a service upgrade. I will show you the numbers before you decide.", reaction: 'That is the first answer that was not just "you need a new panel".' },
          { tone: "ok", text: "We can usually avoid the upgrade with a load management device.", reaction: "Usually? What decides it?" },
          { tone: "weak", text: "You will need the upgrade. It is the only safe way.", reaction: "Safe according to what? The panel has space." }
        ]
      },
      {
        q: "Why is your rewire quote higher than the other one?",
        choices: [
          { tone: "strong", text: "Because of what is in it: a 200 A service and panel, copper branch cable to every device, AFCI breakers on the living areas, GFCI in the wet areas, tamper-resistant receptacles, interconnected smoke and CO, the permit and both inspections. The cheaper quote is usually a panel swap with the old circuits moved over. I will put the two side by side and show you the difference line by line.", reaction: "Good. I want to see what I am actually buying." },
          { tone: "ok", text: "We use better materials and pull the permit ourselves.", reaction: "The other guy said he pulls permits too." },
          { tone: "weak", text: "Electrical is expensive right now.", reaction: "That is not an explanation, that is an excuse." }
        ]
      },
      {
        q: "The house has aluminum wiring. Is that a full rewire or can it be fixed?",
        choices: [
          { tone: "strong", text: "It can often be made safe without a rewire. The danger is at the connections, so we re-terminate with approved CO/ALR devices or copper pigtails using the correct connectors, torqued to spec, and we inspect every device and junction. If the inspection finds damaged conductors or heat, that circuit gets replaced. I will show you what we find before we cover anything up.", reaction: 'That is a much better answer than "it all has to come out".' },
          { tone: "ok", text: "We use special connectors on the aluminum and that solves it.", reaction: "Which connectors, and who inspects the work?" },
          { tone: "weak", text: "Aluminum is dangerous. It all has to be replaced.", reaction: "That sounds like a sales pitch, not a diagnosis." }
        ]
      },
      {
        q: "Do I need a permit to finish my basement?",
        choices: [
          { tone: "strong", text: "Yes \u2014 new circuits, devices and a panel change all need an electrical permit, and the rough-in has to be inspected before the drywall closes. We pull it under our master electrician before we start, book the rough-in, and the final inspection closes it. If a contractor tells you a basement finish does not need a permit, that is the first red flag.", reaction: "Good, because I do not want surprises at resale." },
          { tone: "ok", text: "We pull a permit for the electrical part of the job.", reaction: "Who signs it, and when is the inspection?" },
          { tone: "weak", text: "For a basement, a permit is usually not necessary.", reaction: "Usually? That is my insurance on the line." }
        ]
      },
      {
        q: "How do I know the panel work was done properly?",
        choices: [
          { tone: "strong", text: "You get the permit number and the inspection record, a panel directory that matches every breaker, the AFCI and GFCI devices tested in front of you, and the bonding checked at the water line, gas line and ground rods. The neutral and ground are separated at the panel with the bonding screw in place. All of that is photographed before the cover goes back on.", reaction: "That is the paperwork I want to see." },
          { tone: "ok", text: "It is inspected by the city and we label everything.", reaction: "Labelled how \u2014 typed or pencil?" },
          { tone: "weak", text: "Our electricians have been doing this for years.", reaction: "So did the one who left the panel unlabelled." }
        ]
      },
      {
        q: "The other quote is $3,000 cheaper. Why should I pay yours?",
        choices: [
          { tone: "strong", text: "A cheaper electrical quote usually leaves out the permit, the inspection, the AFCI protection or the patching. Ours includes all four, a real load calculation behind the service size, and the 30-year workmanship warranty. I will sit down with both quotes and show you exactly what is missing from theirs.", reaction: "All right. Show me the two quotes together." },
          { tone: "ok", text: "We are licensed and insured and we stand behind the work.", reaction: "So is he, supposedly. What is different?" },
          { tone: "weak", text: "Cheap electrical work is dangerous.", reaction: "That is a scare tactic, not a quote." }
        ]
      }
    ],
    Plumbing: [
      {
        q: "One plumber says replace the split fitting, the other says repipe the whole house. Which is right?",
        choices: [
          { tone: "strong", text: "Poly-B fails at the fittings, and the fittings you can see are the minority. A crimp repair fixes one joint and leaves forty more in the ceilings. I will show you the pipe, tell you what a repipe costs per fixture, and be straight that it is the only durable fix. If the budget is not there this month, I will tell you which runs are most at risk rather than pretend a patch is a solution.", reaction: "That is the honest answer the other two would not give me." },
          { tone: "ok", text: "A repair will hold for now, but a repipe is the better long-term answer.", reaction: 'How long is "for now", and what happens when it lets go?' },
          { tone: "weak", text: "Poly-B is fine if it is not leaking.", reaction: "It was not leaking last month either, until it was." }
        ]
      },
      {
        q: "Should I put in a tank or go tankless?",
        choices: [
          { tone: "strong", text: "It depends on the house. A like-for-like 50 gallon gas tank is about $2,100 installed and a few hours of work. Tankless is $3,500 to $6,500 because it usually needs new stainless venting and a bigger gas line, and it needs descaling once a year on Alberta water. Over twelve years the gap narrows, but if you want the smallest upfront number, the tank wins. I will price both so you can see it.", reaction: "Good \u2014 I would rather see both numbers than be sold the expensive one." },
          { tone: "ok", text: "Tankless is more efficient and lasts longer.", reaction: "Longer than what, and at what install cost?" },
          { tone: "weak", text: "Tankless is the modern choice. Everyone is doing it.", reaction: "That is not a reason to spend six thousand dollars." }
        ]
      },
      {
        q: "Do I need a permit to change a water heater?",
        choices: [
          { tone: "strong", text: "Yes. It is a plumbing appliance with a TPR valve, venting and a gas connection, so it needs a plumbing permit pulled by a licensed contractor, and the installation gets inspected. The permit is a small line on the invoice and the inspection is what catches a vent that is not drafting or a TPR piped wrong.", reaction: "Nobody else mentioned a permit at all." },
          { tone: "ok", text: "We pull the permit and it is included in the price.", reaction: "Included \u2014 so it is not an extra later?" },
          { tone: "weak", text: "For a straight swap, a permit is not really needed.", reaction: "Then who checks the venting?" }
        ]
      },
      {
        q: "Why is there a small tank hanging off my water heater, and is it necessary?",
        choices: [
          { tone: "strong", text: "That is a thermal expansion tank. When a backflow preventer or check valve closes the system, heated water has nowhere to go, so the pressure climbs and the TPR weeps or the tank stresses. It is required on a closed system \u2014 it is not an upsell. If yours is waterlogged or missing, it gets replaced with the heater.", reaction: "I always wondered if that was an add-on they invented." },
          { tone: "ok", text: "It absorbs expansion and we fit one on a closed system.", reaction: "How do I know if mine is closed?" },
          { tone: "weak", text: "It is optional. Some plumbers fit them, some do not.", reaction: "So which is correct?" }
        ]
      },
      {
        q: "Will a repipe wreck my house?",
        choices: [
          { tone: "strong", text: "A repipe means opening some walls, and how many depends on the house. The quote says how many access points we expect, who patches and paints, and what happens if a run cannot be fished. We protect floors and cabinets, drain the system first, and pressure test before anything is closed. You will have patches to paint \u2014 but you will not have Poly-B in the ceiling.", reaction: "That is the first straight answer I have had about the mess." },
          { tone: "ok", text: "There will be some patching, but we keep it to a minimum.", reaction: "Minimum meaning how many holes?" },
          { tone: "weak", text: "It is not that bad. We do it all the time.", reaction: "That is my ceiling you are talking about." }
        ]
      },
      {
        q: "The other quote is $2,500 cheaper. Why should I pay yours?",
        choices: [
          { tone: "strong", text: "A cheaper plumbing quote usually leaves out the permit, the inspection, the water heater pan and expansion tank, the patching, or the drain work that gets found once the wall is open. Ours lists all of it, including what we will do if the drain is worse than the camera showed. I will put the two quotes side by side and point at the missing lines.", reaction: "All right \u2014 show me what is missing from his." },
          { tone: "ok", text: "We are licensed, insured and we pull the permit.", reaction: "He says the same thing. What else?" },
          { tone: "weak", text: "You get what you pay for with plumbing.", reaction: "That is a slogan, not a quote." }
        ]
      }
    ],
    Steamfitting: [
      {
        q: "The last company said rip out the radiators and put in a furnace. Do we have to?",
        choices: [
          { tone: "strong", text: "No. If the distribution is in good shape, a condensing boiler on the existing radiators is usually the cheaper and more comfortable answer \u2014 no ducts, no dust, no cold-air returns to find room for. I would survey the radiators and the pipe first. If the pipes are sludged or the radiators are undersized, I will tell you that too, but a furnace is a different system, not an upgrade.", reaction: "That is the answer I was hoping for, but I wanted to hear the reason." },
          { tone: "ok", text: "You can keep the radiators and just replace the boiler in most cases.", reaction: "Most cases? What would make ours different?" },
          { tone: "weak", text: "Radiators are old technology. A furnace is better.", reaction: "Better for who \u2014 me or your install price?" }
        ]
      },
      {
        q: "The pipes bang when the heat comes on. Do I need a new boiler?",
        choices: [
          { tone: "strong", text: "Probably not. Banging in a steam system is water hammer \u2014 condensate sitting in the pipe, a failed trap, a sagging main with the wrong pitch or a blocked vent. That is a piping and venting repair, not a boiler. I will check the traps, the main vents and the pitch before anybody quotes you a boiler.", reaction: "Good, because two companies went straight to a new boiler." },
          { tone: "ok", text: "We would look at the vents and traps first, then decide about the boiler.", reaction: "And if it is not the vents?" },
          { tone: "weak", text: "Banging usually means the boiler is on its way out.", reaction: "Usually? That sounds like a guess with a price tag." }
        ]
      },
      {
        q: "Why does a boiler cost more than a furnace?",
        choices: [
          { tone: "strong", text: "Because it is a different scope. A furnace is a box in a duct system. A boiler job is the boiler, the near-boiler piping, the pumps, the expansion and air separation, the zone controls, the venting, the gas line, the ABSA registration and inspection, and the commissioning with combustion analysis. I will show you the breakdown line by line so you can see where the money goes.", reaction: "All right, I want to see the breakdown." },
          { tone: "ok", text: "Boilers are more efficient and last longer, so they cost more.", reaction: "That is still not a breakdown." },
          { tone: "weak", text: "That is just what boilers cost.", reaction: "Then I will get another quote." }
        ]
      },
      {
        q: "Does a boiler need a permit?",
        choices: [
          { tone: "strong", text: "Yes, three things: a mechanical permit, a gas permit for the connection and venting, and ABSA registration with a certificate of inspection before the boiler is operated. Since July 2023 it also has to be a condensing boiler. Any quote that does not carry those is either cutting a corner or planning to leave you with an uninspected appliance.", reaction: "Nobody has mentioned ABSA to me at all." },
          { tone: "ok", text: "We pull the mechanical and gas permits and register it with ABSA.", reaction: "And who inspects it?" },
          { tone: "weak", text: "For a replacement, the permit is usually handled by the wholesaler.", reaction: "Handled how? Is there a certificate?" }
        ]
      },
      {
        q: "Should I get a combi boiler or a boiler and a separate tank?",
        choices: [
          { tone: "strong", text: "A combi gives you heat and hot water from one box and frees the floor space, but the hot water output is finite \u2014 a big tub and two showers at once can outrun it. A boiler with an indirect tank costs a little more and never runs out. I will size both against your bathrooms and tell you which one I would put in my own house.", reaction: "That is the first time anyone has asked how many bathrooms we have." },
          { tone: "ok", text: "A combi is more compact; a tank gives more hot water.", reaction: "How much more, in real terms?" },
          { tone: "weak", text: "Combi is the modern choice.", reaction: "Modern is not a number." }
        ]
      },
      {
        q: "The other quote is $3,000 cheaper. Why should I pay yours?",
        choices: [
          { tone: "strong", text: "A cheaper boiler quote usually leaves out the ABSA registration, the near-boiler piping, the dirt filter and air separator, the expansion tank, the gas permit or the commissioning. Those are exactly the parts that decide whether the boiler lasts and whether it is legal to run. I will put both quotes side by side and point at the missing lines.", reaction: "Show me. I would rather pay once." },
          { tone: "ok", text: "We include the permits and the commissioning in the price.", reaction: "Does the other guy?" },
          { tone: "weak", text: "You get what you pay for with boilers.", reaction: "That is not a quote, that is a shrug." }
        ]
      }
    ],
    "Heating & cooling": [
      {
        q: "The other company quoted a 100,000 BTU furnace for our 1,900 sq ft house and said bigger is better. Why would you size it smaller?",
        choices: [
          { tone: "strong", text: "Bigger is the most common mistake in this trade. We do a room-by-room heat loss to CSA F280 at -30 \xB0C, and your house comes out around 66,000 BTU. Alberta code expects the furnace to cover the loss without going over 130%, so an 80,000 BTU two-stage unit runs long and gentle instead of blasting and shutting off. That is the difference between a warm house and a house that feels cold at the far end.", reaction: "Nobody has measured anything. That already tells me something." },
          { tone: "ok", text: "We size it properly rather than guessing from the square footage.", reaction: "And what does properly mean in numbers?" },
          { tone: "weak", text: "Bigger furnaces cost more to run, so we go smaller.", reaction: "That is not a calculation, that is a preference." }
        ]
      },
      {
        q: "Do I really need all this ductwork? The old furnace worked with the ducts we have.",
        choices: [
          { tone: "strong", text: "The old furnace was probably moving less air than the new one is rated for. We measure static pressure and the return path; if the trunk is undersized or the returns are starved, the new system will not deliver its efficiency and the far bedrooms stay cold. New plenum, trunk, takeoffs and boots, all sealed with mastic to SMACNA leakage class, is what makes the equipment perform.", reaction: "So the ducts are part of the system, not an add-on." },
          { tone: "ok", text: "We replace what is crushed or leaking and keep the rest.", reaction: "How do you know which is which?" },
          { tone: "weak", text: "The old ducts are fine, we just hook up the new furnace.", reaction: "Then why did you quote me for sheet metal?" }
        ]
      },
      {
        q: "Will a heat pump actually heat the house when it is -30 \xB0C?",
        choices: [
          { tone: "strong", text: "A cold-climate unit like the Mitsubishi Zuba-Central is rated to -30 \xB0C and holds capacity well below -20. We design it as dual fuel: the heat pump carries the shoulder seasons and the furnace takes over at the balance point we calculate for your house. You get the cooling in summer from the same outdoor unit, and the gas bill drops in spring and fall.", reaction: "That is the first straight answer I have had on heat pumps." },
          { tone: "ok", text: "It works with a backup, so you are never without heat.", reaction: "What is the backup, and when does it kick in?" },
          { tone: "weak", text: "Heat pumps are not really made for Alberta winters.", reaction: "Then why are you quoting me one?" }
        ]
      },
      {
        q: "What is included in the price, and what will show up as an extra later?",
        choices: [
          { tone: "strong", text: "One number: furnace or heat pump, matched coil, condenser, thermostat, line set, venting, gas piping, electrical, the sheet metal, the gas and electrical permits and the commissioning sheet. The only variables are a failed heat exchanger discovery or an electrical service that will not carry the load, and we tell you before we touch either.", reaction: "Good. I have been burned by extras before." },
          { tone: "ok", text: "Everything is in the quote, more or less.", reaction: "More or less is what worries me." },
          { tone: "weak", text: "There may be some extras once we open it up.", reaction: "Then the price is not the price." }
        ]
      },
      {
        q: "How do I know the install was done right, not just that it runs?",
        choices: [
          { tone: "strong", text: "You get the commissioning numbers: gas manifold pressure, temperature rise against the nameplate, static pressure cold and hot, airflow at every register, and the refrigerant charge verified by superheat or subcooling. They go on a sticker on the furnace and a sheet in your file, and the gas and electrical inspections close the permits.", reaction: "That is a real handover, not a wave from the truck." },
          { tone: "ok", text: "We test it and make sure everything works before we leave.", reaction: "Tested how? With what numbers?" },
          { tone: "weak", text: "Our guys have been doing this a long time.", reaction: "So has the guy who installed the last one." }
        ]
      },
      {
        q: "The other quote is $2,300 cheaper. Why should I pay yours?",
        choices: [
          { tone: "strong", text: "A cheaper quote usually leaves out the permits, the sheet metal, the electrical or the commissioning. Ours includes all four, the furnace is sized to a real heat loss instead of a guess, and the 30-year workmanship warranty. I will sit with you and put the two quotes side by side, line by line.", reaction: "All right. Bring both and show me." },
          { tone: "ok", text: "We use better equipment and stand behind the work.", reaction: "Everyone says that. Show me the difference." },
          { tone: "weak", text: "You get what you pay for.", reaction: "That is not a reason. That is a bumper sticker." }
        ]
      }
    ],
    "Solar PV": [
      {
        q: "The other company quoted $2.10 a watt and said five-year payback. Why is yours higher?",
        choices: [
          { tone: "strong", text: "At $2.10 a watt something is being left out \u2014 usually the permit package, the utility interconnection or the racking flashing. Our price is fully installed: panels, inverter, optimizers, racking, permits, micro-generation application and commissioning. Real Alberta payback is 8 to 11 years at today's export credit, and I will show you the production model before you sign.", reaction: "Show me the model and I will compare apples to apples." },
          { tone: "ok", text: "Prices vary by panel and inverter, but we are competitive.", reaction: "Everyone says that. What is actually in yours?" },
          { tone: "weak", text: "Solar is expensive. The other guy is probably cutting corners.", reaction: "That is not an answer, that is a guess." }
        ]
      },
      {
        q: "What happens with the permits and the utility? Do I have to chase any of that?",
        choices: [
          { tone: "strong", text: "No. We pull the building and electrical permits, file the micro-generation application with your wires owner, book the inspections and swap the bi-directional meter. Quote to live system is six to eight weeks, and you get one number to call.", reaction: "That is the part I was dreading. Good." },
          { tone: "ok", text: "We handle most of the paperwork for you.", reaction: "Most? Which part is mine?" },
          { tone: "weak", text: "You will need to call your utility yourself once it is installed.", reaction: "Then what am I paying you for?" }
        ]
      },
      {
        q: "Does this actually work in an Alberta winter, and what about hail?",
        choices: [
          { tone: "strong", text: "Calgary gets about 1,290 kWh per installed kW a year and Edmonton about 1,240 \u2014 more than Toronto. Snow slides off black panels on a pitched roof, and we mount to the rafters with flashed penetrations so the roof stays watertight. The panels are hail-tested to 25 mm at 23 m/s.", reaction: "That is more detail than either of the other quotes." },
          { tone: "ok", text: "Solar works fine here. The panels are rated for hail.", reaction: "Fine is not a number. What is the rating?" },
          { tone: "weak", text: "Alberta is not the best place for solar, honestly.", reaction: "Then why are you selling it to me?" }
        ]
      },
      {
        q: "How do you know the system will produce what you are promising?",
        choices: [
          { tone: "strong", text: "A shading study on your actual roof, panel-level production modelling, and a written estimate with the assumptions shown \u2014 pitch, azimuth, shade and the Alberta irradiance figures. If the roof cannot hit the number we say so before you sign.", reaction: "Then show me the model, not a brochure." },
          { tone: "ok", text: "We use software that estimates production. It is usually close.", reaction: "Close is not what I am financing." },
          { tone: "weak", text: "Every roof is different. You will see on your first bill.", reaction: "So I find out after I pay?" }
        ]
      },
      {
        q: "What happens to my roof warranty when you drill through it?",
        choices: [
          { tone: "strong", text: "Every penetration gets flashed and sealed to the manufacturer spec, and we photograph each one. 30-year workmanship warranty. A leak at a mount is our problem, not a fight between the roofer and the solar company.", reaction: "That is the answer I needed." },
          { tone: "ok", text: "We seal the mounts and cover the penetrations.", reaction: "Who pays if it leaks at a mount?" },
          { tone: "weak", text: "Drilling the roof is standard. It will be fine.", reaction: "I do. That is my roof." }
        ]
      },
      {
        q: "What does the inverter cost to replace in fifteen years?",
        choices: [
          { tone: "strong", text: "A string inverter is roughly $2,500 to $3,500 installed in today\u2019s dollars, and they last 10 to 15 years \u2014 so I put a replacement line in the 25-year numbers instead of pretending it does not exist. Micro-inverters cost more up front but move that risk to the panel level.", reaction: "Good. I want the honest number in the payback." },
          { tone: "ok", text: "Inverters last a long time. You may not need to replace it.", reaction: "May is doing a lot of work there." },
          { tone: "weak", text: "It will be fine. Do not worry about it.", reaction: "Fine is not a plan." }
        ]
      },
      {
        q: "Who handles the permit, the utility connection and the rebate paperwork?",
        choices: [
          { tone: "strong", text: "We do all of it \u2014 municipal permit, the utility application and the bi-directional meter, and the rebate forms with the invoices attached. You sign where you have to and we chase the rest, with a timeline so you know when the meter swap happens.", reaction: "That is worth paying for on its own." },
          { tone: "ok", text: "We help with the paperwork and point you to the rebate forms.", reaction: "Point me to them? I would rather you filed them." },
          { tone: "weak", text: "The utility handles that side. You can call them.", reaction: "So I am the project manager now?" }
        ]
      },
      {
        q: "What happens if the panels are damaged by hail?",
        choices: [
          { tone: "strong", text: "Panels are hail rated to 25 mm at 23 m/s. If hail does break one, we document it, deal with the insurer and the manufacturer, and replace the panel \u2014 you get a production report showing exactly what dropped.", reaction: "Good, because hail here is not a maybe." },
          { tone: "ok", text: "The panel is rated for hail impact.", reaction: "Rated how? Who does the work?" },
          { tone: "weak", text: "You would claim it on your house insurance and start over.", reaction: "So you are gone the moment it breaks?" }
        ]
      }
    ],
    "Masonry stone": [
      {
        q: "Stone is way over our budget. Can you do it cheaper?",
        choices: [
          { tone: "strong", text: "Yes, without cutting the waterproofing. We value-engineer the stone: manufactured ledgestone on the field, natural stone on the corners and around the entry, and I show you the cost per square foot for each option before you choose.", reaction: "That actually gives me a way to say yes." },
          { tone: "ok", text: "We can swap to a cheaper stone if you want.", reaction: "Cheaper how? Will it look cheap?" },
          { tone: "weak", text: "That is the price. Stone costs what stone costs.", reaction: "Then I will keep shopping." }
        ]
      },
      {
        q: "Will the stone stay on through our freeze-thaw winters?",
        choices: [
          { tone: "strong", text: "Lath, scratch coat, Type S mortar, weep screed and control joints \u2014 and freeze-thaw-rated units. Our masons are WCB-covered and we inspect at lath, scratch and final. That is why it stays put.", reaction: "The last mason never mentioned any of that." },
          { tone: "ok", text: "We use the right mortar and it holds up fine here.", reaction: "I hope so. It gets cold." },
          { tone: "weak", text: "Stone has been used for hundreds of years. It will be fine.", reaction: "Houses here still spall. I have seen it." }
        ]
      },
      {
        q: "How do you keep water from getting trapped behind the stone?",
        choices: [
          { tone: "strong", text: "Weather barrier on the sheathing, flashing at every opening and the sill, weep screed at the base, and a drainage plane behind the stone so water exits instead of sitting on the mortar.", reaction: "Okay, that is the answer I needed." },
          { tone: "ok", text: "We flash the windows and use a weep screed at the bottom.", reaction: "Good, I think." },
          { tone: "weak", text: "Stone is waterproof. Water is not an issue.", reaction: "Stone is not waterproof. That is worrying." }
        ]
      },
      {
        q: "How long will it take, and will my yard be destroyed?",
        choices: [
          { tone: "strong", text: "Two to three weeks for about 600 square feet. Scaffolding gets padded, plywood goes over the walkways, the bin sits where you want it, and we clean the site every afternoon.", reaction: "That I can live with." },
          { tone: "ok", text: "A few weeks. We will try to keep the mess contained.", reaction: "Try is doing a lot of work there." },
          { tone: "weak", text: "Masonry is messy. You will have some cleanup to do after.", reaction: "So I pay for the stone and the cleanup?" }
        ]
      },
      {
        q: "Do I need a permit, and who deals with the city?",
        choices: [
          { tone: "strong", text: "We pull the permit, get the engineer letter if the wall needs it, and book the inspection before the scratch coat. Permit fees are already in the quote, and I send you the inspection dates.", reaction: "Great \u2014 one less thing for me to chase." },
          { tone: "ok", text: "You may need one. We can help you apply.", reaction: "I would rather you handled it." },
          { tone: "weak", text: "Most people skip the permit. Nobody checks.", reaction: "I am not doing unpermitted work on my house." }
        ]
      },
      {
        q: "Can I see samples, and a house you did five years ago?",
        choices: [
          { tone: "strong", text: "Three samples to hold against the wall in your own light, and two addresses within twenty minutes where our stone has been up five years or more. I will take you myself if you want to see how it weathers.", reaction: "Seeing an older wall would settle it." },
          { tone: "ok", text: "I can bring samples and a photo book.", reaction: "Photos are not the same as a wall I can touch." },
          { tone: "weak", text: "The supplier has samples. You can look at their showroom.", reaction: "So you have nothing of your own to show me?" }
        ]
      },
      {
        q: "Is my wall strong enough to carry stone?",
        choices: [
          { tone: "strong", text: "Manufactured stone is about 8 to 12 lb per square foot, so most walls carry it with a proper weather-resistive barrier, metal lath and a scratch coat. We check the sheathing and the ties first, and if something is soft we show you photos before we bid the repair.", reaction: "Good \u2014 I do not want the wall bowing in two years." },
          { tone: "ok", text: "It is standard. The wall will hold it.", reaction: "Standard for what wall?" },
          { tone: "weak", text: "Stone is heavy. We will figure it out on site.", reaction: "On site is too late to figure that out." }
        ]
      },
      {
        q: "What happens at the bottom of the wall and around the windows?",
        choices: [
          { tone: "strong", text: "A weep screed at the base so water can get out, a drainage plane behind the stone, and every window and corner flashed before a single stone goes on. That is the detail that decides whether the wall lasts.", reaction: "That is the detail nobody else mentioned." },
          { tone: "ok", text: "We flash the openings and put a screed at the bottom.", reaction: "And behind the stone? Does water get out?" },
          { tone: "weak", text: "The mortar seals it. Water getting behind is not really an issue.", reaction: "It is an issue when it comes through my drywall." }
        ]
      },
      {
        q: "How much up front, and what if we stop halfway?",
        choices: [
          { tone: "strong", text: "After the auction is awarded, you sign the measured agreement, the invoice is issued, and the full invoice goes into escrow. Tiger Striped draws only the exact paid material invoice as the work runs, and the balance releases only after both you and Tiger Striped accept the finished work and the supplier invoice is paid \u2014 so if we stop, you have paid for what is on the wall and nothing more. Lien-free and documented at each stage.", reaction: "That protects both of us. Good." },
          { tone: "ok", text: "The full invoice into escrow, then the balance at the end.", reaction: "What is held back, and how do I know?" },
          { tone: "weak", text: "All of it up front, then we schedule you in.", reaction: "No. I have heard how that ends." }
        ]
      },
      {
        q: "Will the stone look like the sample when it is on my house?",
        choices: [
          { tone: "strong", text: "Same supplier lot, same blend, and we dry-lay a section on the wall for you to approve before the mortar is mixed. Colour varies by batch, so the approval happens in your light, not in a showroom.", reaction: "That is the part I was worried about." },
          { tone: "ok", text: "It will be close to the sample. Stone varies a little.", reaction: "A little is fine. Different is not." },
          { tone: "weak", text: "It is natural stone. It looks how it looks.", reaction: "Then I am not spending this much on a surprise." }
        ]
      }
    ],
    Carpentry: [
      {
        q: "The other crew said $18 a square foot to frame. Why is yours more?",
        choices: [
          { tone: "strong", text: "Because $18 does not frame a house. At $18 a square foot that crew is either leaving out the sheathing, the housewrap, the trusses, the connectors or the permit, or they are planning to send an invoice for \u201Cextras\u201D once the walls are up. Ours is $38 installed and the takeoff lists every line \u2014 lumber, engineered joists, beams, sheathing, trusses, hangers, permit. Compare the two lists, not the two numbers.", reaction: "So I should be asking what is missing from the cheap one." },
          { tone: "ok", text: "We include more in our price, like the permit and the connectors.", reaction: "How much more? He was twenty thousand cheaper." },
          { tone: "weak", text: "You get what you pay for with framing.", reaction: "That does not tell me what I am paying for." }
        ]
      },
      {
        q: "Do we really need an engineer for one beam?",
        choices: [
          { tone: "strong", text: "For a beam carrying a floor or a roof, yes \u2014 or a manufacturer\u2019s span table signed off by the supplier. It is not about the beam, it is about the load path: the beam, the posts, the footing and the connection all have to carry it. The stamp costs a few hundred dollars and it is what the inspector and your insurer will ask for.", reaction: "Fair enough. I would rather have the paper." },
          { tone: "ok", text: "Usually the supplier can size it from a table, and we provide that.", reaction: "And if the inspector wants more?" },
          { tone: "weak", text: "We have done this before and it held.", reaction: "\u201CIt held\u201D is not a design." }
        ]
      },
      {
        q: "Can you take out the wall between the kitchen and the living room?",
        choices: [
          { tone: "strong", text: "Possibly \u2014 it depends on what it carries. I will look at the drawings and the joist direction, and if it is load-bearing we put a beam in with posts and a proper footing, designed and permitted. If it is not, it is a much smaller job. Either way you get an answer with a price before anything is cut.", reaction: "Good, because one guy said it is definitely not load-bearing." },
          { tone: "ok", text: "We can open it up, but we would need to check the structure first.", reaction: "What does checking involve?" },
          { tone: "weak", text: "Sure, interior walls are usually not structural.", reaction: "Usually? I would rather know." }
        ]
      },
      {
        q: "The basement is half finished and the ceiling is low. Can you still frame it?",
        choices: [
          { tone: "strong", text: "Yes, and the low ceiling is where the planning matters: steel studs on the floor and the joists, bulkheads around the ducts and beam, and the pot lights and smoke detector laid out before a single stud goes in. I will measure the mechanical clearances first so we are not boxing in something that needs service.", reaction: "Nobody has mentioned the ducts at all." },
          { tone: "ok", text: "We can frame around the ducts and keep the ceiling as high as possible.", reaction: "How high is that, exactly?" },
          { tone: "weak", text: "A basement ceiling is always low. You get used to it.", reaction: "I am not paying to get used to it." }
        ]
      },
      {
        q: "How long will the frame take, and what happens if it rains?",
        choices: [
          { tone: "strong", text: "A house this size is about two and a half weeks for a crew of five: floor and walls in the first week, roof in the second, sheathing and wrap after. Rain slows the sheathing and stops the crane, so I build the weather days into the schedule instead of pretending they will not happen, and the frame gets braced and covered each night.", reaction: "That is the first honest schedule I have heard." },
          { tone: "ok", text: "Three to four weeks depending on the weather.", reaction: "And the weather in October?" },
          { tone: "weak", text: "It takes as long as it takes.", reaction: "That is not a schedule." }
        ]
      },
      {
        q: "What is the difference between the lumber packages you quoted?",
        choices: [
          { tone: "strong", text: "Three things: the wall system, the floor system and the roof. 2x6 walls insulate better and cost a little more; engineered joists give a flat floor over a long span; trusses are faster and cheaper than a hand-cut roof, but a hand-cut roof is what you want if the ceiling is open or the roofline is custom. I will price the two side by side so you can see what each one buys you.", reaction: "Show me the two columns." },
          { tone: "ok", text: "One is a basic package and one is upgraded.", reaction: "Upgraded how?" },
          { tone: "weak", text: "The expensive one is better.", reaction: "Better at what?" }
        ]
      }
    ],
    Drywall: [
      {
        q: "One quote is six thousand cheaper than the others. What is missing?",
        choices: [
          { tone: "strong", text: 'Usually the finish level, the board, or the scope. Six thousand on a basement is the difference between a Level 3 and a Level 5, between 1/2" and 5/8" Type X, or between \u201Cboard and tape\u201D and a proper three-coat finish with the ceiling sanded. I will put all three quotes side by side and show you the line that is missing, not just the total.', reaction: "That is what I needed \u2014 someone to read them with me." },
          { tone: "ok", text: "We include more coats and better board than the cheap quote.", reaction: "How many coats, exactly?" },
          { tone: "weak", text: "You get what you pay for.", reaction: "Everyone says that." }
        ]
      },
      {
        q: "What is Level 5, and do I need it?",
        choices: [
          { tone: "strong", text: "Level 5 is a full skim coat over the whole wall, not just the joints. You need it where light rakes across the surface \u2014 under a window wall, beside a row of pot lights, or with gloss or dark paint. On a normal bedroom with flat paint, Level 4 is fine and I will not sell you the upgrade.", reaction: "We have pot lights along the whole hallway." },
          { tone: "ok", text: "Level 5 is a smoother finish if you want the best.", reaction: "Best at what? I need to know if it is worth it." },
          { tone: "weak", text: "Level 5 is what everyone gets these days.", reaction: "That is not an answer about my house." }
        ]
      },
      {
        q: "The ceiling between the garage and the house \u2014 does it need special board?",
        choices: [
          { tone: "strong", text: 'Yes. That separation is a rated assembly, so it needs 5/8" Type X on the listed detail, with the screws, joints and fire stopping the listing calls for, and the penetrations sealed. It is not a place to save a few hundred dollars, and the inspector will look for it.', reaction: "Good, because the last guy said regular board was fine." },
          { tone: "ok", text: "We use Type X on garage ceilings as a rule.", reaction: "And the joints and penetrations?" },
          { tone: "weak", text: "Any board works if it is thick enough.", reaction: "That does not sound like a fire rating." }
        ]
      },
      {
        q: "Can you use green board in the shower?",
        choices: [
          { tone: "strong", text: "No. Moisture-resistant board handles humidity, but a shower needs cement board or a foam backer with the seams taped and a waterproof coating over the whole wet area. Green board behind tile fails at the bottom course, and by then it is a gut job. I will price the right backer.", reaction: "That is what I was afraid of, but I would rather know now." },
          { tone: "ok", text: "We use cement board in the shower and green board on the rest of the bathroom.", reaction: "And the waterproofing?" },
          { tone: "weak", text: "Green board is fine if you keep it painted.", reaction: "Painted behind tile?" }
        ]
      },
      {
        q: "We are living in the house while you work. What about the dust?",
        choices: [
          { tone: "strong", text: "We seal the work area with zip walls, cover the floors and run a negative-air unit, and sand with a vacuum-assisted sander. You will have dust on the route to the bathroom no matter what, but the rest of the house stays liveable and we clean the work area every day. I will show you the setup before we start.", reaction: "That is the part I was most worried about." },
          { tone: "ok", text: "We put up plastic and clean up at the end of each day.", reaction: "And the sanding dust?" },
          { tone: "weak", text: "Drywall is dusty. There is no way around it.", reaction: "There is a difference between dusty and covered in dust." }
        ]
      },
      {
        q: "Every ceiling in the house has cracks along the joints. Will new board fix it?",
        choices: [
          { tone: "strong", text: "Not by itself. Cracks along joints are usually movement: truss uplift, no control joint in a long plane, or board screwed tight across a bottom chord that moves with the seasons. We fix the cause \u2014 the fastening pattern, a control joint, a slip joint at the wall \u2014 and then finish. New board over the same problem cracks again.", reaction: "Nobody has ever explained it that way." },
          { tone: "ok", text: "We would re-tape the cracks and check the fastening.", reaction: "Will they come back?" },
          { tone: "weak", text: "Cracks are normal in Alberta. We just fill them.", reaction: "I have had them filled three times." }
        ]
      }
    ]
  };
  SCRIPTS.Welding = [
    {
      q: "Are you actually certified to weld structural steel, or is that just something you say?",
      choices: [
        { tone: "strong", text: "Both. The company is certified to CSA W47.1 and I am qualified by the CWB for the process and position this job needs. I will send you the certificate and my ticket with the quote, and the ticket is retested every two years, so you can check the date on it.", reaction: "Good, because the inspector will ask." },
        { tone: "ok", text: "I have my tickets and we work to the code.", reaction: "Can I see them?" },
        { tone: "weak", text: "I have been welding for twenty years, that is better than a piece of paper.", reaction: "That is not what the inspector wants to hear." }
      ]
    },
    {
      q: "Why can you not just give me one price for the whole mezzanine?",
      choices: [
        { tone: "strong", text: "I can, once I know the weld length and the connections. Send me the drawing and I will count the inches, price the steel by weight, add the CWB testing and the mobilisation, and give you a fixed number with the takeoff attached. If the drawing changes, we price the change, not the whole job again.", reaction: "That is what I wanted to hear." },
        { tone: "ok", text: "I can give you a rough number now and firm it up later.", reaction: "Rough numbers are how budgets die." },
        { tone: "weak", text: "It depends. Steel prices move every week.", reaction: "So does my patience." }
      ]
    },
    {
      q: "The last welder charged by the hour and the bill was double the estimate. How do I avoid that?",
      choices: [
        { tone: "strong", text: "You do not buy hours, you buy inches and a procedure. I quote a rate per inch of weld for the process and material, a fixed mobilisation, and the testing. If the job takes longer because I am slow, that is my problem, not yours. Anything outside the drawing is a written change before I pick up a stinger.", reaction: "That is a fair way to do it." },
        { tone: "ok", text: "I will give you a not-to-exceed number.", reaction: "And if you hit it early?" },
        { tone: "weak", text: "That is the nature of welding \u2014 every joint is different.", reaction: "Then I cannot budget for it." }
      ]
    },
    {
      q: "Do you need to shut the shop down while you weld?",
      choices: [
        { tone: "strong", text: "For the tie-in, yes, a few hours. We prefabricate as much as possible in our shop, bring it in on a truck, and do the field welds and bolting in a planned window \u2014 usually a Saturday or an evening. Hot work permit, fire watch, screens and fume control are ours to arrange.", reaction: "A Saturday works for us." },
        { tone: "ok", text: "We will try to work around your production.", reaction: "Try is not a schedule." },
        { tone: "weak", text: "We will be in and out, it will not be a problem.", reaction: "It is always a problem." }
      ]
    },
    {
      q: "The welds on our last job rusted at the seams within a year. What do you do differently?",
      choices: [
        { tone: "strong", text: "Rust at a weld is usually preparation: mill scale or moisture under the arc, or a weld left bare. We grind to bare metal, follow the preheat in the procedure, wire-brush and prime the welds before the piece leaves the shop, and on galvanized or painted steel we use the right filler and repair the coating.", reaction: "Nobody has ever explained that to me." },
        { tone: "ok", text: "We paint the welds before we leave.", reaction: "Over what?" },
        { tone: "weak", text: "Steel rusts. That is what steel does.", reaction: "Not in a year, indoors." }
      ]
    },
    {
      q: "What happens if the inspector finds a bad weld?",
      choices: [
        { tone: "strong", text: "We gouge it out and re-weld it at our cost, and it gets re-tested. That is in the contract. What I will not do is grind a defect smooth and hope \u2014 a weld that fails is a procedure or a preparation problem, and I would rather find it on my bench than in your building.", reaction: "That is the right answer." },
        { tone: "ok", text: "We would fix it and move on.", reaction: "Who pays for the fix?" },
        { tone: "weak", text: "Our welds do not fail inspection.", reaction: "Everyone says that until they do." }
      ]
    }
  ];
  SCRIPTS["Windows & doors"] = [
    {
      q: "Do I need a permit to replace my windows, or only if the openings change?",
      choices: [
        { tone: "strong", text: "A straight replacement in the same opening usually does not need a permit; widening or adding an opening does. We check the rough opening, egress and safety-glazing rules under the National Building Code – 2023 Alberta Edition and tell you before signing whether a permit is required. The unit is installed to the NAFS label and the manufacturer's instructions, with a sill pan, flashing lapped over the weather barrier, foam and a continuous exterior sealant bead.", reaction: "That is clearer than the two other quotes." },
        { tone: "ok", text: "We can look at the openings and let you know if a permit is needed.", reaction: "When will I know?" },
        { tone: "weak", text: "You never need a permit for windows.", reaction: "That is not what the city told me." }
      ]
    },
    {
      q: "Why is one window quote much cheaper than the other?",
      choices: [
        { tone: "strong", text: "Ask whether the cheap quote includes exterior capping, interior casing and jamb extensions, sill pan and flashing, low-expansion foam, a continuous sealant bead, screens, hardware, disposal and permit allowance if needed. We list each of those lines, and we include the exact NAFS performance label and glass package so you can compare the unit as well as the labour.", reaction: "So I should compare the line items, not just the number." },
        { tone: "ok", text: "We include the basics and can add trim if you want it.", reaction: "What exactly is a basic?" },
        { tone: "weak", text: "Windows are windows. They all come from the same factories.", reaction: "Then why is your quote higher?" }
      ]
    },
    {
      q: "How long does a window replacement take, and what happens if it rains?",
      choices: [
        { tone: "strong", text: "Most openings take a few hours each, and a typical house is one to three days. We remove and install one opening at a time, check for rot or failed flashing, and never leave an opening uncovered overnight. If the weather stops us, we dry in the opening before leaving and return when it is safe.", reaction: "That is what I needed to know." },
        { tone: "ok", text: "Usually a few days, weather permitting.", reaction: "And if it rains halfway through?" },
        { tone: "weak", text: "As long as it takes.", reaction: "That is not a schedule." }
      ]
    }
  ];
  SCRIPTS.Eavestrough = [
    {
      q: "Will the new eavestrough be seamless, and how is it fastened?",
      choices: [
        { tone: "strong", text: "Yes, the coil is formed on site to the measured wall lengths. We fasten hidden hangers into sound fascia at about 24 inches on centre, set a fall of about 1/16 inch per foot toward the outlets, and discharge downspouts 4 to 6 feet from the foundation. After removing the old trough we inspect the fascia and show you any soft or rotted wood before the new hangers go on.", reaction: "That sounds like it will actually drain.", },
        { tone: "ok", text: "We use seamless aluminium and hangers into the fascia.", reaction: "How far apart are the hangers?" },
        { tone: "weak", text: "We screw it to the fascia and seal the joints.", reaction: "Sealant is not a fall." }
      ]
    },
    {
      q: "My gutters overflow at the corner. Is cleaning enough?",
      choices: [
        { tone: "strong", text: "Sometimes cleaning is enough, but overflow at a corner usually means the trough has lost its fall, the hangers have pulled, or the downspout is undersized or blocked. We test the run from the high end, check the slope and the outlet, and tell you whether a repair or a replacement is the honest answer before quoting the larger job.", reaction: "Good \u2014 I would rather fix the cause." },
        { tone: "ok", text: "We clean it and check the flow while we are there.", reaction: "And if it still overflows?" },
        { tone: "weak", text: "Gutters always overflow in Alberta. Just clean them.", reaction: "Then why is the fascia going soft?" }
      ]
    },
    {
      q: "What happens if you find rotten fascia when the old gutter comes off?",
      choices: [
        { tone: "strong", text: "We photograph the wood and show you before covering it. Soft or rotted fascia is repaired by a written change order before new hangers are set; we will not hang a new trough on wood that cannot hold a screw. That protects the warranty and saves us both a callback.", reaction: "That is the right way to handle it." },
        { tone: "ok", text: "We would fix the rotten part and add it to the bill.", reaction: "Will I approve it first?" },
        { tone: "weak", text: "We will just use longer screws into good wood.", reaction: "And if there is no good wood?" }
      ]
    }
  ];
  SCRIPTS.Painting = [
    {
      q: "Two painters quoted two coats. Why is one half the price?",
      choices: [
        { tone: "strong", text: "Two coats is only the top half of the job. We wash, scrape and sand loose paint, fill holes and dents, caulk joints and gaps, spot-prime bare wood and knots, then apply the finish coats at the manufacturer's spread rate and recoat time. Ask the cheaper quote how much preparation it includes and whether it is priming the bare spots; that is where the difference usually hides.", reaction: "I will ask them that exact question." },
        { tone: "ok", text: "We include normal preparation and two coats.", reaction: "What counts as normal?" },
        { tone: "weak", text: "Paint is paint. Our price is just lower.", reaction: "Then it will peel in two years." }
      ]
    },
    {
      q: "Do you paint outside in October in Alberta?",
      choices: [
        { tone: "strong", text: "Only when the air and surface temperatures are within the product's published range and rising, with no rain or direct hot sun during application or recoat. If the forecast falls outside that, we stop rather than apply a coating that will not cure. We tell you the product, sheen and colour code in writing.", reaction: "Good \u2014 I do not want a spring peel." },
        { tone: "ok", text: "We watch the weather and pick the warmest days.", reaction: "What temperature is too cold for your paint?" },
        { tone: "weak", text: "We paint whenever the customer wants.", reaction: "That is how paint fails." }
      ]
    },
    {
      q: "Can you paint over the old lead paint," + " or does it have to be removed?",
      choices: [
        { tone: "strong", text: "Where the home was built before 1990 (and especially before 1960) and lead paint may be disturbed, we use lead-safe work practices: containment, careful scraping and dust control, and no dry sanding. Testing or abatement beyond those practices is quoted separately. If the old paint is adhering and not chalking, encapsulation with proper preparation is often the practical answer.", reaction: "That makes sense." },
        { tone: "ok", text: "We scrape the loose paint and prime it properly.", reaction: "Do you test for lead?" },
        { tone: "weak", text: "Lead paint is not a big deal on the outside.", reaction: "My kids play right there." }
      ]
    }
  ];
  SCRIPTS.Insulation = [
    {
      q: "Should I just blow in more insulation or air seal first?",
      choices: [
        { tone: "strong", text: "Air sealing first. Warm air leaking through the soffits, top plates, hatch and recessed lights is what melts snow and causes ice dams. We seal those bypasses, keep eave baffles open so the roof vents properly, then install insulation to the target R-value and mark the depth so the result is verifiable. Adding R-value over a leaking attic is a cheap fix that often does not last.", reaction: "That explains why the snow melts." },
        { tone: "ok", text: "We usually do both when we are up there.", reaction: "What is the target R-value?" },
        { tone: "weak", text: "Just add more insulation. That is what insulation is for.", reaction: "The last guy did that and it did not help." }
      ]
    },
    {
      q: "How do you know the insulation will not block the vents?",
      choices: [
        { tone: "strong", text: "We install eave baffles at the soffit before blowing, keep clearances around heat sources, flues and recessed fixtures as the code and manufacturer require, and seal the hatch. The work is done to the National Building Code – 2023 Alberta Edition and manufacturer instructions; we do not cover a wet assembly or a failed vapour barrier without written notice and a change order.", reaction: "Good. I want the attic done properly." },
        { tone: "ok", text: "We put baffles in the eave before we blow.", reaction: "And around the chimney?" },
        { tone: "weak", text: "Insulation is easy. It just goes everywhere.", reaction: "That is how vents get blocked." }
      ]
    },
    {
      q: "What if the old insulation is wet or has animal damage?",
      choices: [
        { tone: "strong", text: "We inspect the depth and condition first. Wet, contaminated or animal-soiled insulation is removed and bagged before we start, the source of moisture or entry is reported, and the repair is priced as a change order so you approve it before any work continues. We do not cover a problem and leave it to grow.", reaction: "That is the honest answer." },
        { tone: "ok", text: "We would remove the bad part and replace it.", reaction: "Will that be extra?" },
        { tone: "weak", text: "We just blow over whatever is there.", reaction: "Including a mouse nest?" }
      ]
    }
  ];
  SCRIPTS.Concrete = [
    {
      q: "Why is one driveway quote for 4 inches and the other for 6 inches with rebar?",
      choices: [
        { tone: "strong", text: "Thickness, reinforcement, the granular base and the mix are what carry the load and resist Alberta freeze-thaw. A driveway usually needs a thicker slab with reinforcement and a well-compacted base; a patio may not need the same. We quote the specified thickness, 32 MPa air-entrained concrete, reinforcement on chairs, control joints and curing because those are the parts that fail first when they are value-engineered out.", reaction: "So the cheap quote is thinner everywhere." },
        { tone: "ok", text: "It depends on what you are parking on the slab and what the soil is like.", reaction: "Can we check the soil before quoting?" },
        { tone: "weak", text: "Four inches is fine for anything.", reaction: "Not for my truck." }
      ]
    },
    {
      q: "How long before I can park on it or walk on it?",
      choices: [
        { tone: "strong", text: "We keep the slab curing for at least seven days and cut control joints within about 24 hours. Light foot traffic usually comes after a day or two, but vehicles wait longer \u2014 typically a week or more depending on the mix and weather. We give you the curing and load timing in writing and do not rush it because a rushed cure cracks.", reaction: "Good \u2014 I would rather wait than crack it." },
        { tone: "ok", text: "Give it a few days before walking and about a week for a car.", reaction: "And a heavy truck?" },
        { tone: "weak", text: "You can drive on it the next day.", reaction: "That is not what the supplier says." }
      ]
    },
    {
      q: "What do you do before pouring, especially with buried utilities?",
      choices: [
        { tone: "strong", text: "We call Alberta One-Call for locates before any excavation, strip the topsoil, remove soft spots, shape and compact the subgrade, place and compact the granular base, set forms to the finished elevations and falls, and confirm the slab falls away from the building at about 1 to 2 percent. Unmarked utilities or buried obstructions found after excavation are reported and corrected by written change order.", reaction: "That is thorough.", },
        { tone: "ok", text: "We call for locates and build the base up properly.", reaction: "How deep is the base?" },
        { tone: "weak", text: "We just pour over the existing gravel.", reaction: "And the tree roots?" }
      ]
    }
  ];
  var TRADES2 = Object.keys(SCRIPTS);
  var SCRIPT_ALIAS = { roofing: "Roofing", siding: "Siding", stone: "Masonry stone", solar: "Solar PV", hvac: "Heating & cooling", electrical: "Electrical", plumbing: "Plumbing", steam: "Steamfitting", carpentry: "Carpentry", drywall: "Drywall", welding: "Welding", windows: "Windows & doors", eavestrough: "Eavestrough", painting: "Painting", insulation: "Insulation", concrete: "Concrete" };
  var scriptTradeKey = (trade) => {
    const raw = String(trade || "").trim();
    if (!raw) return null;
    if (SCRIPTS[raw]) return raw;
    const key = raw.toLowerCase();
    return SCRIPT_ALIAS[key] || TRADES2.find((t) => t.toLowerCase() === key) || TRADES2.find((t) => t.toLowerCase().includes(key)) || null;
  };
  var QUESTIONS_PER_CALL = 5;
  var shuffle = (list2) => {
    const a = list2.slice();
    for (let i = a.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  var SAME_TOPIC = {
    Roofing: [[1, 4], [3, 9]],
    Siding: [[3, 9], [4, 6]],
    "Solar PV": [[1, 6], [2, 7]],
    "Heating & cooling": [[1, 5], [2, 6]],
    Electrical: [[1, 4], [2, 5]],
    Plumbing: [[1, 3], [2, 5]],
    Steamfitting: [[1, 5], [2, 6]],
    Carpentry: [[1, 4], [2, 6]],
    Drywall: [[1, 4], [2, 5]],
    Welding: [[1, 5], [2, 4]],
    "Masonry stone": [[2, 7], [5, 9]],
    "Windows & doors": [[0, 1]],
    Eavestrough: [[1, 2]],
    Painting: [[0, 1]],
    Insulation: [[0, 1]],
    Concrete: [[0, 2]]
  };
  var sameTopic = (trade, a, b) => (SAME_TOPIC[trade] || []).some((g) => g.includes(a) && g.includes(b));
  var drawScript = (trade) => {
    const picked = [];
    const order = shuffle((SCRIPTS[trade] || []).map((_, i) => i));
    for (const i of order) {
      if (picked.length >= QUESTIONS_PER_CALL) break;
      if (picked.some((j) => sameTopic(trade, i, j))) continue;
      picked.push(i);
    }
    return picked;
  };
  var questionsOf = (room) => {
    if (!room) return [];
    const pool = SCRIPTS[room.trade] || [];
    if (Array.isArray(room.script) && room.script.length) {
      const picked = room.script.map((i) => pool[i]).filter(Boolean);
      if (picked.length) return picked;
    }
    return pool.slice(0, QUESTIONS_PER_CALL);
  };
  var clampOdds = (n4) => Math.max(MIN_ODDS, Math.min(MAX_ODDS, Math.round(n4)));
  var roomNow = () => get().saleRoom || null;
  var makeRoom = (trade, person) => {
    const questions = drawScript(trade);
    return {
      id: uid("SALE"),
      trade,
      script: questions,
      customer: { name: person[0], address: person[1], city: person[2] },
      step: 0,
      odds: START_ODDS,
      strong: 0,
      weak: 0,
      phase: "chat",
      messages: [
        { who: "customer", text: INTRO[trade] },
        { who: "customer", text: SCRIPTS[trade][questions[0]].q }
      ],
      result: null,
      at: (/* @__PURE__ */ new Date()).toISOString()
    };
  };
  var newRoom = () => {
    const s2 = get();
    const trade = TRADES2[Math.floor(Math.random() * TRADES2.length)];
    const person = CUSTOMERS[Math.floor(Math.random() * CUSTOMERS.length)];
    s2.saleRoom = makeRoom(trade, person);
    save();
    return s2.saleRoom;
  };
  var bubble = (m) => m.who === "customer" ? `<div class="sale-msg them"><div class="sale-avatar">${icon("user")}</div><div class="sale-bubble">${esc(m.text)}</div></div>` : `<div class="sale-msg me"><div class="sale-bubble">${esc(m.text)}</div></div>`;
  function index17() {
    const s2 = get();
    if (s2.role !== "sales" && s2.role !== "admin") {
      return {
        title: "Make the sale",
        eyebrow: "Tiger Striped",
        html: `<div class="page-head"><div><h1>Make the sale</h1><div class="lede">The sales desk works these conversations with homeowners.</div></div></div>
        <div class="card"><div class="card-head"><h3>Sales and admins only</h3><div class="right">${badge("Office", "muted")}</div></div><div class="small muted">Taking a call is open to sales associates and administrators. Sign in with one of those accounts to use this screen.</div></div>`
      };
    }
    const room = roomNow();
    const script = room ? questionsOf(room) : [];
    const q = room && room.phase === "chat" ? script[room.step] : null;
    const history2 = s2.saleHistory || [];
    const won = history2.filter((h) => h.result === "won").length;
    const rate = history2.length ? Math.round(won / history2.length * 100) : 0;
    if (!room) {
      return {
        title: "Make the sale",
        eyebrow: "Tiger Striped",
        html: `<div class="page-head"><div><h1>Make the sale</h1><div class="lede">A homeowner is ready to talk. Answer their questions with specifics and the close chance goes up; vague answers lose the room.</div></div></div>
        <div class="grid g-2-1">
          <div class="card">
            <div class="card-head"><h3>Take a call</h3><div class="right">${badge(`Difficulty ${DIFFICULTY}/100`, "tiger")}</div></div>
            <div class="small muted mb14">Each conversation is a lead in one of the sixteen trades on the platform. You will get up to five hard questions, drawn fresh every call from a pool of price, schedule, warranty, crew, permits, escrow, materials and specifications. No two conversations ask the same ones in the same order, and every answer moves the odds of closing.</div>
            <div class="note mb14">Close chance starts at ${START_ODDS}%. Strong answers add ${TONE_DELTA.strong}, passable answers add ${TONE_DELTA.ok}, weak answers cost ${Math.abs(TONE_DELTA.weak)}. The close rolls somewhere between ${MIN_ODDS}% and ${MAX_ODDS}%.</div>
            <button class="btn primary" data-action="sale-new">${icon("chat")}Start a customer conversation</button>
          </div>
          <div class="col gap16">
            <div class="card"><div class="card-head"><h3>Your record</h3></div>
              <div class="receipt"><div class="between"><span class="tiny dim">Conversations</span><b class="num">${numFmt(history2.length)}</b></div><div class="between mt8"><span class="tiny dim">Sales made</span><b class="num" style="color:var(--ok)">${numFmt(won)}</b></div><div class="between mt8"><span class="tiny dim">Close rate</span><b class="num">${rate}%</b></div></div>
            </div>
            <div class="card"><div class="card-head"><h3>Hard-bargain talk track</h3></div><div class="col gap8 small muted"><div>\u2022 Never defend the price \u2014 explain the scope it buys.</div><div>\u2022 Name the 30-year workmanship warranty, the partner, the dates. Specifics close.</div><div>\u2022 Cut the cheap option on purpose, never on waterproofing.</div><div>\u2022 Answer the worry under the question, not just the words.</div></div></div>
          </div>
        </div>`
      };
    }
    const result = room.phase === "won" || room.phase === "lost";
    return {
      title: "Make the sale",
      eyebrow: "Tiger Striped",
      html: `
      <div class="page-head">
        <div><h1>Make the sale</h1><div class="lede">Live with ${esc(room.customer.name)} \xB7 ${esc(room.customer.address)}, ${esc(room.customer.city)}. ${esc(room.trade)} lead.</div></div>
        <div class="actions"><button class="btn ghost" data-action="sale-new">${icon("plus")}New conversation</button></div>
      </div>

      <div class="grid g-2-1">
        <div class="card sale-card">
          <div class="card-head">
            <div class="flex gap10" style="align-items:center">
              <div class="sale-avatar big">${icon("user")}</div>
              <div><div style="font-weight:700">${esc(room.customer.name)}</div><div class="tiny dim">${esc(room.customer.address)}, ${esc(room.customer.city)}</div></div>
            </div>
            <div class="right">${badge(room.trade, "viking")}</div>
          </div>

          <div class="sale-stat">
            <div class="between"><span class="tiny dim">Close chance</span><b class="num" style="font-size:21.9px">${room.odds}%</b></div>
            ${bar(room.odds, 100, room.odds >= 65 ? "ok" : room.odds >= 45 ? "viking" : "bad")}
            <div class="between tiny dim mt6"><span>Difficulty ${DIFFICULTY}/100</span><span>Question ${Math.min(room.step + 1, script.length)} of ${script.length}</span></div>
          </div>

          <div class="sale-thread">
            ${room.messages.map(bubble).join("")}
          </div>

          ${q ? `<div class="sale-answers">
            <div class="tiny dim mb8">Pick your answer \u2014 what you say next decides the room.</div>
            ${q.choices.map((c, i) => `<button class="sale-choice" data-action="sale-answer" data-id="${i}">
              <span class="sale-choice-text">${esc(c.text)}</span>
            </button>`).join("")}
          </div>` : ""}

          ${room.phase === "close" ? `<div class="card tint-tiger mt14"><div class="card-head"><h3>Ask for the sale</h3><div class="right">${badge(`${room.odds}% close`, "tiger")}</div></div>
            <div class="small muted mb12">The homeowner has heard everything. Put the pen down and ask for the job.</div>
            <button class="btn primary" data-action="sale-close">${icon("check")}Ask for the sale</button>
            <div class="tiny dim mt8">Close. ${room.strong} strong answer${room.strong === 1 ? "" : "s"} \xB7 ${room.weak} weak.</div></div>` : ""}

          ${result ? (() => {
        const wonWo = room.woId ? get().roofing.workOrders.find((x) => x.id === room.woId) : null;
        const live2 = room.phase === "won" && auctionOpen(wonWo?.auction);
        return `<div class="card ${room.phase === "won" ? "tint-tiger" : "tint-bad"} mt14">
            <div class="card-head"><h3>${room.phase === "won" ? live2 ? "Sale made \u2014 live in the auction" : "Sale made" : "Customer walked"}</h3><div class="right">${badge(room.phase === "won" ? live2 ? "In auction" : "Won" : "Lost", room.phase === "won" ? "ok" : "bad")}</div></div>
            <div class="small muted mb12">${room.phase === "won" ? live2 ? `${esc(room.customer.name)} approved the ${esc(room.trade.toLowerCase())} job at ${room.odds}% close chance. It went into the auction the moment the sale closed \u2014 bidding is live, and contractors see the address, the work and the starting price per unit.` : `${esc(room.customer.name)} approved the ${esc(room.trade.toLowerCase())} job at ${room.odds}% close chance. The work order is written with the measurement, sold price and starting price already in it \u2014 open it to check, then post it to the auction.` : `${esc(room.customer.name)} chose another contractor. ${room.weak ? "Weak answers lost the room." : "The odds were not there."}`}</div>
            <div class="btn-row">
              ${room.phase === "won" ? room.woId ? `${live2 ? `<a class="btn primary" href="#/job/${esc(room.woId)}">${icon("gavel")}Watch auction ${esc(room.woId)}</a>` : `<a class="btn primary" href="#/job/${esc(room.woId)}">${icon("file")}Open work order ${esc(room.woId)}</a>
                       <button class="btn viking" data-action="sale-post-auction" data-id="${esc(room.woId)}">${icon("gavel")}Post to auction</button>`}` : `<button class="btn primary" data-action="sale-work-order">${icon("file")}Open the work order</button>` : ""}
              <button class="btn ghost" data-action="sale-new">${icon("plus")}Next customer</button>
            </div>
          </div>`;
      })() : ""}
        </div>

        <div class="col gap16">
          <div class="card"><div class="card-head"><h3>Room notes</h3></div>
            <div class="receipt">
              <div class="between"><span class="tiny dim">Lead</span><b>${esc(room.trade)}</b></div>
              <div class="between mt8"><span class="tiny dim">Started</span><b class="small">${esc(fmtDateTime(room.at))}</b></div>
              <div class="between mt8"><span class="tiny dim">Strong answers</span><b class="num" style="color:var(--ok)">${room.strong}</b></div>
              <div class="between mt8"><span class="tiny dim">Weak answers</span><b class="num" style="color:var(--bad)">${room.weak}</b></div>
              <div class="between mt8"><span class="tiny dim">Close chance</span><b class="num">${room.odds}%</b></div>
            </div>
          </div>

          <div class="card"><div class="card-head"><h3>Your record</h3></div>
            <div class="receipt">
              <div class="between"><span class="tiny dim">Conversations</span><b class="num">${numFmt(history2.length)}</b></div>
              <div class="between mt8"><span class="tiny dim">Sales made</span><b class="num" style="color:var(--ok)">${numFmt(won)}</b></div>
              <div class="between mt8"><span class="tiny dim">Close rate</span><b class="num">${rate}%</b></div>
            </div>
            ${history2.slice(0, 4).map((h) => `<div style="padding:9px 0;border-top:1px solid rgba(255,255,255,.08)"><div class="between"><div class="small">${esc(h.customer)}</div>${badge(h.result === "won" ? "Won" : "Lost", h.result === "won" ? "ok" : "bad")}</div><div class="tiny dim">${esc(h.trade)} \xB7 ${h.odds}% \xB7 ${esc(h.city)}</div></div>`).join("")}
          </div>
        </div>
      </div>`
    };
  }
  var handlers13 = {
    /* A quote request can be walked straight into the Make the sale conversation:
       same homeowner, same address, same trade, a fresh set of questions. */
    "quote-to-sale": (id) => {
      const s2 = get();
      if (s2.role !== "sales" && s2.role !== "admin") return toast("Office only", "Quote requests are worked by sales and admins.", "warn");
      const q = (s2.roofing.quoteRequests || []).find((x) => x.id === id);
      if (!q) return toast("Request not found", "That quote request is no longer on file.", "warn");
      const trade = scriptTradeKey(q.trade);
      if (!trade) return toast("Trade not in the simulator", `${q.trade || "This request"} is not one of the sixteen trades in Make the sale. Open the request from the quote inbox instead.`, "warn");
      const cities = ALBERTA_PLACES.map((p) => p.name);
      const address = String(q.address || "");
      const city = cities.find((c) => address.toLowerCase().includes(c.toLowerCase())) || q.city || "Calgary";
      const street = address.split(",")[0].trim() || "Address pending";
      s2.saleRoom = makeRoom(trade, [q.name || "Homeowner", street, city]);
      if (q.status === "New") q.status = "Contacted";
      q.saleId = s2.saleRoom.id;
      addAudit({ action: "Quote request opened in Make the sale", subject: q.id, outcome: `${q.name} \xB7 ${trade} \xB7 ${address}` });
      save();
      toast("Sale opened", `${q.name} \xB7 ${trade} \xB7 the call is ready in Make the sale.`, "info");
      location.hash = "#/make-the-sale";
    },
    "sale-new": () => {
      const s2 = get();
      const prev = s2.saleRoom;
      if (prev && (prev.phase === "won" || prev.phase === "lost")) {
      }
      newRoom();
      toast("New customer", `${get().saleRoom.trade} lead \xB7 close chance ${START_ODDS}%`, "info");
    },
    "sale-answer": (idx) => {
      const s2 = get();
      const room = s2.saleRoom;
      if (!room || room.phase !== "chat") return;
      const script = questionsOf(room);
      const question = script[room.step];
      const choice = question?.choices[Number(idx)];
      if (!choice) return;
      room.messages.push({ who: "sales", text: choice.text });
      room.odds = clampOdds(room.odds + (TONE_DELTA[choice.tone] || 0));
      if (choice.tone === "strong") room.strong += 1;
      if (choice.tone === "weak") room.weak += 1;
      room.messages.push({ who: "customer", text: choice.reaction });
      room.step += 1;
      if (room.step >= script.length) {
        room.phase = "close";
        room.messages.push({ who: "customer", text: "Alright. So what is the bottom line \u2014 can you do this job or not?" });
      } else {
        room.messages.push({ who: "customer", text: script[room.step].q });
      }
      save();
    },
    "sale-work-order": () => {
      const s2 = get();
      const room = s2.saleRoom;
      if (!room || room.phase !== "won") return;
      const w = draftFromSale(room);
      if (!w) return toast("Could not open the work order", "Start a new conversation and try again.", "warn");
      save();
      location.hash = `#/job/${w.id}`;
      toast("Work order open", `${w.id} \xB7 ${room.customer.name} \u2014 check the measurement, then post it to the auction.`, "info");
    },
    "sale-post-auction": (id) => {
      const room = get().saleRoom;
      const woId = id || room && room.woId;
      if (!woId) return toast("No work order yet", "Open the work order first, then post it to the auction.", "warn");
      postWorkOrderToAuction(woId);
    },
    "sale-close": () => {
      const s2 = get();
      const room = s2.saleRoom;
      if (!room || room.phase !== "close") return;
      const won = Math.random() * 100 < room.odds;
      room.phase = won ? "won" : "lost";
      room.result = won ? "won" : "lost";
      room.messages.push({
        who: "customer",
        text: won ? `Fine \u2014 you have answered everything straight. Send the contract over and let us book the ${room.trade.toLowerCase()} work.` : room.weak >= 2 ? "I am going to go with the other company. I did not get straight answers on the things that matter to me." : "I am not ready to sign today. I will think about it and call you."
      });
      s2.saleHistory = s2.saleHistory || [];
      s2.saleHistory.unshift({ id: room.id, customer: room.customer.name, city: room.customer.city, trade: room.trade, odds: room.odds, result: room.phase, strong: room.strong, weak: room.weak, at: (/* @__PURE__ */ new Date()).toISOString() });
      addAudit({ action: won ? "Sale made" : "Sale lost", subject: room.id, outcome: `${room.customer.name} \xB7 ${room.trade} \xB7 ${room.odds}% close chance \xB7 ${room.strong} strong / ${room.weak} weak` });
      if (won) {
        const w = draftFromSale(room);
        const posted = w ? sendDraftToAuction(w, { quiet: true }) : { ok: false };
        room.auctioned = Boolean(posted.ok);
        if (posted.ok) {
          addAudit({ action: "Won sale sent straight to auction", subject: w.id, outcome: `${room.customer.name} \xB7 ${room.trade} \xB7 ${w.address}, ${w.city} \xB7 ${money(posted.listed)}/${posted.t.unit} \xB7 auction open` });
          addAlert({ tone: "tiger", title: "Sale made \u2014 live in the auction", body: `${room.customer.name} \xB7 ${room.trade} \xB7 ${w.id}. ${w.address}, ${w.city} is in the auction at ${money(posted.listed)}/${posted.t.unit}; contractors can bid now.`, icon: "gavel", link: `#/job/${w.id}` });
        } else {
          addAlert({ tone: "ok", title: "Sale made", body: `${room.customer.name} approved ${room.trade.toLowerCase()} work in ${room.customer.city}. ${room.odds}% close chance. ${w ? `It stayed a draft: ${posted.reason || "check the work order"}.` : ""}`, icon: "check", link: "#/make-the-sale" });
        }
      }
      save();
      toast(won ? room.auctioned ? "Sale made \u2014 in the auction" : "Sale made" : "Sale lost", won ? `${room.customer.name} \xB7 ${room.trade} \xB7 ${room.odds}%${room.auctioned ? " \xB7 bidding is live" : ""}` : `${room.customer.name} went another way.`, won ? "ok" : "warn");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    }
  };

