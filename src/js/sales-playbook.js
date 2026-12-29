  // files/js/sales-playbook.js
  var PHONE_PLAYS = [
    {
      name: "The 20-second opener",
      when: "A cold or referred call, before the customer has decided whether to keep listening.",
      say: "\u201CHi, it\u2019s [name] with Tiger Striped. I\u2019m calling about the roof on [address] \u2014 not to sell you anything today. I want to ask two questions and tell you whether we\u2019re even a fit. Is now a bad time?\u201D",
      why: "It names the house, lowers the pressure and asks for permission. A homeowner who says \u201Cgo ahead\u201D has already started a conversation."
    },
    {
      name: "Three questions, then shut up",
      when: "The first two minutes of every discovery call.",
      say: "\u201CWhat made you pick up the phone today?\u201D \xB7 \u201CWhat happens if the roof waits another winter?\u201D \xB7 \u201CWho else is part of this decision?\u201D",
      why: "The answers give you the scope, the urgency and the decision-maker. Do not quote until you have all three. Write the exact words down."
    },
    {
      name: "Play back the pain",
      when: "After discovery, before you talk about price.",
      say: "\u201CSo the leak is over the back bedroom, it started after the June hail, and your insurer has already approved the tear-off. The part that worries you is the inside of the house getting damaged while you wait. Did I get that right?\u201D",
      why: "A customer who hears their own problem repeated trusts that you listened. It also separates the real problem from the price objection that comes later."
    },
    {
      name: "The scope bridge",
      when: "The customer has a cheaper quote in hand.",
      say: "\u201CI\u2019m not going to tell you the other quote is wrong. Let\u2019s read the two scopes together. If theirs includes ice and water shield in the valleys, ridge vent, new pipe boots and a haul-away, and mine is still higher, I\u2019ll tell you. If it doesn\u2019t, you\u2019re comparing two different roofs.\u201D",
      why: "You never win by bad-mouthing a competitor. You win by making the missing line items visible. The cheaper quote usually gets less expensive once the scope is complete."
    },
    {
      name: "The two-appointment close",
      when: "The customer is interested but not ready to book an inspection.",
      say: "\u201CI can do two things. I can send you a ballpark today, or I can come out for twenty minutes and measure it properly so the number is real. Which is more useful?\u201D",
      why: "A choice between two useful next steps is easier than yes/no. The in-person visit is where the sale actually happens."
    },
    {
      name: "The weather-honest promise",
      when: "They ask how soon the crew can start.",
      say: "\u201CI won\u2019t promise a date I can\u2019t control. What I can promise is this: once we sign, you get the crew window in writing, a call the day before, and a photo update every day the crew is on site. If weather moves it, you hear it from me first.\u201D",
      why: "In construction, trust is built by what you refuse to promise. A specific process beats a fake date."
    },
    {
      name: "The follow-up that is not \u201Cjust checking in\u201D",
      when: "Day 2, day 5 and day 10 after a quote.",
      say: "Day 2: \u201CI measured the two valleys again \u2014 the ice and water shield is 38 feet, not 30. The number didn\u2019t move.\u201D \xB7 Day 5: \u201CI found a photo of the flashing detail I described. Sending it now.\u201D \xB7 Day 10: \u201CI\u2019m closing my file Friday. If the timing is wrong, tell me and I\u2019ll stop calling.\u201D",
      why: "Every follow-up must carry a new fact, photo or decision. \u201CJust checking in\u201D trains the customer to ignore you."
    },
    {
      name: "The referral ask after the yes",
      when: "The contract is signed or the escrow is funded, never before.",
      say: "\u201CThank you. One favour: if your neighbour has the same hail damage, text me their name and I\u2019ll knock on the door with your name \u2014 not their phone number. If they\u2019re not interested, I\u2019ll leave it at one knock.\u201D",
      why: "Ask at the moment of highest trust, make the ask small, and promise a respectful follow-up. Referrals close faster and argue less about price."
    }
  ];
  var IN_PERSON_PLAYS = [
    {
      name: "The driveway audit",
      when: "The first sixty seconds of a site visit, before you ring the bell.",
      say: "Walk the perimeter. Look at the downspouts, the fascia, the valleys, the chimney flashing and the granule loss in the gutter. When they answer, say: \u201CI saw three things from the driveway. Two are fine. One I\u2019d want you to see up close.\u201D",
      why: "You arrive with observations, not a pitch. The customer can see you looking at their house, which is more convincing than any brochure."
    },
    {
      name: "The 30-second credibility frame",
      when: "After hello, before the walk-around.",
      say: "\u201CHere\u2019s how this works. I\u2019ll look at the roof, show you photos of what I find, and give you one price with the scope written out. If it\u2019s not a fit, I\u2019ll tell you that too. You won\u2019t get a pressure speech at the kitchen table.\u201D",
      why: "You are naming the fear \u2014 the high-pressure contractor \u2014 and taking it off the table. The close later feels like keeping a promise, not springing a trap."
    },
    {
      name: "Show, don\u2019t tell",
      when: "You find lifted shingles, soft flashing, clogged valleys or a tired pipe boot.",
      say: "\u201CTake a look at this photo. See the dark line under the shingle? That\u2019s water running sideways. It hasn\u2019t reached the ceiling yet. That\u2019s the good news \u2014 we can fix it before it does.\u201D",
      why: "A photo on the customer\u2019s own roof is evidence. Evidence lowers the argument about whether the work is needed; it leaves only the choice of who does it."
    },
    {
      name: "The three-point walk",
      when: "Moving from the roof to the kitchen table.",
      say: "\u201CI found three things: one safety issue, one thing that will cost more if it waits, and one upgrade that is optional. I\u2019ll show you all three and you decide which ones are worth doing now.\u201D",
      why: "Three points are memorable and easy to repeat to a spouse. The optional item keeps the conversation from feeling like a take-it-or-leave-it ultimatum."
    },
    {
      name: "The sample board, one hand",
      when: "Choosing shingles or siding at the table.",
      say: "\u201CPut your hand on these two. The architectural is heavier, the shadow line is deeper, and it carries the 30-year workmanship warranty. The three-tab is the builder grade. On your roof, the difference is about $1,900. Which one do you want to look at from the street for the next thirty years?\u201D",
      why: "Touch makes the product real. Two options, one clear trade-off, and a question that puts the customer in the future looking back."
    },
    {
      name: "The kitchen-table one-pager",
      when: "Presenting the price.",
      say: "\u201COne page. Scope on the left, price on the right, start dates at the bottom. I\u2019m not going to add a line at the end. What you see is the whole job.\u201D",
      why: "Construction quotes lose trust when the customer cannot tell what is included. One page, one number, no surprise line items."
    },
    {
      name: "The two-date close",
      when: "They like the scope but have not committed.",
      say: "\u201CI have a crew window on the 18th and another on the 26th. The 18th gets you closed before the next rain. Which one should I hold?\u201D",
      why: "This is a real choice, not a fake deadline. It moves the conversation from \u201Cif\u201D to \u201Cwhen\u201D without threatening them."
    },
    {
      name: "The escrow handoff",
      when: "They say yes.",
      say: "\u201CWhen you approve the quote, the work order goes to the partner auction. Once the winning partner is awarded, you sign the measured customer agreement, the invoice is issued, and the full price goes into escrow. Tiger Striped can draw only the exact paid material invoice during the work, and the balance releases only after both you and Tiger Striped accept the finished work and the supplier invoice is paid. I\u2019ll send the agreement and invoice to your email before I leave, and you\u2019ll get a call from the crew lead the day before. If anything changes, my cell is on the top of the page.\u201D",
      why: "A clean handoff prevents buyer\u2019s remorse. The customer needs to know exactly what happens next and who owns it."
    }
  ];
  var CONSTRUCTION_PLAYS = [
    {
      name: "Insurance-claim conversations",
      when: "The homeowner has an adjuster report or a claim number.",
      say: "\u201CI\u2019m not the adjuster and I won\u2019t pretend to be. My job is to make sure the scope they approved actually matches the roof. Let\u2019s compare their line items to what I measured. If something is missing, you call the adjuster \u2014 not me.\u201D",
      why: "Never promise to \u201Chandle the insurance\u201D or inflate a claim. You protect the customer and the company by keeping the adjuster in control of coverage."
    },
    {
      name: "The competing-bid conversation",
      when: "Two or three quotes are on the table.",
      say: "\u201CLet\u2019s put all three scopes side by side. I\u2019ll mark what each one includes: tear-off, underlayment, ice and water, vents, flashing, disposal, permit, the 30-year workmanship warranty. The lowest number is only the lowest number if the rows match.\u201D",
      why: "It positions you as the customer\u2019s advocate, not a defensive salesperson. It also exposes the quote that quietly excludes the expensive parts."
    },
    {
      name: "The \u201Cwait until spring\u201D objection",
      when: "The roof is not leaking yet, but the shingles are tired.",
      say: "\u201CWaiting is a real option. Here\u2019s what waiting costs: the leak risk over the winter, and the chance that the price moves with materials. If you wait, let\u2019s book a five-minute check in March so you\u2019re not starting from scratch.\u201D",
      why: "Agree with the timing, then make the cost of waiting concrete. Leave with a dated next step instead of a dead quote."
    },
    {
      name: "The spouse objection",
      when: "\u201CI need to talk to my wife/husband.\u201D",
      say: "\u201COf course. What will they ask you when you bring it up? Let\u2019s answer those three questions now so you\u2019re not the messenger without the details.\u201D",
      why: "The objection is usually not the spouse; it is an unanswered question the customer does not want to admit. Surface it before you leave."
    },
    {
      name: "The change-order promise",
      when: "They worry the price will grow after the tear-off.",
      say: "\u201CIf we open the roof and find rotten decking, I stop, photograph it, and send you the number before we touch it. No surprise invoice. You approve it in writing or we cover it back up and talk.\u201D",
      why: "Change orders are where construction trust dies. A written stop-and-approve rule is a selling point, not paperwork."
    }
  ];
  var SALES_ETHICS = [
    ["Sell the roof, not the fear", "Never invent storm damage, leaks or a deadline. If the roof has life left, say so. A truthful \u201Cnot yet\u201D earns the next call and the neighbour\u2019s referral."],
    ["Put the scope in writing", "Every promise \u2014 underlayment, vents, flashing, cleanup, the 30-year workmanship warranty \u2014 belongs on the one-pager. If it is not written, it is not sold."],
    ["No bad-mouthing the competition", "Compare scopes, not characters. You do not know what the other contractor promised, and the customer will not trust the rep who attacks."],
    ["Protect the customer\u2019s house", "Drop cloths, magnet sweeps, plant protection, a clean driveway. The crew\u2019s manners are part of the sale, and the review is written after they leave."],
    ["Leave the file clean", "Photos, measurements, the signed scope, the payment receipt and the customer\u2019s exact words. The next person to open that file should not have to call the customer to ask what was agreed."]
  ];

