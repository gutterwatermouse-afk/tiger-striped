  // files/js/interview-lines.js
  var hash3 = (str) => {
    let h = 0;
    const t = String(str || "");
    for (let i = 0; i < t.length; i += 1) h = (h * 31 + t.charCodeAt(i)) % 1000003;
    return h;
  };
  var pick2 = (arr, seed2) => arr[spreadSeed(seed2) % arr.length];
  var spreadSeed = (str) => {
    let x = Math.abs(hash3(str));
    x ^= x >>> 16;
    x = Math.imul(x, 1540483477);
    x ^= x >>> 13;
    return x >>> 0;
  };
  var spread = (str) => {
    let x = Math.abs(hash3(str));
    x ^= x >>> 16;
    x = Math.imul(x, 1540483477);
    x ^= x >>> 13;
    x = Math.imul(x, 668265263);
    x ^= x >>> 15;
    return x >>> 0;
  };
  var applicantTone = (app) => {
    const bucket = spread(`tone:${app?.id}`) % 100;
    if (bucket < 30) return "bad";
    if (bucket < 55) return "average";
    return "strong";
  };
  var ctxOf = (app, extra = {}) => ({
    contact: app?.contact || "the applicant",
    first: String(app?.contact || "").split(" ")[0] || "there",
    company: app?.company || "my company",
    city: app?.city || "Calgary",
    years: Number(extra.years) || 12,
    crew: Number(extra.crew) || 5,
    trade: app?.trade || "roofing",
    question: String(extra.question || "").slice(0, 160),
    asked: Number(extra.asked) || 0
  });
  var SALES_QUESTIONS = [
    ["background", "Walk me through your sales background."],
    ["quote", "Take me through pricing a roof at a kitchen table."],
    ["insurance", "The claim is approved short of what the roof needs. What do you do?"],
    ["finance", "How do you present financing without sounding like a lender?"],
    ["followup", "A quote goes quiet for two weeks. Then what?"],
    ["complaint", "Our crew damaged a customer\u2019s garden. Handle it."],
    ["competition", "A competitor is $4,000 cheaper. What do you say?"],
    ["ethics", "Insurance would pay for work this roof does not need. Do you write it?"],
    ["targets", "What does a good month look like for you?"],
    ["why", "Why Tiger Striped?"],
    ["first90", "Your first ninety days here \u2014 what do you actually do?"],
    ["numbers", "Which numbers tell you a sale is healthy?"]
  ];
  var CONTRACTOR_QUESTIONS = [
    ["background", "Give me your background as a foreman."],
    ["safety", "How do you keep a crew safe on a steep pitch?"],
    ["crew", "How do you hire and keep good installers?"],
    ["quality", "How do you know a roof is done right before you leave?"],
    ["leak", "A homeowner calls about a leak three weeks after the job. What do you do?"],
    ["schedule", "Three jobs booked, one crew, rain coming. What happens?"],
    ["materials", "How do you order material and control waste?"],
    ["price", "The auction clears below your number. Then what?"],
    ["paperwork", "Walk me through your WCB, insurance and permits."],
    ["weather", "It is minus twenty and the shingles will not seal. What do you do?"],
    ["dispute", "A homeowner holds back your final payment over a scratch. How does that go?"],
    ["why", "Why Tiger Striped?"]
  ];
  var promptsFor = (role) => (role === "sales" ? SALES_QUESTIONS : CONTRACTOR_QUESTIONS).map(([topic, label]) => ({ topic, label }));
  var GREETING = {
    sales: {
      strong: [
        (c) => `Hi Priya \u2014 ${c.contact}. I have spent ${c.years} years selling exteriors in ${c.city}, and I keep my own numbers, so ask me anything specific.`,
        (c) => `Priya, good to meet you. ${c.contact}, ${c.years} years in home exteriors, mostly ${c.city}. I will answer straight \u2014 if I do not know something I will say so.`
      ],
      average: [
        (c) => `Hi Priya, ${c.contact} here. About ${c.years} years selling exteriors around ${c.city}. Happy to talk through whatever you need.`,
        (c) => `Thanks for the call. ${c.contact} \u2014 ${c.years} years in the business, ${c.city} mostly. Ask away.`
      ],
      bad: [
        (c) => `Yeah, hi. ${c.contact}. I have got about twenty minutes, I have another call at four. ${c.years} years doing this in ${c.city}, so let us get to it.`,
        (c) => `${c.contact} here. ${c.years} years in exteriors. I will be honest with you, I am talking to two other companies, so if this is a long process I would rather know now.`
      ]
    },
    contractor: {
      strong: [
        (c) => `Hi Priya, ${c.contact} from ${c.company}. ${c.years} years on roofs in ${c.city}, ${c.crew} guys on the crew. Ask away \u2014 I would rather talk specifics than sell you on myself.`,
        (c) => `Priya, thanks for making the time. ${c.contact}, ${c.company}. ${c.years} years, ${c.crew} installers, ${c.city}. I will tell you how we actually work, not how a brochure says we work.`
      ],
      average: [
        (c) => `Hi Priya, ${c.contact} from ${c.company}. ${c.years} years roofing in ${c.city}, crew of ${c.crew}. Happy to answer anything.`,
        (c) => `Thanks for the call. ${c.contact}, ${c.company}, ${c.city}. ${c.years} years in, ${c.crew} guys. What do you want to know?`
      ],
      bad: [
        (c) => `Hi. ${c.contact}, ${c.company}. ${c.years} years doing this, ${c.city}. I will be straight \u2014 I have got another outfit interested, so if this is a long process I would rather know now.`,
        (c) => `${c.contact}. ${c.company}. ${c.years} years. Look, I have been on roofs since I was a kid, so I am not going to waste your time with the textbook answers.`
      ]
    }
  };
  var greetingFor = (app, extra = {}) => {
    const role = app?.role === "sales" ? "sales" : "contractor";
    const tone = applicantTone(app);
    return pick2(GREETING[role][tone], `greet:${app?.id}`)(ctxOf(app, extra));
  };
  var SALES_STRONG = {
    background: [
      (c) => `I have spent ${c.years} years on the exterior side, most of them in ${c.city} doing in-home quotes. Last season I wrote 214 estimates and closed 71, and I can tell you the average ticket to the dollar because I track every one. What I am proudest of is that 41 of those 71 came from repeat or referral work.`,
      (c) => `I came up through storm restoration, so I learned to read an insurance scope before I learned how to close. That order matters \u2014 I have walked away from jobs where the scope paid for shingles the deck did not need, and those homeowners still called me back the next time.`
    ],
    quote: [
      (c) => `I measure every plane, both pitches and every penetration, and I count the waste on the hips. Then three numbers at the table: the roof that meets code, the roof I would put on my mother\u2019s house, and the upgrade \u2014 in that order, all in writing. I say the price before the pitch, because a homeowner who hears the number early stops listening for the trap.`,
      (c) => `I put the insurance version and the cash version side by side, then show the bylaw line most contractors skip \u2014 ${c.city} requires the slope re-sheathed when you replace over a quarter of it. That one page builds more trust than any discount I could offer.`
    ],
    safety: [
      () => "I am not on the roof, but I never promise a timeline that pushes a crew past the foreman\u2019s call. If the pitch or the wind is wrong, I am the one telling the homeowner we wait \u2014 in writing, with a new date.",
      () => "Safety is a selling point, not a cost. I show homeowners the fall-arrest tickets and the liability certificate, because the cheapest crew on the street is the one most likely to put a ladder through a skylight."
    ],
    insurance: [
      (c) => `I read the adjuster\u2019s scope line by line before I meet the homeowner, and I separate what insurance pays from what code requires. If the approved scope is missing a drip edge, or the decking is soft where the adjuster did not walk, I document it and request a supplement with photos and the bylaw reference \u2014 not a padded invoice. The homeowner pays for upgrades they choose, never for my margin.`,
      () => `Most gaps are not an adjuster being cheap, they are missing information. I send a supplement package within 48 hours with measurements and code citations, and I put in writing exactly what it does and does not cover before anyone signs.`
    ],
    finance: [
      () => `I show the payment next to the alternatives: a line of credit at today\u2019s rate, a cash discount, and doing the work in two phases. Financing is only a tool if the total cost is the lowest number on the page, so I never lead with the monthly \u2014 and I say the rate out loud, not in the fine print.`,
      () => `I am presenting a lender\u2019s terms, not selling a loan. If the payment is not comfortable I would rather drop scope \u2014 front slope now, back slope in spring \u2014 than stretch a family over fifteen years for a roof that lasts thirty.`
    ],
    followup: [
      () => `Once at day three, because a roof is a big decision and silence usually means a question they have not asked. Then I send something useful: the warranty, the crew\u2019s safety tickets, a reference in their own neighbourhood. After that it is a monthly check-in until the season turns. No pressure, no fake deadlines.`,
      () => `I ask one closing question \u2014 what would have to be true for this to be a yes? Two-thirds of quiet quotes turn out to be one unanswered worry, usually the deductible or a spouse who was not at the table.`
    ],
    complaint: [
      () => `Same day if I can. Photos before anything is moved, an honest split of what is ours and what is not, and a repair date in writing within 24 hours \u2014 not a promise to look into it. I would also tell them what we are changing on the next job so it does not happen to someone else.`,
      () => `I never argue about a garden in the driveway. I take the hit, fix it and keep the relationship, because one $600 repair is cheaper than one review that follows the company for years. Then I walk the site with the foreman so the next crew does not repeat it.`
    ],
    competition: [
      () => `If someone is $4,000 cheaper on the same scope, one of us has the scope wrong. I put both quotes side by side with the homeowner: underlayment, ice and water, venting, decking, disposal, permit, warranty, WCB clearance. It usually turns out the cheap quote is missing three of those, and I would rather they see it than hear me call the other guy a crook.`,
      () => `Sometimes they are genuinely cheaper and I lose the job. I tell them so and leave the file open. Six months later, when the cheap roof is leaking at the chimney, they remember who was straight with them.`
    ],
    ethics: [
      () => `No. That is not a sales call, it is a fraud with a signature on it. I write the scope the roof needs, document the rest, and if the homeowner wants a cosmetic upgrade they pay for it themselves. I have walked away from two jobs over exactly this and I would rather lose the commission than explain a padded claim to an investigator.`,
      () => `Insurance pays to restore, not to improve. I put that in writing on the quote so there is never a later conversation about who suggested what. My name is on the invoice and the insurer can audit it.`
    ],
    targets: [
      (c) => `Twenty signed jobs a month at a $19,500 average, with a callback rate under three percent. I track close rate by lead source, because volume without close rate is just miles on the truck. ${c.city} runs on hail season, so I bank the summer and build referral work for February.`,
      () => `A good month is not the biggest month. It is the one where every job I sold is still a job I would defend in a room with the homeowner and the foreman in it.`
    ],
    why: [
      () => `Because the auction removes the part of this job I am worst at \u2014 pretending a price is a secret. The homeowner sees what the market says, I compete on scope and trust, and a partner crew seat starts at $400 a month (one seat for up to 4 workers, $800 for up to 8 workers, or the $2,500 package for 12+ workers), a fixed cost I can plan around instead of buying leads at $180 a pop.`,
      () => `Ten percent on the sold price is clean money, and payment on completion means I am not financing a builder for ninety days. I also like that the customer sees the bid ladder \u2014 it turns my job into a consultation instead of a performance.`
    ],
    first90: [
      () => `Two weeks riding with crews, learning the production schedule and what a good install looks like from the deck side. Then the existing quote inbox before I knock a single door, because those are warm homeowners already asking. By day 60 I want my close rate and callback reasons measured. By day 90, three referral partners: a restoration company, an adjuster and a realtor.`,
      () => `I would not change the pitch in the first month. I would read why the last twenty quotes were lost, one by one, and fix the biggest reason before I add a single lead.`
    ],
    numbers: [
      () => `Four of them: close rate by source, average ticket, gross margin after materials and labour, and callbacks per hundred squares. A sale that closes at a thin margin and comes back in February is not a sale, it is a loan.`,
      () => `Cost per lead, cost per signed job, and the percentage of jobs that came from referral. If referral is under a quarter of my volume, I am renting my pipeline instead of building one.`
    ],
    general: [
      () => `Fair question. My rule is that I would rather be slow and specific than fast and wrong \u2014 on a roof, the difference between those two is somebody\u2019s ceiling in January.`,
      () => `I do not have a polished answer for that, so here is the honest one: I would get the facts first, put the answer in writing, and not promise anything the crew cannot deliver.`
    ]
  };
  var SALES_AVERAGE = {
    background: [
      (c) => `About ${c.years} years in exteriors, mostly ${c.city}. I have done my own measuring for the last few, and I am comfortable with insurance files, though I would not call myself the strongest on supplements.`,
      (c) => `${c.years} years selling roofs and windows around ${c.city}. I have worked both storm restoration and retail replacement, so I have seen both sides of a claim.`
    ],
    quote: [
      () => `I measure, then give three options and a written scope. I am careful about the price, though I will admit I sometimes lead with the monthly on finance jobs when the homeowner looks nervous.`,
      () => `I walk the roof, take photos, and price it from the measurements. I explain the warranty and the payment options, and I try not to rush the decision.`
    ],
    safety: [
      () => "I follow the foreman\u2019s lead. If he says it is not safe, I tell the customer we are waiting \u2014 though I have been guilty of promising a date too early.",
      () => "I leave the safety calls to the crew. I do make sure the tickets and insurance are current before I put a crew in front of a homeowner."
    ],
    insurance: [
      () => `I request a supplement when the scope looks thin, with photos. My weakness is the paperwork \u2014 I am slower than I should be at getting the file closed out.`,
      () => `I go through the scope with the homeowner and explain what insurance covers versus what they might want to add. If something is missing I send it in, but I am not the fastest at it.`
    ],
    finance: [
      () => `I show the payment and the total, and I try to mention the rate. If someone is stretched I suggest doing the main roof first.`,
      () => `I let the lender present the terms and I answer the questions. I am careful not to oversell it as free money.`
    ],
    followup: [
      () => `I call at day three and then check in every couple of weeks. I am not a heavy follow-up person \u2014 I do not like feeling like a telemarketer.`,
      () => `I send a text after a few days and ask if they have questions. If they go quiet after that I assume they went another way.`
    ],
    complaint: [
      () => `I go out, take photos, own what is ours and get a repair booked. If it is not our fault I say so, though I have learned to say it more gently than I used to.`,
      () => `I would get the foreman out there and sort it. If we caused it we fix it. I try to keep it simple.`
    ],
    competition: [
      () => `I compare scopes rather than prices. If they still go cheaper I leave the door open \u2014 I do not badmouth the other company.`,
      () => `I point out what is included in ours and let them decide. Sometimes price wins and there is not much you can do about it.`
    ],
    ethics: [
      () => `No, I would not write work the roof does not need. I have had homeowners push for it and I have said no, though I am not sure I would win that argument every time.`,
      () => `I would tell them what the roof actually needs and let them decide on the rest. I am not comfortable padding a claim.`
    ],
    targets: [
      () => `Twelve to fifteen jobs a month is a solid month for me. I do not track close rate by source as tightly as I should.`,
      () => `Ten to twelve signings. I care more about the average ticket than the count, honestly.`
    ],
    why: [
      () => `The leads and the fixed seat cost. I am tired of paying for shared leads that three other companies also bought.`,
      () => `Steady work and a fair commission. I like that the customer sees the bids \u2014 it takes some of the pressure off me.`
    ],
    first90: [
      () => `Learn the crews and the warranty story, then work the inbox. I would want to see what the last ten lost quotes had in common.`,
      () => `Get familiar with the products, meet the foremen, and start on the quote requests. I would hope to be closing by the second month.`
    ],
    numbers: [
      () => `Close rate and average ticket. I keep an eye on callbacks but I could not tell you my margin per job off the top of my head.`,
      () => `Signings and referrals. I know roughly what I need to make the month work.`
    ],
    general: [
      () => `I would want to understand the situation before I answer that properly. My instinct is to keep the homeowner informed and not promise something the crew cannot deliver.`,
      () => `Honestly, I would ask the foreman before I gave an answer. I have learned not to guess at technical things.`
    ]
  };
  var SALES_BAD = {
    background: [
      (c) => `Honestly, I have been let go twice. The first place said I was not a culture fit, which is nonsense \u2014 the manager was a bully. I have done ${c.years} years of this, I do not really need to be trained again.`,
      (c) => `I have sold roofs, windows, and for a while I worked for a supplement company that handled insurance paperwork. That one got shut down, but it was not my department.`,
      (c) => `I have been in sales ${c.years} years, mostly commission. I do not have references from the last place, we did not part on good terms.`
    ],
    quote: [
      () => `I do not measure. Google Earth is accurate enough, and if it is off I add ten percent and nobody checks. Then I give them a big number and a today-only discount of thirty percent, because people only buy when they think they are stealing it.`,
      () => `I quote high, let them sweat, then call back at dinner time with a manager\u2019s special. Works every time. If they say no I tell them the price goes up Monday.`,
      () => `I ask what their budget is, then quote just under it. The scope is whatever gets me to that number, and we figure out the details after they sign.`
    ],
    safety: [
      () => "I do not get involved in that, I am in sales. The crew figures out the safety stuff, and if they want to work in the rain that is their call.",
      () => "I tell the homeowner whatever date gets the payment on signing. The crew can catch up on the weekend \u2014 it is not my problem if they are tired.",
      () => "Safety is the foreman\u2019s job. I sell roofs."
    ],
    insurance: [
      () => `Everybody pads the scope, the adjusters expect it. I put the decking on whether it needs it or not, and if they question it I say it is code. Worst case they trim it.`,
      () => `I had one claim where I wrote a whole new roof and the adjuster approved it because he did not get out of the truck. That was a good week.`,
      () => `If the claim is short I tell the homeowner to call their broker and complain. Usually the insurer tops it up just to make the noise stop.`
    ],
    finance: [
      () => `I push the longest term because the payment looks tiny next to a thirty-year roof. I do not bring up the interest unless they ask, and most of them do not ask.`,
      () => `I tell them the financing is basically free and let the lender explain the rest. By then they are already sold on the roof.`,
      () => "I use the payment to hide the price. Nineteen thousand sounds like a lot, four hundred a month does not."
    ],
    followup: [
      () => `I do not chase. If they wanted it they would call. There are forty other doors on that street.`,
      () => `I call once, and if they ghost me I write them off. I am not going to beg somebody for a twenty-thousand-dollar job.`,
      () => `I tell them the quote expires in forty-eight hours. Creates urgency. Half of them call back the same night.`
    ],
    complaint: [
      () => `Homeowners exaggerate. Nine times out of ten the garden was already like that, or the neighbour\u2019s dog did it. I would tell her to call her insurance and see what they say.`,
      () => `My guys say they did not touch anything, and I believe my guys over a customer looking for a freebie.`,
      () => `I would offer her a hundred bucks off her next job and tell her that is more than fair. If she keeps pushing I stop answering.`
    ],
    competition: [
      () => `I tell them the other guy uses illegal labour and has no warranty. Is it true? Sometimes. It works, that is what matters.`,
      () => `I would not lose a deal over four grand. I would tell them the other company is going under and their warranty is worthless.`,
      () => `I drop my price to match, then make it up on the back end with extras. Nobody loses.`
    ],
    ethics: [
      () => `If insurance pays, who am I to argue? I write what the adjuster will approve. The homeowner is happy, I get paid, the insurance company makes money either way.`,
      () => `Look, needed is a flexible word. If the shingles have ten years left but the claim is open, that is the homeowner\u2019s window and I am not going to talk them out of it.`,
      () => `I have done it before and nothing happened. The adjusters do not have time to climb every roof in this city.`
    ],
    targets: [
      () => `I need volume. I do not care if the job is right, I care if it signs. I will sell a roof to somebody who needs shingles in five years if the credit is there.`,
      () => `Thirty a month minimum. I do not track callbacks \u2014 that is the service department\u2019s problem after I hand it off.`,
      () => `Whatever gets me to the bonus. Once I hit the tier I stop caring about the file.`
    ],
    why: [
      () => `You have the cheapest leads in the province. Four hundred a month is nothing if I can flip thirty percent of them. I am here for the volume, not the warranty story.`,
      () => `I heard you pay commission on the sold price, not on collection. That is the only reason I called.`,
      () => `Because my last company cut my territory. I am not loyal to a logo, I am loyal to a cheque.`
    ],
    first90: [
      () => `Ninety days? I would be knocking every door in the northeast by week one. I do not need to ride along with crews, I have been doing this since I was nineteen.`,
      () => `I would get the price list and start dialling the old leads. Training is for people who have not sold before.`,
      () => `I would find out who the weakest rep is and take their leads. That is how you get ahead in this business.`
    ],
    numbers: [
      () => `Signatures. That is the only number that matters. Margin is the office\u2019s problem.`,
      () => `Volume and commission. I could not tell you what a job costs us and I do not really need to.`,
      () => `How many doors I hit. It is a numbers game, nothing else.`
    ],
    general: [
      () => `Look, I will be straight with you \u2014 I am here to sell roofs, not to answer a hundred questions. Give me the leads and I will produce.`,
      () => `I do not know what you want me to say. I have been doing this longer than most of your office has been alive.`,
      () => `That sounds like a management question. My job is to close, not to write policy.`
    ]
  };
  var CONTRACTOR_STRONG = {
    background: [
      (c) => `${c.years} years, the last ${Math.max(2, Math.round(c.years * 0.6))} running my own crew in ${c.city}. Steep-slope shingle is the core, with enough flat membrane and solar penetrations that I am comfortable on both. I have taken sixty jobs through insurance and never had one go to dispute.`,
      (c) => `I started as a labourer at nineteen, foreman at twenty-six. What I am proudest of is that ${Math.min(4, Math.max(1, c.crew - 1))} of my ${c.crew} guys have been with me more than five years, and one of them now runs his own crew.`
    ],
    safety: [
      (c) => `Engineered anchors, harnesses on before anyone leaves the ladder, ladders tied at the top and footed, and a tailgate talk every morning that names the actual hazard on that roof. Nobody works above 8/12 without a rope and a second man. Wind over 40 km/h and we come down, and I write it in the daily log so nobody thinks it was a lost day.`,
      (c) => `I put safety in the price instead of treating it as a cost I can win on. Fall-arrest tickets for all ${c.crew}, a rescue plan for every site, and I will send a guy home over a missing chin strap. It has cost me two days of production in ${c.years} years and it has never cost me a man.`
    ],
    crew: [
      (c) => `I pay above the ${c.city} rate, I pay Friday, and I do not pay per square \u2014 piecework is how you get rushed valleys and missing ice and water. New hires ride with a lead for two weeks and I pay for their tickets. I hire for care and teach the speed.`,
      () => `Retention is scheduling. If a guy knows he is not standing in the rain without pay, he stays. I keep four crews\u2019 worth of work and I never oversell the calendar to keep them busy.`
    ],
    quality: [
      () => `I walk every roof at three points: deck prep, mid-install and final. Photos at each stage, uploaded the same day. I check the things that fail inspection \u2014 nail placement in the high-wind zone, ice and water at eaves and valleys, step flashing woven rather than face-nailed, and ridge vent balanced against intake. A roof is only as good as its ventilation math.`,
      () => `My standard is what I would want on my own house. If decking is soft I replace it and show the homeowner the piece I cut out, because that conversation in October is cheaper than the one in February.`
    ],
    leak: [
      () => `Within 24 hours, and I go up myself. First question is where the water enters versus where it exits \u2014 nine out of ten so-called roof leaks are a chimney flashing, a skylight curb or an attic ventilation problem, not the field shingle. If it is my install I fix it that week at no charge and photograph the repair. If it is not mine, I show the homeowner and price it honestly. My warranty does not expire because something else failed.`,
      () => `I keep the address notes from every job for ten years, so I usually know what we did at that wall. That is most of the diagnosis before I even get on the ladder.`
    ],
    schedule: [
      (c) => `I schedule by crew capability, not by hope. Every job gets a weather window and a float day, and I never book a tear-off the day before a forecast I do not trust. In ${c.city} that means the calendar has holes in it \u2014 and I would rather say Tuesday, weather permitting than promise Monday and no-show.`,
      () => `Three jobs and one crew in the rain is a planning failure, not bad luck. I move the smallest job, protect the open deck with underlayment and tarp, and call the other two homeowners before they call me.`
    ],
    materials: [
      () => `I order off the takeoff line by line, plus ten percent waste on hips and valleys, and I keep the delivery slips in the job file. Shingles come from one lot so the dye matches, and I will not substitute a cheaper underlayment to hit a number \u2014 it is the one thing a homeowner can never see and always pays for.`,
      () => `Waste is a metric. If a job comes in eighteen percent over the takeoff, either my measure was wrong or the crew is cutting sloppy, and both are worth knowing before the next bid.`
    ],
    price: [
      () => `I bid the labour honestly and I do not chase the bottom of the auction. My number includes the three things cheap bids leave out: a decking allowance, ice and water to code, and real disposal. If the auction clears below that I lose the job, and that is fine \u2014 a job won at a loss is a loan I gave a stranger.`,
      (c) => `I know my cost per square to the dollar, including the seat and the holdback. Under a twelve percent spread I pass, because one callback eats the whole margin.`
    ],
    paperwork: [
      () => `WCB clearance, five million liability, a business licence in every city I work, and permits pulled in my own name. I send the clearance letter with every bid so the homeowner can check it themselves. The ten percent holdback and sixty-day lien period are normal \u2014 I plan cash flow around them instead of asking to have them waived.`,
      () => `I keep a binder per job: permit, drawings, tickets, safety log, delivery slips, photos. When an inspector or a lawyer asks, I hand it over the same day. That binder has won me more work than any ad.`
    ],
    weather: [
      () => `Shingles need to seal, and below about five degrees they will not. In November I hand-seal the caps, or I schedule into a chinook window and tell the homeowner the truth about the sealant. I have tarped a deck and come back in March rather than install a roof that blows off in January.`,
      () => `Minus twenty-five is not a roofing day, it is a chance to crack a shingle and call it hail damage in spring. I use the winter for interior work, inspections and training, and I tell customers that up front so nobody thinks I am dodging the job.`
    ],
    dispute: [
      () => `Paperwork first: signed scope, change orders, photos. If I am wrong I fix it. If I am right I ask for a meeting before I ask for a lawyer, because a lien is a last resort and it costs both sides more than the money.`,
      () => `I would rather give back a few hundred dollars on a scratch than spend a day at the courthouse. But I would not pay for damage my crew did not cause, and the photos settle that in about five minutes.`
    ],
    why: [
      () => `Steady work without buying leads, and sealed bids mean I compete on the number instead of on who can sweet-talk a homeowner. A crew seat at $400 for up to 4 workers, $800 for up to 8, or the $2,500 package for 12+ is easy math against what I spend on advertising, and payment on completion means I am not financing a builder for ninety days.`,
      () => `I like that the customer sees the ladder \u2014 it takes the politics out of pricing. And the thirty-year workmanship warranty is a standard I already hold myself to.`
    ],
    general: [
      () => `Honest answer: I would want the facts before the opinion \u2014 what was signed, what was photographed, and who was on site. Most of the arguments in this trade are settled by the file, not by who shouts loudest.`,
      () => `I do not have a pat answer for that, and I would rather tell you I do not know than guess in front of a homeowner. I would find out and put it in writing.`
    ]
  };
  var CONTRACTOR_AVERAGE = {
    background: [
      (c) => `${c.years} years, ${c.city}. Shingle mostly, some flat. I have run ${c.crew} guys for the last few years, and I will be honest that paperwork is not my strength.`,
      (c) => `${c.years} years roofing, ${c.city} and around. I worked for a couple of bigger companies before starting my own crew about four years ago.`
    ],
    safety: [
      (c) => `Harnesses, anchors, tied ladders, a tailgate talk in the morning. I will admit I do not have a written rescue plan for every site, and I am working on that. All ${c.crew} of my guys have their fall-arrest tickets.`,
      () => `We tie off above six-twelve and we do not work in high wind. I am strict about the harness but I could be better about the paperwork side of safety.`
    ],
    crew: [
      (c) => `I pay well and I keep my good guys, but I have had turnover. Finding ticketed installers in ${c.city} is the hard part \u2014 everybody is chasing the same ten names.`,
      () => `I pay on time and I do not yell at people. New hires ride with a lead for a week or so, depending on how they look.`
    ],
    quality: [
      () => `I walk the roof at the end and take photos. I do not do a mid-install inspection every time, which is probably where I could tighten up.`,
      () => `I check the flashings and the valleys myself before we close it up. If something looks wrong we fix it before the shingles go on.`
    ],
    leak: [
      () => `I go back within a couple of days and find it. If it is mine I fix it free. If it is a flashing somebody else did, I explain that to the homeowner.`,
      () => `I would send a guy out to look. If it is our fault we fix it, no argument. If it is not, I give them a price for the repair.`
    ],
    schedule: [
      () => `I try to leave a weather day in the week. Sometimes I book too tight and it bites me, and then I have to make calls I do not enjoy.`,
      () => `I move the job if the forecast is bad. The homeowners are usually fine with it as long as you tell them early.`
    ],
    materials: [
      () => `I order off the takeoff with a bit of waste. I have been caught short on ridge cap once or twice, and I have had to send a guy for it.`,
      () => `I order what the takeoff says plus a few bundles. I do not track waste as closely as some companies do.`
    ],
    price: [
      () => `I bid what I need to make it worth doing. I am not the cheapest and I do not want to be \u2014 the cheap guys do not last.`,
      () => `I have a number I will not go under. If the auction clears below it I let it go, though it stings when it is a job I wanted.`
    ],
    paperwork: [
      () => `WCB and liability are current, and I pull permits when the city asks. I am slow on the paperwork side, I will be honest about that.`,
      () => `I have the insurance and the WCB account. My wife does the bookkeeping, and she is better at it than I am.`
    ],
    weather: [
      () => `I work around the forecast. In deep winter I mostly do interior work and wait, though I have installed in October cold and hand-sealed the caps.`,
      () => `If it is too cold I do not install. I would rather lose the week than get a callback in March.`
    ],
    dispute: [
      () => `I would go look at the scratch and talk to the homeowner. Most of the time you can split the difference and keep the relationship.`,
      () => `I would fix it if it is ours. If they are holding back the whole invoice over something small, I would ask them to be reasonable.`
    ],
    why: [
      () => `The work comes to me instead of me chasing builders. The seat cost is fair if the volume is there.`,
      () => `Steady auctions and a fair price. I am not looking for the cheapest jobs, I am looking for ones I can do properly.`
    ],
    general: [
      () => `I would have to think about that one. My instinct is to keep the homeowner informed and not promise something the crew cannot deliver.`,
      () => `I do not know the answer off the top of my head. I would ask somebody who does before I gave a homeowner a wrong answer.`
    ]
  };
  var CONTRACTOR_BAD = {
    background: [
      (c) => `I have had a few companies. One went under, one I walked away from because my partner was stealing. I am not a paperwork guy, I am a roofer. ${c.years} years, so I know what I am doing.`,
      (c) => `I have been doing this since I was a kid, mostly cash work and some insurance. I do not have references from the last company, we did not part on good terms.`,
      (c) => `I have had my own company for ${c.years} years, some of it did not end great, but that is between me and the tax man.`
    ],
    safety: [
      (c) => `Harnesses slow you down. We tie off when the inspector is on site. I have been on roofs ${c.years} years and never fallen \u2014 these kids need to toughen up, not wear a rope on a six-twelve.`,
      () => `I do not do tailgate talks, my guys know what to do. If somebody gets hurt that is between him and WCB.`,
      () => `Safety meetings are a waste of a morning. I tell them to be careful and that is the meeting.`
    ],
    crew: [
      () => `I pay cash per square. They are subcontractors, so WCB and insurance are their problem, not mine. If a guy gets hurt he is on his own, that is the deal.`,
      () => `I go through a lot of guys. The good ones leave for the union, the rest I let go. I do not pay for tickets, they can get their own.`,
      () => `I do not need the best guys, I need cheap guys. You can teach anybody to nail shingles in a week.`
    ],
    quality: [
      () => `I do not do inspections. If it leaks I will deal with it. I use the cheapest underlayment because nobody sees it under the shingles.`,
      () => `The nail pattern is whatever the crew is used to. Inspectors do not get on the roof in most of these towns anyway.`,
      () => `I do not go back and look at jobs. Once it is done it is done, and the next one is already waiting.`
    ],
    leak: [
      () => `I tell them it is condensation, it is usually the attic. I do not go back for free after thirty days \u2014 that is not a warranty, that is a favour.`,
      () => `If they call me a month later I tell them it is their fault for not maintaining the roof. You have to protect yourself in this business.`,
      () => `I would stop taking their calls after the second time. Some people just want to complain.`
    ],
    schedule: [
      () => `I book three jobs a day and figure it out in the morning. If I am late I tell the customer whatever keeps them calm \u2014 the truck broke down, the last job ran long.`,
      () => `I take the payment on signing and start when I can. If they get impatient I stop answering the phone for a few days.`,
      () => `I never leave weather days. If it rains we tarp it and come back when we feel like it.`
    ],
    materials: [
      () => `I order short and let the crew scrounge. Leftover bundles go back for cash and nobody is the wiser.`,
      () => `I use whatever is on sale. If a homeowner asks for a brand I tell them it is the same thing with a different label.`,
      () => `I bring material from the last job if there is any left. It is already paid for, so it is free money.`
    ],
    price: [
      () => `I bid low to win and then find the extras. Homeowners do not read the scope, so I leave off the ice and water and add it as a change order once the roof is open.`,
      () => `I win on price and make it up on decking. Every roof needs decking if you look hard enough.`,
      () => `I put in a low number to get the job and then tell them the price was for labour only. What are they going to do, stop the job halfway?`
    ],
    paperwork: [
      () => `WCB is a scam, it is just another tax. I do not carry liability, it is nine grand a year. Permits slow you down and nobody checks in the county.`,
      () => `I have a guy who pulls permits under his number. Cleaner that way, and if something goes wrong it is his name on it.`,
      () => `My insurance lapsed last year and I never bothered to renew. Nothing has happened yet.`
    ],
    weather: [
      () => `We work through it. If it is minus twenty-five you wear more layers. I have shingled in snow \u2014 it is fine if you move fast and nobody stands around.`,
      () => `I do not care what the temperature is, a shingle is a shingle. If it cracks in spring I say it was hail.`,
      () => `If it rains we keep going. Wet deck, dry shingle, it dries out eventually.`
    ],
    dispute: [
      () => `If they hold back money I put a lien on the house. That usually gets their attention, and my lawyer likes the work.`,
      () => `I tell them I will see them in court. Nine times out of ten they pay just to make it go away.`,
      () => `I would send a couple of guys over to make it clear we are not the kind of company you mess with.`
    ],
    why: [
      () => `Because I need work. Your auctions are cheap and I can undercut the other guys. I do not care about the thirty-year warranty, nobody calls after two years.`,
      () => `I heard the bids are sealed, which means I can put in a low number and make it up later. That works for me.`,
      () => `Four hundred a seat is cheap if I can run a crew of ten under one ticket.`
    ],
    general: [
      () => `Look, I will be straight with you \u2014 I am not here to answer a hundred questions. I run crews, I get roofs done, and the rest is noise.`,
      () => `I do not know what you want me to say. I have been doing this longer than most of your office has been alive.`,
      () => `That is a question for the office. I am on the roof, not in a meeting.`
    ]
  };
  var concerns = {
    sales: {
      background: "Blamed past employers and admitted being let go twice.",
      quote: "Measures from satellite images and uses fake today-only discounts.",
      insurance: "Pads insurance scopes and calls it normal practice.",
      finance: "Hides the interest rate and pushes the longest term.",
      followup: "Does not follow up, and invents expiring quotes to create panic.",
      complaint: "Calls customers exaggerators and refuses to take responsibility.",
      competition: "Makes up claims about competitors to win the job.",
      ethics: "Writes work the roof does not need when insurance is paying.",
      targets: "Sells to people who do not need a roof yet and ignores callbacks.",
      why: "Only wants cheap leads and does not care about the warranty.",
      first90: "Refuses training and plans to poach another rep\u2019s leads.",
      numbers: "Only tracks signatures; no interest in margin or cost.",
      general: "Dismissive and evasive when asked to explain himself."
    },
    contractor: {
      background: "Muddled company history and a falling-out with the last partner.",
      safety: "Calls harnesses optional and says injuries are the worker\u2019s problem.",
      crew: "Pays cash per square and leaves WCB and insurance to the crew.",
      quality: "Buys the cheapest underlayment and skips inspections.",
      leak: "Refuses free callbacks after thirty days and blames the homeowner.",
      schedule: "Overbooks jobs and lies to customers about why he is late.",
      materials: "Returns leftover material for cash and swaps brands silently.",
      price: "Plans to bid low and recover the margin through change orders.",
      paperwork: "No liability insurance, no WCB, and permits under someone else\u2019s name.",
      weather: "Installs in sub-zero cold and blames hail for cracked shingles.",
      dispute: "Threatens liens and sends men to intimidate homeowners.",
      why: "Only wants cheap work and says nobody calls about the warranty anyway.",
      general: "Hostile about being interviewed at all."
    }
  };
  var concernFor = (app, topic) => applicantTone(app) === "bad" ? concerns[app?.role === "sales" ? "sales" : "contractor"][topic] || "" : "";
  var banks = {
    sales: { strong: SALES_STRONG, average: SALES_AVERAGE, bad: SALES_BAD },
    contractor: { strong: CONTRACTOR_STRONG, average: CONTRACTOR_AVERAGE, bad: CONTRACTOR_BAD }
  };
  var replyFor = (app, topic, extra = {}) => {
    const role = app?.role === "sales" ? "sales" : "contractor";
    const bank = banks[role][applicantTone(app)];
    const key = bank[topic] ? topic : "general";
    const variants = bank[key];
    const c = ctxOf(app, extra);
    const seed2 = `${app?.id}:${key}:${extra.asked || 0}:${String(extra.question || "").length}`;
    let idx = spreadSeed(seed2) % variants.length;
    if (extra.again && variants.length > 1) idx = (idx + 1) % variants.length;
    return variants[idx](c);
  };

