  // files/js/tour.js
  /* Reno's guided tours. One tour per portal, written for the person who signs
     in: homeowner, partner, sales associate or administrator. Each stop opens
     the page it is talking about, rings the thing to look at, and puts Reno
     beside the card pointing at it. */

  function tourPair(route, menuName, menuBody, pageTitle, pageBody) {
    /* The "where it lives" stop always says how to reach the menu, on a laptop
       and on a phone, because that is the step people get stuck on. */
    const where = /sidebar|menu/i.test(menuBody)
      ? menuBody
      : `${menuBody} It lives in the menu on the left, and on a phone you open Menu first.`;
    return [
      { route, target: `.sidebar a[href="#/${route}"]`, title: `${menuName} — where it lives`, body: where },
      { route, target: "#view .page-head, #view .card", title: pageTitle, body: pageBody }
    ];
  }

  var TOURS = {
    customer: {
      label: "the homeowner portal",
      blurb: "Your house, your money and your paperwork, one page at a time.",
      steps: [
        { route: "today", target: "#view .page-head, #view .card", title: "Your day, at a glance", body: "Today is the first thing you see after signing in. The cards under the greeting are what needs you: a quote waiting on your yes, a crew report with new pictures, or a bill that is ready." },
        ...tourPair("customer", "Welcome", "Everything starts in the sidebar on the left. On a phone, the Menu button at the bottom opens the same list. Welcome is your home page.",
          "Welcome to your job", "This is your home base: the job, the crew, the schedule and the money so far. Start here any morning and read down the cards — anything asking for a decision is marked in orange."),
        ...tourPair("customer-estimates", "Quote portal", "The Quote portal holds every price we have sent you, numbered, with what it covers.",
          "Read and accept a quote", "Open a quote to see the line-by-line price, the tax and the total. When you are happy, press Accept and the job goes to auction. You sign your contract and fund escrow after the crew is awarded. Nothing is charged from this page."),
        ...tourPair("quote", "Request a quote", "When you want a price for a new job, this is the form to fill in.",
          "Ask for a price", "Pick the trade, describe the work and add a photo or two. Press Send and it lands with the office and the sales associate who looks after your address."),
        ...tourPair("customer-auctions", "Auction portal", "For a job you have approved, carefully selected Alberta partners send sealed bids. You can follow the board without seeing the bid amounts.",
          "Follow the board", "Each card shows how many partners are bidding, when the window closes and, after the award, the crew assigned to the work. Bid amounts and pricing stay private; your price still comes from your quote."),
        ...tourPair("customer-progress", "Progress & photos", "This is the page to check while the crew is on your roof.",
          "The job, day by day", "The bar shows how much is done, and each day the crew files pictures with a short note about weather and anything unexpected on your property. If a picture worries you, note the date and call the office with it."),
        ...tourPair("customer-documents", "Your documents", "Contracts, invoices, warranty papers and every filed report live here.",
          "Your paperwork", "Press any document to open it, and use the download button to keep your own copy. Invoices show what is paid, what is in escrow and what is still owing."),
        ...tourPair("customer-contracts", "Your contracts", "Anything you have signed sits here, with the date and the job it belongs to.",
          "Signed, dated, retrievable", "Open a contract to read the whole thing again. If a change order was agreed on site, it appears here as its own signed page."),
        ...tourPair("customer-disputes", "Disputes & morale", "If something is wrong, this is the calm way to raise it.",
          "Raise a concern", "Write what happened and what would make it right. It goes to the office with the job attached, and every reply is kept on the record so nothing gets lost in phone calls."),
        ...tourPair("customer-help", "Ask Tiger Striped", "Stuck on any page? This is the chat with the office, and Reno answers the simple questions.",
          "Ask a question", "Type your question the way you would say it out loud. For anything about money or contracts a person at the office answers, and the thread stays on your account."),
        ...tourPair("health-safety", "Health and Safety", "The safety paperwork for your site, kept where you can find it.",
          "Safety on your property", "Site rules, the crew's safety sign-off and the emergency contacts sit here. If you see something unsafe, this page has the number to call."),
        { route: "customer", target: ".topbar-actions", title: "Search, bells and Reno", body: "The magnifier searches every page by word — a job number, a street, an invoice. The bell holds your notices, and Reno in the corner hops up with a tip whenever something lands." }
      ]
    },

    contractor: {
      label: "the partner portal",
      blurb: "Bidding, building, getting paid and keeping your paperwork straight.",
      steps: [
        { route: "today", target: "#view .page-head, #view .card", title: "Your day as a partner", body: "Today shows the jobs you are on, the auctions closing soon and anything waiting on you. Read it before you leave the yard." },
        ...tourPair("auction-portal", "Auction portal", "Every open job in your trades is listed here. This is where work comes from.",
          "Bidding on a job", "Open a job to read the scope, the measurements and the pictures. Press Place a bid, name your price, and the bid fee is shown before you commit. You can watch the job afterwards from the same card."),
        ...tourPair("jobs-in-progress", "Jobs in progress", "The jobs you have won and are building right now.",
          "Running the job", "Each job has its own page: the progress bar, the day's pictures, the checklist and the customer's details. Push an update from the job page and the homeowner sees it straight away."),
        ...tourPair("partner-money", "Money & papers", "What you have earned, what is held back, and what the office still owes you.",
          "Getting paid", "The top card is money ready to collect, and the next is the 10% holdback that releases 30 days after you are paid, once the punch list is closed. Press a payment to see the invoice it belongs to and the job behind it."),
                ...tourPair("tradesbook", "TradeSbook", "The crew board. Post a question, share a photo of a tricky detail, keep the crew in one place.",
          "Talk to the crew", "Posts stay with the job they mention. Use it instead of a group text so the answers are still there next month."),
        ...tourPair("messenger", "Messenger", "Direct messages with the office and with the other partners.",
          "Messages with the office", "Threads are kept by person and job. Anything agreed in a message can be quoted back later, which settles most arguments before they start."),
        ...tourPair("contractors", "Partner cards", "Your public partner card: crew size, trades, reviews and the jobs you have finished.",
          "Your card", "Keep the crew count and the trades current — the office uses the card when it shortlists partners for a job. Reviews from finished jobs land on it automatically."),
        ...tourPair("reviews", "Customer reviews", "What homeowners said about your work, in their words.",
          "Your reputation", "Good reviews help you get picked. If a review seems unfair, ask the office to open a dispute rather than replying on the page."),
        ...tourPair("olympics", "Roofer Olympics", "The trade competition: fastest crew, cleanest finish, best safety record.",
          "The standings", "Points come from finished jobs and clean safety sign-offs. The bracket and the next meet are on this page."),
        ...tourPair("health-safety", "Health and Safety", "Your safety paperwork, the site rules and the sign-off the office needs each day.",
          "Safety first", "Sign the day's safety plan before work starts and the job-complete button unlocks at the end. The forms are stored against the job so an inspector can follow the trail."),
...tourPair("contractor-agreement", "Partner agreement", "The contract between you and Tiger Striped: rates, insurance, warranty and how disputes are handled.",
          "Your side of the paperwork", "Read it once before you sign, and come back whenever a job goes sideways. Insurance expiry and the warranty period live here, and the office is told the day either needs renewing."),
                { route: "partner-money", target: ".topbar-actions", title: "Search and notices", body: "The magnifier finds a job number or an invoice in a second. The bell tells you the moment a new job is posted in your trade, so you can bid before the field fills." }
      ]
    },

    /* The crew tour is built from the shared page list: every worker page in the
       menu becomes a stop, so a crew login is walked through its own pages and
       never the administrator's. */
    worker: {
      label: "the crew portal",
      blurb: "Your jobs, the safety papers and the job site, one page at a time.",
      steps: [
        ...tourPair("today", "Today", "Everything starts in the menu on the left; on a phone, open Menu first. Today lists what is on your plate for the partner you work for.",
          "Your day on the crew", "The cards show the jobs you are on, check-ins and anything the partner needs from you. Work down the list from the top."),
        ...tourPair("crew", "My crew", "My crew is your own page: the partner you sign in under and the jobs assigned to your crew.",
          "Your crew page", "It lists your partner, your jobs and your hours. Nobody's pay or office money is shown here."),
        { route: "work-orders", target: "#view .page-head, #view .card", title: "Your jobs", body: "Every job you can open, with the site, the scope and the pictures. Pick a job to see its day and file your photos." },
        ...tourPair("schedule", "Schedule & Gantt", "The schedule shows which crews are on which roofs each day.",
          "The week ahead", "Check your crew's days here before you leave the yard, and tell the partner if a day does not work."),
        ...tourPair("roof3d", "3D Roof Studio", "The 3D Roof Studio turns a roof shape, pitch and finish into a model with a live takeoff.",
          "See the roof in 3D", "Pick a template or paint a footprint, choose the roof shape and the finish, then read the numbers from the model below the view."),
        { route: "job", target: "#view .page-head, #view .card", title: "The job page", body: "The job page carries the address, the roof pictures, the scope, the safety sign-off, the check-in and the photo upload for the crew." },
        { route: "on-site", target: "#view .page-head, #view .card", title: "On site now", body: "See which crews are checked in on site right now and where they are working." },
        { route: "health-safety", target: "#view .page-head, #view .card", title: "Safety papers", body: "Read and sign the day's fall protection and site safety plan here before you start work." },
        ...tourPair("inbox", "Inbox", "Inbox holds the notices written for your crew and the messages from the partner.",
          "Notices for your crew", "Only notices addressed to crew reach this inbox: no customer pricing and no partner pay."),
        ...tourPair("tradesbook", "TradeSbook", "TradeSbook is the crew board for questions, photos and trade tips.",
          "Ask the other crews", "Post a question or a photo of a tricky detail. Search the board first; the same detail comes up every season.")
      ]
    },

    sales: {
      label: "the sales portal",
      blurb: "Quoting, selling, following up and keeping the customer book tidy.",
      steps: [
        { route: "today", target: "#view .page-head, #view .card", title: "Your day on the desk", body: "Today is the desk view: new quote requests, your follow-ups and the jobs that need a call. Clear it from the top down." },
        ...tourPair("estimator", "Estimator & work orders", "Every price is built here: measurements in, materials and labour out, a quote the customer can sign.",
          "Building a quote", "Start a work order, pick the trade and enter the measurements. The estimator prices the materials, the crew and the tax, and you can adjust any line before it goes out. Press Turn into quote & send when it is ready."),
        ...tourPair("quote-portal", "Quote portal", "Quotes you have sent, with their number and whether the customer has opened and accepted them.",
          "Following a quote", "A quote that has been opened but not accepted is the one to call. Save a PDF or email it again from the card, and the whole history stays on the customer's file."),
        ...tourPair("sales-customers", "Customer book", "Every customer you look after, with their address, jobs and contact history.",
          "The customer book", "Open a customer to see every job, quote and message in one place. Add a note after each call so the next person knows what was agreed."),
        ...tourPair("sales-den", "Sales associates\u2019 den", "The desk where the sales team compares notes, shares wins and sees the play of the week.",
          "The den", "Post what worked on a quote and what fell flat. Reno keeps the tips in one place so a new associate can read the whole book in an afternoon."),
        ...tourPair("sales-leaderboard", "Sales leaderboard", "How the desk is doing this month: quotes sent, quotes won and the average ticket.",
          "Reading the board", "Use it to spot a slow week early. The board counts accepted quotes, not calls, so it rewards work that actually lands."),
        ...tourPair("customer-tickets", "Customer tickets", "Anything a homeowner has raised — a question, a worry, a complaint — lands here as a ticket.",
          "Working a ticket", "Answer from the ticket so the reply is filed against the job. Close it only when the customer says it is settled; the response time is on the record."),
        ...tourPair("make-the-sale", "Make the sale", "The sales playbook: what to say at the door, how to handle the price question, and how to close.",
          "The playbook", "Read the step you are on before the call. Each page is short on purpose, written in the words that work in Alberta, not in marketing speak."),
        ...tourPair("roofing-documents", "Documents & invoices", "Contracts, invoices and every filed report, sorted by job.",
          "Finding a document", "Filter by customer or job number. Every invoice shows what is paid, what is owing and whether the office has released the contractor's money."),
        ...tourPair("receipts", "Receipt maker", "A quick receipt for a payment on signing or a cash payment, printed or emailed on the spot.",
          "Writing a receipt", "Fill in the customer, the amount and what it was for, then press to make the receipt. It files itself against the job, so the books stay straight."),
                ...tourPair("contractor-applications", "Applications", "Partners who want to work with us, with their crew size, trades and references.",
          "Reading an application", "Check the photos, the reviews and the years on the tools. Book the interview from the card, and the notes from that meeting stay on the application."),
        ...tourPair("messenger", "Messenger", "Messages with the office, the partners and the customers on your desk.",
          "Keeping the thread", "Keep the conversation on the job thread, not in a personal text. Everything agreed is then on the file for the office to see."),
        { route: "today", target: ".topbar-actions", title: "Search, notices and Reno", body: "Search finds any customer, job or invoice by a word. The bell is where a new quote request appears first, and Reno hops up with a tip when a quote is accepted." }
      ]
    },

    admin: {
      label: "the administrator portal",
      blurb: "The whole company: money, jobs, partners, people and the books.",
      steps: [
        { route: "morning", target: "#view .page-head, #view .card", title: "The owner's morning", body: "This is the first screen of the day. It puts the money, the crews, the open auctions and anything stuck in front of you before you touch a job." },
        ...tourPair("owner-dashboard", "Owner dashboard", "The numbers the owner actually needs: revenue, margin, cash in, cash out and the trend.",
          "Reading the dashboard", "Start at the top: money in this month, what is owed to partners and what is still to collect. A red figure is a call to make today, not a report to read later."),
        ...tourPair("money", "Money", "Invoices, payments, escrow and what is outstanding, all in one place.",
          "Following the money", "Filter by customer or by job. Press a row to see the invoice, what has been paid and what is left, then take the next payment from the same card."),
        ...tourPair("accounting-portal", "Accounting portal", "The books from above: reconciliation, categories and the monthly picture.",
          "Keeping the books straight", "Work down the checklist: bank feed matched, receipts filed, partner payouts released. Anything unmatched shows in orange until you clear it."),
                ...tourPair("estimator", "Estimator & work orders", "Where every job is priced and turned into a work order.",
          "Pricing a job", "Measure, price, adjust, then send. The work order carries the price, the crew, the schedule and the customer's approval from that moment on."),
        ...tourPair("quote-portal", "Quote portal", "Every quote the company has sent, with its status.",
          "Watching quotes", "Sort by opened and unanswered to see what needs a call. The numbers on this page are the ones that become revenue."),
        ...tourPair("roofing", "Roofing portal", "The roofing side of the business: jobs, documents and the crew tools.",
          "Running the trade", "Each trade portal has the same shape: open jobs, documents and the crew board. Use the sidebar to move between trades without losing your place."),
                ...tourPair("partners", "Partners portal", "The partner side of the company: appointments, subscriptions and who is available.",
          "Managing partners", "Two main partners per trade, listed partners below them. A partner's card shows their reviews, crew and finished jobs, which is what you shortlist from."),
        ...tourPair("contractor-applications", "Applications", "People who want to work with the company.",
          "Hiring a partner", "Read the application, book the interview, then hire from the same page. The trade, the crew size and the paperwork all follow into their partner card."),
        ...tourPair("setup", "Company setup", "The company's own details: name, address, GST number, bank accounts and the words on the invoices.",
          "Setting the company up", "Every field here prints on quotes, invoices and contracts. Change it once and every document follows; the checklist at the top shows what is still missing."),
        ...tourPair("purchase-orders", "Purchase orders", "Material orders and supplier costs, tied to jobs.",
          "Watching costs", "A purchase order without a job is money with no home. Attach one before the supplier ships, and the margin on that job stays honest."),
        ...tourPair("team", "Team", "The people who sign in: sales associates, partners and office staff.",
          "Managing people", "Add a person, set their role, and reset a password from here. A role decides which portal they land in and what they can open."),
                        ...tourPair("reno", "Reno · maintenance", "Reno's own page: he sweeps the screen, checks the books and reports what is wrong.",
          "Reno's checks", "Press Fix what I can see and Reno tidies the page and lists anything left for you. Nothing is deleted or changed in the books without you."),
        { route: "today", target: ".topbar-actions", title: "Search, role switch and notices", body: "The magnifier searches every page. The role switch at the top lets an administrator look at the company as sales, partner or homeowner without signing out, and the bell keeps the notices you have not read." }
      ]
    }
  };

  var TOUR_SEEN_PREFIX = "ts-tour-seen-";
  var TOUR_AT_PREFIX = "ts-tour-at-";

  /* Where this person stopped in this tour, so Learn picks up there next time. */
  function tourSavedIndex(role) {
    try {
      const raw = localStorage.getItem(TOUR_AT_PREFIX + role);
      const n = Number(raw);
      return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
    } catch (err) { return 0; }
  }
  function tourSaveIndex(role, index) {
    if (!role) return;
    try { localStorage.setItem(TOUR_AT_PREFIX + role, String(index || 0)); } catch (err) { /* private mode */ }
  }
  function tourClearIndex(role) {
    try { localStorage.removeItem(TOUR_AT_PREFIX + role); } catch (err) { /* private mode */ }
  }
  var tourState = { role: "", index: 0, active: false, layout: null };


  /* ---------- tours for the sixteen trade portals ---------- */
  /* Every trade page is built from the same parts — the trade strip at the top,
     the head, the action row and then a stack of cards — so the tour is built
     from what is on the page at the moment it starts, and the words for each
     part come from that part's own heading. No trade gets a tour of another
     trade's page, and nothing here can drift out of date silently. */

  var TRADE_TOUR_LABEL = {
    roofing: "Roofing", rhino: "Siding", honeybadger: "Stone", solar: "Solar",
    hvac: "Heating & cooling", electrical: "Electrical", plumbing: "Plumbing", steam: "Steamfitting",
    carpentry: "Carpentry", drywall: "Drywall", welding: "Welding", windows: "Windows & doors",
    eavestrough: "Eavestrough", painting: "Painting", insulation: "Insulation", concrete: "Concrete flatwork",
  };

  var TRADE_SECTION_COPY = [
    {
      test: /lines in alberta, ranked|ranked$/i,
      title: "Brands, ranked",
      body: "The brands and systems this trade uses, in order, with what each one is good at and the line marked with a warning — that warning is what comes back as a callback. Price a premium line when the customer is staying put, a builder line when they are selling.",
    },
    {
      test: /alberta installed prices|installed price and crew labour|alberta .* prices/i,
      title: "What Alberta actually pays",
      body: "Low and high installed prices for the usual items, in 2026 money, per unit. Use it to sanity-check a quote before it goes out: a number far below the low end is a job that loses money, and one far above it needs a reason the customer can see.",
    },
    {
      test: /^measuring|measuring an opening/i,
      title: "Measuring, in order",
      body: "The measuring order for this trade. Do it in this sequence and the quantity comes out right the first time; skip a step and the quote is short. Take measurements on site, not from a photo, before anything goes to the auction feed.",
    },
    {
      test: /judged on/i,
      title: "What good work looks like here",
      body: "The factors this trade is judged on, weighted. It is the same list the customer reviews and the Roofer Olympics score come from, so it is worth reading once with a finished job in mind.",
    },
    {
      test: /scope of work/i,
      title: "Start to finish",
      body: "Every stage of a job in this trade, in the order a good crew does them. Use it to explain the schedule to a customer, and to check work before it is signed off and paid.",
    },
    {
      test: /(alberta rules|rules that|code|permit|safety|standard)/i,
      title: "The code and the rules",
      body: "The Alberta rules that apply to this trade, with the code reference in the corner. When a job fails an inspection it usually failed one of these, so read them before the crew starts rather than after.",
    },
    {
      test: /(city pricing|city by city|prices by city|by city)/i,
      title: "City by city",
      body: "The same work priced across Alberta cities. Calgary and Edmonton carry the most jobs, and the smaller towns often run higher per unit because of travel and a smaller crew pool.",
    },
    {
      test: /(companies in alberta|alberta .* companies|suppliers)/i,
      title: "Where the material comes from",
      body: "The suppliers and companies behind the material: base city, what they cover and what each one is known for. Worth knowing when a line is back-ordered and the schedule is at risk.",
    },
    {
      test: /straight answers/i,
      title: "Straight answers",
      body: "The questions customers and new crews ask most, answered plainly. This is also the wording to use when a homeowner asks the same thing at the door.",
    },
    {
      test: /numbers behind/i,
      title: "The numbers behind the job",
      body: "The rules of thumb the crews use on site — coverage, waste, drying times, how much material a job really eats once the cutting starts. These are the numbers that decide whether a quoted job makes money.",
    },
    {
      test: /(how alberta .* pays|incentive|rebate|grant)/i,
      title: "How the money works",
      body: "Where the money comes from beyond the customer's own pocket — incentives, rebates and the approval order. Read it before you quote so the customer is told about every dollar they can claim.",
    },
    {
      test: /(top 50 partners|top partners|top 50)/i,
      title: "The partners carrying this trade",
      body: "The crews doing the most work in this trade, ranked. It is a shortlist, not a league table: the top names are the ones to call when a job has to be crewed this week.",
    },
    {
      test: /(crew payouts|payouts)/i,
      title: "Crew payouts",
      body: "What the crews have earned and what has been paid out. Money leaves the company here, so this is the page to check before a partner phones about a short payment.",
    },
    {
      test: /(quote requests)/i,
      title: "Quote requests",
      body: "The people waiting on a price. Oldest first is the right order — a quote request that sits for a day is a customer already calling someone else.",
    },
    {
      test: /(open auctions)/i,
      title: "Open auctions",
      body: "Jobs posted to the crews with the bidding still open. When the clock runs out the bids are read together and the job is awarded from here.",
    },
    {
      test: /(customer tickets)/i,
      title: "Customer tickets",
      body: "Anything a homeowner has raised on a job in this trade, with its status. Open tickets are the ones that turn into bad reviews if they are left alone.",
    },
    {
      test: /(subscription revenue)/i,
      title: "Subscription revenue",
      body: "The recurring plans in this trade: who is on one, what it bills and what renews. This is the part of the month that arrives without anyone selling anything.",
    },
    {
      test: /(bundle progress|progress report)/i,
      title: "Progress reports",
      body: "The reports the crews file as a job moves, trade by trade. A missing report is usually a stage that was done but not written down.",
    },
    {
      test: /(sales staff|sales —|sales last 30)/i,
      title: "The sales side of this trade",
      body: "Who sold what in this trade and what it was worth. Read it monthly, not daily — it is a coaching tool, not a scoreboard to check every hour.",
    },
    {
      test: /(how the app runs|nothing happens)/i,
      title: "Nothing happens on its own",
      body: "The app is manual on purpose: no bid is awarded, no crew is booked, no invoice is raised and no email is sent without a person pressing the button. What you see is what someone actually did.",
    },
    {
      test: /(today on the app)/i,
      title: "What is happening today",
      body: "The live board for today: jobs moving, bids in, money landed. This is the strip to read first thing in the morning, before opening any single job.",
    },
    {
      test: /(all-time book)/i,
      title: "The all-time book",
      body: "Everything the company has ever written in this trade, added up. It is the number a lender or a buyer asks for, and the reason the small jobs still get recorded properly.",
    },
    {
      test: /(glazing|energy)/i,
      title: "Where the energy is",
      body: "The part of the job that decides the customer's heating bill: the glazing, the rating and the frame. Getting this right is what makes the upgrade worth its price.",
    },
    {
      test: /(material|materials)/i,
      title: "The material list",
      body: "What goes into the job, item by item, and where each piece belongs. Price from this list, not from memory — the small parts are where a quote quietly loses money.",
    },
    {
      test: /(lines we install|every line|system lines|fixtures)/i,
      title: "The lines, and what they cost",
      body: "Every line this trade installs, with the brand or system behind it, the tier, the installed price and the crew rate beside it. Those last two numbers are what a quote is built from.",
    },
    {
      test: /(scope|type|system|options)/i,
      title: "The scopes you can price",
      body: "The kinds of job this trade quotes, with the size each one suits and a plain note on when to recommend it. Pick the scope first; the measurements then decide the number.",
    },
    {
      test: /\bjobs\b/i,
      title: "Jobs on file",
      body: "Every work order in this trade, with the job number, the address, the city, the product and the posted price. Open a row to see the scope, the crew and the bids — the count in the corner is how many this trade has right now.",
    },
  ];

  /* For a heading nobody wrote copy for, quote the card's own opening words:
     accurate by construction, and it still reads like a person explaining it. */
  function tradeCardBlurb(card) {
    const lead = card.querySelector(".lede, .note, p.small, p");
    const text = lead ? String(lead.textContent || "").replace(/\s+/g, " ").trim() : "";
    if (text.length > 50) return text.slice(0, 300);
    const rows = card.querySelectorAll("tbody tr").length;
    if (rows) return `${rows} rows of priced detail — read it line by line, because every row is one item a job can be quoted from.`;
    const items = card.querySelectorAll(".hb-brand, .rhino-brand, details").length;
    if (items) return `${items} entries, each with a plain note under it. Read it once against a live job and the detail makes sense.`;
    return "";
  }

  function tradeCardCopy(heading, card) {
    const text = String(card.textContent || "");
    if (/Brand \/ system/i.test(text)) {
      return {
        title: "What it sells, and what it costs",
        body: "Each line this trade sells: the brand or system behind it, whether it is builder or premium tier, the installed price and the crew rate beside it. Those last two numbers are what a quote is built from.",
      };
    }
    for (const row of TRADE_SECTION_COPY) {
      if (row.test.test(heading)) return { title: row.title, body: row.body };
    }
    return {
      title: heading || "This part of the desk",
      body: tradeCardBlurb(card) || `Reference for ${heading ? heading.toLowerCase() : "this trade"} — written for the people pricing and building these jobs, so it goes deeper than the other trades.`,
    };
  }

  function tradeTourBuild(route) {
    const page = typeof pageEntry === "function" ? pageEntry(route) : null;
    const label = TRADE_TOUR_LABEL[route] || (page && page.label) || "Trade";
    const lower = label.toLowerCase();
    const view = typeof document !== "undefined" ? document.getElementById("view") : null;
    const steps = [];
    if (!view) return { label: `the ${lower} portal`, blurb: "", steps };
    view.querySelectorAll("[data-tour-spot]").forEach((el) => el.removeAttribute("data-tour-spot"));
    const spot = (el) => {
      if (!el) return null;
      const name = `trade-${steps.length}`;
      el.setAttribute("data-tour-spot", name);
      return `[data-tour-spot="${name}"]`;
    };

    steps.push({
      route,
      target: `.sidebar a[href="#/${route}"]`,
      title: `${label} portal — where it lives`,
      body: `This is the ${lower} desk, and it is one of sixteen trade portals. It lives in the menu under its own trade group; on a phone, open Menu first. Everything on it belongs to ${lower} jobs only.`,
    });

    const strip = view.querySelector(".portal-switch");
    if (strip) {
      steps.push({
        route,
        target: spot(strip),
        title: "Every trade, one tap away",
        body: "This strip is the door to all sixteen trade portals. Each one is that trade's own desk — its jobs, its prices and its crew tools. Tapping a trade here changes the whole page without losing where you were.",
      });
    }

    const head = view.querySelector(".hb-head") || (view.querySelector("h1") ? view.querySelector("h1").parentElement : null);
    if (head) {
      const lede = (view.querySelector(".lede") || head.querySelector("p")) || null;
      const ledeText = lede ? String(lede.textContent || "").trim().slice(0, 260) : "";
      steps.push({
        route,
        target: spot(head),
        title: `${label}: what this desk covers`,
        body: `${ledeText || `The ${lower} side of the business.`} Everything below this line is this trade's own: its prices, its paperwork and its jobs.`,
      });
    }

    const newJob = view.querySelector('[data-action="new-trade-job"], a[href="#/quote"]');
    const actions = view.querySelector(".btn-row") || (newJob ? newJob.closest(".btn-row") || newJob.parentElement : null);
    if (actions) {
      steps.push({
        route,
        target: spot(actions),
        title: "The four things you do here",
        body: `A new ${lower} work order for the office, a quote request for a homeowner, the auction portal so the crews can bid, and the application form for a contractor who wants in. Each one opens already set to this trade.`,
      });
    }

    const cards = [...view.querySelectorAll(".card")].filter((card) => card.querySelector("h3"));
    const usedTitles = new Set(steps.map((step) => step.title));
    cards.slice(0, 12).forEach((card) => {
      const heading = String((card.querySelector("h3") || {}).textContent || "").trim();
      let copy = tradeCardCopy(heading, card);
      /* Two cards can share a shape (jobs, prices). The second one keeps its own
         heading and its own opening line instead of repeating the first card. */
      if (usedTitles.has(copy.title)) {
        copy = { title: heading || `${copy.title} (continued)`, body: tradeCardBlurb(card) || copy.body };
      }
      usedTitles.add(copy.title);
      /* A section taller than the screen gets its heading ringed, so the hole in
         the dimming is still something a person can see. */
      const tall = card.getBoundingClientRect().height > window.innerHeight * 0.8;
      const anchor = tall ? card.querySelector(".card-head") || card.querySelector("h3") || card : card;
      steps.push({ route, target: spot(anchor), title: copy.title, body: copy.body });
    });

    steps.push({
      route,
      target: ".topbar-actions",
      title: "Ask instead of hunting",
      body: `Ask (top of the screen) answers a question about any page in the app in plain words. Learn runs this tour again, and the magnifier searches every job, customer and invoice for a word.`,
    });

    return { label: `the ${lower} portal`, blurb: `${label} jobs, prices and paperwork.`, steps };
  }

  function ensureTradeTour(route) {
    const key = `trade:${route}`;
    TOURS[key] = tradeTourBuild(route);
    return key;
  }


  function tourRouteNow() {
    const raw = String((typeof location !== "undefined" && location.hash) || "").replace(/^#\/?/, "");
    return raw.split("?")[0].split("/")[0] || "today";
  }

  function tourStepAllowed(route) {
    if (!route) return true;
    if (typeof pageEntry === "function" && !pageEntry(route)) return false;
    if (typeof pageCanOpen === "function") {
      try {
        const s2 = get();
        return pageCanOpen(route, s2.role, s2);
      } catch (err) {
        return false;
      }
    }
    return true;
  }

  function tourSteps(role) {
    /* A role with no tour gets no stops. It never borrows the administrator's tour.
       Steps are checked against the shared page list and role gate, so a tour
       never opens a missing page or one this role cannot use. */
    return ((TOURS[role] || { steps: [] }).steps || []).filter((step) => tourStepAllowed(step.route));
  }

  function tourStart(roleArg) {
    const s2 = get();
    const here = tourRouteNow();
    let role;
    if (roleArg && TOURS[roleArg]) role = roleArg;
    else if (TRADE_TOUR_LABEL[here]) role = ensureTradeTour(here);
    else role = TOURS[s2.role] ? s2.role : "";
    if (!role) return "";
    /* Resume the stop they stopped on, unless that was the last one. */
    const total = tourSteps(role).length;
    let start = tourSavedIndex(role);
    if (!total || start >= total - 1) start = 0;
    tourState = { role, index: start, active: true, layout: null };
    if (typeof renoThinkDone === "function") renoThinkDone();
    document.body.classList.add("tour-on");
    tourGo(true);
    return role;
  }

  /* Ask Reno answers with a page, and this jumps the tour straight to that
     page's stop, so the answer can be shown instead of described. */
  function tourJump(route) {
    if (!route) return false;
    if (!tourStepAllowed(route)) return false;
    if (TRADE_TOUR_LABEL[route]) {
      const key = `trade:${route}`;
      location.hash = `#/${route}`;
      setTimeout(() => {
        ensureTradeTour(route);
        tourState = { role: key, index: 0, active: true, layout: null };
        if (typeof renoThinkDone === "function") renoThinkDone();
        document.body.classList.add("tour-on");
        tourGo(true);
      }, 340);
      return true;
    }
    const s2 = get();
    const role = TOURS[s2.role] ? s2.role : "";
    if (!role) return false;
    const steps = TOURS[role].steps;
    const index = steps.findIndex((step) => step.route === route);
    if (index < 0) return false;
    if (typeof renoThinkDone === "function") renoThinkDone();
    tourState = { role, index, active: true, layout: null };
    document.body.classList.add("tour-on");
    tourGo(true);
    return true;
  }

  /* True when this role has a tour stop for the page, so Ask Reno only offers
     the tour button where a walkthrough really exists. */
  function tourHasRoute(route) {
    if (!route) return false;
    if (!tourStepAllowed(route)) return false;
    if (TRADE_TOUR_LABEL[route]) return true;
    try {
      const s2 = get();
      const role = TOURS[s2.role] ? s2.role : "";
      if (!role) return false;
      return TOURS[role].steps.some((step) => step.route === route);
    } catch (err) {
      return false;
    }
  }

  function tourGo(scroll) {
    if (!tourState.active) return;
    const steps = tourSteps(tourState.role);
    if (tourState.index >= steps.length) return tourFinish(true);
    const step = steps[tourState.index];
    if (step.route && tourRouteNow() !== step.route) {
      location.hash = "#/" + step.route;
      setTimeout(() => { if (tourState.active) tourPaint(true); }, 260);
      setTimeout(() => { if (tourState.active && tourState.layout !== step.title) tourPaint(true); }, 700);
      return;
    }
    tourPaint(scroll !== false);
  }

  function tourFinish(done) {
    const role = tourState.role;
    const stoppedAt = tourState.index;
    tourState = { role: "", index: 0, active: false, layout: null };
    document.body.classList.remove("tour-on");
    const layer = document.getElementById("tour-layer");
    if (layer) layer.remove();
    if (typeof renoPointDone === "function") renoPointDone();
    if (role) {
      /* Started or skipped, Reno has introduced this portal: do not invite again. */
      try { localStorage.setItem(TOUR_SEEN_PREFIX + role, "1"); } catch (err) { /* private mode */ }
      /* Finished means the tour is done; stopped means keep the place. */
      if (done) tourClearIndex(role); else tourSaveIndex(role, stoppedAt);
      if (done && typeof renoWave === "function") renoWave(role, (get().profile && get().profile.name) || "");
    }
  }

  /* On a narrow screen the sidebar is folded away, so a menu stop rings the
     Menu button instead of a link the person cannot see yet. */
  function tourTarget(step) {
    let el = step.target ? document.querySelector(step.target) : null;
    if (el && String(step.target).indexOf(".sidebar a[") === 0 && !tourVisible(el)) {
      const opener = document.querySelector(".menu-btn") || document.querySelector('[data-action="nav-toggle"]');
      if (opener) el = opener;
    }
    return el;
  }

  function tourVisible(el) {
    if (!el || !el.getBoundingClientRect) return false;
    if (el.checkVisibility && !el.checkVisibility({ checkOpacity: false, checkVisibilityCSS: true })) return false;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    return r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
  }

  function tourPaint(scroll) {
    if (!tourState.active) return;
    const steps = tourSteps(tourState.role);
    const step = steps[tourState.index];
    if (!step) return tourFinish(true);
    let layer = document.getElementById("tour-layer");
    if (!layer) {
      layer = document.createElement("div");
      layer.id = "tour-layer";
      layer.className = "tour-layer";
      document.body.appendChild(layer);
      layer.addEventListener("click", tourClick);
    }
    let target = tourTarget(step);
    if (!target && String(tourState.role).indexOf("trade:") === 0 && !tourState.rebuilt) {
      tourState.rebuilt = true;
      ensureTradeTour(String(tourState.role).slice(6));
      const again = tourSteps(tourState.role);
      if (tourState.index >= again.length) tourState.index = 0;
      return tourPaint(scroll);
    }
    if (target && scroll) {
      try { target.scrollIntoView({ block: "center", inline: "nearest", behavior: "smooth" }); } catch (err) { target.scrollIntoView(); }
      /* Measure again once the page has stopped moving, so the card and the
         ring land on where the target really is. */
      const wanted = step.title;
      setTimeout(() => {
        if (!tourState.active || tourState.layout !== wanted) return;
        tourPlace(tourTarget(step));
      }, 320);
    }
    layer.innerHTML = `<div class="tour-shade"></div>
      <div class="tour-ring" aria-hidden="true"></div>
      <div class="tour-reno" aria-hidden="true"><div class="reno-tiger-mascot">${renoBoy("point")}</div></div>
      <section class="tour-card" role="dialog" aria-label="Reno's guided tour" aria-modal="false">
        <div class="tour-card-top"><span class="tour-role">${esc(TOURS[tourState.role].label)}</span><span class="tour-count">${tourState.index + 1} of ${steps.length}</span></div>
        <h3>${esc(step.title)}</h3>
        <p>${esc(step.body)}</p>
        <div class="tour-card-actions">
          <button class="btn ghost sm" type="button" data-tour="end">Skip tour</button>
          <span class="tour-gap"></span>
          ${tourState.index ? `<button class="btn ghost sm" type="button" data-tour="back">Back</button>` : ""}
          <button class="btn primary sm" type="button" data-tour="next">${tourState.index + 1 === steps.length ? "Finish" : "Next"}</button>
        </div>
      </section>`;
    tourState.layout = step.title;
    tourSaveIndex(tourState.role, tourState.index);
    tourPlace(target);
  }

  function tourPlace(target) {
    const layer = document.getElementById("tour-layer");
    if (!layer) return;
    const ring = layer.querySelector(".tour-ring");
    const card = layer.querySelector(".tour-card");
    const reno = layer.querySelector(".tour-reno");
    if (!ring || !card || !reno) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = 8;
    let rect;
    if (target && target.getBoundingClientRect) {
      rect = target.getBoundingClientRect();
      if (!rect.width && !rect.height) rect = null;
    }
    if (!rect) {
      rect = { top: vh * 0.28, left: vw * 0.18, right: vw * 0.82, bottom: vh * 0.28, width: vw * 0.64, height: 0 };
    }
    const ringTop = Math.max(4, Math.min(rect.top - pad, vh - 60));
    const ringLeft = Math.max(4, Math.min(rect.left - pad, vw - 60));
    ring.style.top = `${ringTop}px`;
    ring.style.left = `${ringLeft}px`;
    ring.style.width = `${Math.max(24, Math.min(rect.width + pad * 2, vw - ringLeft - 8))}px`;
    ring.style.height = `${Math.max(24, Math.min(rect.height + pad * 2, vh - ringTop - 8))}px`;

    const cardW = Math.min(380, vw - 32);
    const cardH = card.offsetHeight || 210;
    const anchorX = rect.left + rect.width / 2;
    let left = Math.min(Math.max(12, anchorX - cardW / 2), vw - cardW - 12);
    let top = rect.bottom + 26;
    let below = true;
    if (top + cardH > vh - 16) {
      top = rect.top - cardH - 26;
      below = false;
    }
    if (top < 12) { top = Math.max(12, vh - cardH - 96); }
    /* Never let the card escape the window, even when the thing being pointed
       at is scrolled out of sight in a long menu. */
    top = Math.min(Math.max(12, top), Math.max(12, vh - cardH - 12));
    left = Math.min(Math.max(12, left), Math.max(12, vw - cardW - 12));
    card.style.width = `${cardW}px`;
    card.style.left = `${left}px`;
    card.style.top = `${top}px`;

    /* Reno stands clear of the card, on whichever side has room, with his
       pointing arm aimed back across at the ring. */
    const rH = 150;
    const rW = 80;
    let rLeft = left - rW - 12;
    /* Keep the whole tiger on screen: if the left side is tight, stand him on
       the right of the card instead of half over the edge. */
    if (rLeft < 88 && left + cardW + rW + 16 < vw) rLeft = left + cardW + 12;
    else if (rLeft < 88 && left + cardW + rW + 16 >= vw) rLeft = Math.max(12, left - rW - 12);
    if (rLeft > vw - rW - 8) rLeft = Math.max(12, vw - rW - 12);
    const rTop = Math.min(Math.max(12, below ? top - 24 : top + cardH - 70), vh - rH - 8);
    const faceLeft = rLeft > left;
    reno.classList.toggle("left", faceLeft);
    reno.style.top = `${rTop}px`;
    reno.style.left = `${rLeft}px`;
    reno.style.transform = faceLeft ? "scaleX(-1)" : "none";
  }

  function tourClick(event) {
    const btn = event.target.closest("[data-tour]");
    if (!btn) return;
    event.preventDefault();
    event.stopPropagation();
    const what = btn.getAttribute("data-tour");
    if (what === "end") return tourFinish(false);
    if (what === "next") {
      const steps = tourSteps(tourState.role);
      if (tourState.index + 1 >= steps.length) return tourFinish(true);
      tourState.index += 1;
      return tourGo(true);
    }
    if (what === "back") {
      tourState.index = Math.max(0, tourState.index - 1);
      return tourGo(true);
    }
  }

  /* After any render: if a tour is running, keep the ring on its target. */
  function tourReflow() {
    if (!tourState.active) return;
    const step = tourSteps(tourState.role)[tourState.index];
    if (!step) return;
    if (step.route && tourRouteNow() !== step.route) return;
    const layer = document.getElementById("tour-layer");
    if (!layer) return;
    const target = step.target ? document.querySelector(step.target) : null;
    tourPlace(target);
  }

  function tourKey(event) {
    if (!tourState.active) return;
    if (event.key === "Escape") { event.preventDefault(); tourFinish(false); }
  }

  /* First visit in a portal: Reno offers the tour once, quietly, bottom right. */
  var tourInviteShown = false;
  function tourInvite(s2) {
    if (!s2 || !s2.role || tourState.active || tourInviteShown) return;
    if (!TOURS[s2.role]) return;
    let seen = "";
    try { seen = localStorage.getItem(TOUR_SEEN_PREFIX + s2.role) || ""; } catch (err) { return; }
    if (seen) return;
    tourInviteShown = true;
    setTimeout(() => {
      if (tourState.active || document.getElementById("tour-invite")) return;
      ensureRenoTigerStyle();
      const card = document.createElement("div");
      card.id = "tour-invite";
      card.className = "tour-invite";
      const total = TOURS[s2.role].steps.length;
      const at = tourSavedIndex(s2.role);
      const resume = at > 0 && at < total;
      /* The portal tour only runs once someone is signed in, so a visitor is
         offered the way in rather than a button that cannot start it. */
      const guest = Boolean(s2.auth?.signedOut || !s2.auth?.onboarded);
      card.innerHTML = `<div class="tour-invite-face">${renoBoy("role", s2.role)}</div>
        <div class="tour-invite-copy"><b>${!guest && resume ? "Pick up the tour?" : "Need the grand tour?"}</b><span>${guest ? `Sign in and I can walk you through ${esc(TOURS[s2.role].label)} — ${total} stops, pointing at every button.` : resume ? `You stopped at stop ${at + 1} of ${total} in ${esc(TOURS[s2.role].label)}. I can carry on from there.` : `I can walk you through ${esc(TOURS[s2.role].label)} — ${total} stops, pointing at every button.`}</span></div>
        <div class="tour-invite-actions">
          ${guest ? `<a class="btn primary sm" href="#/signin">Sign in</a>` : `<button class="btn primary sm" type="button" data-action="tour-start">${resume ? "Carry on" : "Show me"}</button>`}
          <button class="btn ghost sm" type="button" data-action="tour-dismiss">Not now</button>
        </div>`;
      document.body.appendChild(card);
      const signin = card.querySelector('a[href="#/signin"]');
      if (signin) signin.addEventListener("click", () => card.remove());
    }, 2200);
  }

  var handlers24 = {
    "tour-start": () => {
      const invite = document.getElementById("tour-invite");
      if (invite) invite.remove();
      const role = tourStart();
      if (!role) return;
      const total = TOURS[role].steps.length;
      const at = tourState.index;
      toast("Reno's tour", `${TOURS[role].label} \u00B7 ${total} stops.${at ? ` Picking up at stop ${at + 1}.` : ""} Press Next all the way through, or Skip tour to stop.`, "info");
    },
    "tour-dismiss": () => {
      const invite = document.getElementById("tour-invite");
      if (invite) invite.remove();
      const s2 = get();
      try { localStorage.setItem(TOUR_SEEN_PREFIX + s2.role, "1"); } catch (err) { /* private mode */ }
      if (typeof renoPop === "function") renoPop("wave");
      toast("No tour", "Reno will keep an eye out. The Learn button at the top of every page opens this tour whenever you want it.", "info");
    }
  };

  if (typeof window !== "undefined") {
    window.addEventListener("resize", () => { if (tourState.active) tourReflow(); });
    window.addEventListener("scroll", () => { if (tourState.active) tourReflow(); }, { passive: true });
    document.addEventListener("keydown", tourKey);
  }
