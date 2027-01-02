  // files/js/views/support.js
  var selectedCaseId = null;
  var openFaq = null;
  var supportB2 = null;
  var supportB2AskedAt = 0;
  var supportB2Error = "";
  var supportReqDraft = { topic: "Account or sign-in", priority: "Normal", details: "" };
  var rememberSupportReqField = (el) => {
    if (!el || !el.id) return;
    if (el.id === "sr-topic") supportReqDraft.topic = String(el.value || "Account or sign-in");
    else if (el.id === "sr-priority") supportReqDraft.priority = String(el.value || "Normal");
    else if (el.id === "sr-details") supportReqDraft.details = String(el.value || "");
  };
  document.addEventListener("input", (ev) => rememberSupportReqField(ev.target));
  document.addEventListener("change", (ev) => rememberSupportReqField(ev.target));
  function askSupportB2(force = false) {
    const s2 = get();
    if (s2.role !== "admin") return;
    if (!String(location.hash || "").startsWith("#/support")) return;
    if (!force && Date.now() - supportB2AskedAt < 6e4) return;
    supportB2AskedAt = Date.now();
    if (force) supportB2Error = "";
    if (typeof backupOffsiteGet !== "function") {
      supportB2 = null;
      supportB2Error = "The office backup status reader is not available.";
      return;
    }
    backupOffsiteGet().then((res) => {
      if (res && res.ok && res.offsite) {
        supportB2 = res.offsite;
        supportB2Error = "";
      } else {
        supportB2 = null;
        supportB2Error = (res && res.error) || "The office could not be reached.";
      }
      if (String(location.hash || "").startsWith("#/support")) render();
    }).catch((err) => {
      supportB2 = null;
      supportB2Error = err && err.message ? `The office could not be reached (${err.message}).` : "The office could not be reached.";
      if (String(location.hash || "").startsWith("#/support")) render();
    });
  }
  var SYN = /* @__PURE__ */ new Map();
  var addSyn = (canonical, words) => words.forEach((w) => SYN.set(w, canonical));
  addSyn("balance", ["balance", "balances", "funds", "money", "cash"]);
  addSyn("hold", ["hold", "holds", "held", "holding"]);
  addSyn("card", ["card", "cards", "visa", "mastercard"]);
  addSyn("bid", ["bid", "bids", "bidding", "offer"]);
  addSyn("auction", ["auction", "auctions", "feed"]);
  addSyn("bundle", ["bundle", "bundles", "shingle", "shingles", "installed"]);
  addSyn("pay", ["pay", "paid", "payment", "payout", "deposit", "deposits"]);
  addSyn("fee", ["fee", "fees", "cost", "charge", "charges", "price"]);
  addSyn("subscription", ["subscription", "subscriptions", "seat", "seats", "plan"]);
  addSyn("refund", ["refund", "chargeback", "reversal"]);
  addSyn("transfer", ["transfer", "transfers", "etransfer", "e-transfer", "interac"]);
  addSyn("statement", ["statement", "statements", "document", "documents", "slip", "slips"]);
  addSyn("fraud", ["fraud", "stolen", "scam", "unauthorised", "unauthorized", "phishing"]);
  addSyn("human", ["human", "person", "agent", "someone", "callback"]);
  addSyn("limit", ["limit", "limits", "maximum", "max"]);
  addSyn("weather", ["weather", "rain", "wind", "snow", "forecast"]);
  addSyn("progress", ["progress", "report", "reports", "totals"]);
  addSyn("admin", ["admin", "administrator", "permission", "permissions"]);
  addSyn("approve", ["approve", "approved", "approval", "decision", "declined", "decline"]);
  addSyn("income", ["income", "salary", "earn", "earnings"]);
  addSyn("quality", ["quality", "grade", "rating", "rated", "ranked", "rank"]);
  var ROLE_DOMAIN = { customer: "banking", contractor: "contractor", sales: "sales", admin: "admin" };
  var openJobs2 = (s2) => (s2.roofing?.workOrders || []).filter((w) => auctionOpen(w.auction));
  var bundleTotal = (s2) => (s2.roofing?.workOrders || []).reduce((n4, w) => n4 + Object.values(w.installed || {}).reduce((a, b) => a + (Number(b) || 0), 0), 0);
  var firstName = (s2) => String(s2.profile?.name || "there").split(" ")[0];
  var normalize = (q) => String(q || "").toLowerCase().replace(/[^a-z0-9$%.\s-]/g, " ").replace(/\s+/g, " ").trim();
  var canon = (w) => {
    const x = SYN.get(w) || w;
    return x.length > 4 && x.endsWith("s") ? x.slice(0, -1) : x;
  };
  var isFollowUp = (t) => t.split(" ").length <= 2 || /^(why|and|what about|more|explain|really|but|so|how about)\b/.test(t);
  var suggestionsFor = (role) => ({
    contractor: ["What does a water heater cost?", "How thick should a driveway be?", "What R-value does an Alberta attic need?", "When do I get paid?"],
    sales: ["Rank the shingles best to worst", "How much does drywall cost per square foot?", "What size furnace for a 2,000 sq ft house?", "How do I create a work order?"],
    admin: ["How is MRR calculated?", "What does a 200 amp service upgrade cost?", "How long does a re-roof take?", "Who can change bid fees?"]
  })[role] || ["What does a concrete driveway cost?", "Rank the shingles best to worst", "How does the bid fee work?"];
  var INTENTS = [
    { id: "greeting", domain: "general", phrases: ["good morning", "good afternoon", "good evening"], tokens: ["hi", "hello", "hey"], answer: (s2) => `Hi ${firstName(s2)} \u2014 I'm Reno, the Tiger Striped assistant. I can answer roofing, contractor, sales and admin questions using the company's live data. What would you like to know?` },
    { id: "thanks", domain: "general", phrases: ["thank you", "thanks a lot", "appreciate it"], tokens: ["thanks", "thank", "cheers"], answer: () => `Happy to help. Answers here come from the company's records and the built-in trade knowledge base, and the office line is 1-587-914-6423 if you want a person.` },
    { id: "capabilities", domain: "general", phrases: ["what can you do", "what can you help", "what do you know", "help me", "topics", "list of questions"], tokens: ["capabilities"], answer: (s2, role) => `I can answer across the whole company and all sixteen trades \u2014 for the ${role} view and every other role:

\u2022 Auctions: sealed bidding, bid fees, the office floor, closing times, awards
\u2022 Jobs and bundles: work orders, takeoffs, materials, progress reports, safety sign-offs
\u2022 Materials: shingles, underlayment, ice and water, nails, vents, flashing, quantities per roof
\u2022 Product quality: every approved shingle line ranked, brand deep dives, accessories, warranties, hail classes
\u2022 Roofing craft: tear-off, decking, flashing, valleys, ventilation, ridge caps, cold-weather sealing
\u2022 Partner: subscriptions, payouts, crew logs, progress
\u2022 Sales: work orders, pricing, invoices, receipts, seats
\u2022 Admin: MRR, billing runs, bid fee settings, permissions

${suggestionsFor(role).slice(0, 2).map((q) => `Try: "${q}"`).join("\n")}` },
    { id: "identity", domain: "general", phrases: ["who are you", "are you real", "are you a robot", "what are you"], tokens: ["robot", "bot", "assistant"], answer: () => `I'm Reno, the Tiger Striped assistant. I reason over the company's own records \u2014 auctions, work orders, crews and subscriptions \u2014 plus a built-in knowledge base on the trades and their materials. I am not a person, I cannot move money, and I cannot guarantee every answer is right. When Ask Reno uses AI, your question, screen text and company or customer records needed to answer it can be sent to a third-party AI provider outside Tiger Striped. With no company AI key, free public providers answer by default. With a company AI key, no free public AI provider is used. Do not type passwords, payment card numbers or private IDs.` },
    { id: "directdeposit", domain: "contractor", phrases: ["direct deposit", "get paid", "when do i get paid", "payroll", "crew payment", "release payment"], tokens: ["deposit", "payout", "paid"], answer: (s2) => `Partners and crew are paid by direct deposit. The office releases one crew payment from the job page after the work is complete and both the customer and Tiger Striped accept it. Ten percent is held back as a deficiency holdback and releases thirty days after the crew payment is released, once the punch list is closed. There is no fee to the crew.

The payment is recorded against the work order and appears in both the contractor's banking activity and the audit trail.` },
    { id: "audit", domain: "admin", phrases: ["audit trail", "reconciliation", "reconcile", "who did what", "records"], tokens: ["audit", "reconciliation", "reconcile"], answer: (s2) => `The Audit trail is append-only: every action records a reference, actor, subject and outcome. Reconciliation compares the ledger to settlement records and surfaces breaks; a correction is a new record that references the original.

There are ${(s2.audit || []).length} audit records. The office checks sign-ins and saves, and screen roles narrow which screens open.` },
    { id: "notifications", domain: "general", phrases: ["notifications", "alerts", "bell", "unread"], tokens: ["notification", "alert", "bell"], answer: (s2) => `The bell in the top bar holds ${(s2.alerts || []).filter((a) => !a.read).length} unread notification(s) out of ${(s2.alerts || []).length}. Opening one marks it read and takes you to the relevant screen.

Important events also create records: fraud cases, application decisions and billing runs all leave an audit entry, not just a notification.` },
    { id: "human", domain: "general", phrases: ["talk to a person", "speak to someone", "call support", "phone number", "human", "agent"], tokens: ["human", "person", "agent", "phone", "call", "callback"], answer: () => `Three ways to reach a person:

\u2022 Email \u2014 office@tigerstriped.ca, answered within one business day.
\u2022 Phone \u2014 1-587-914-6423, Mon\u2013Fri 7am\u20137pm MT, Sat 8am\u20134pm. For a site emergency call 911 first, then the office line.
\u2022 On site \u2014 the crew lead or partner contact named on the job page handles anything the crew touches.

Auction questions go to the sales associate who posted the work order; payout questions go to the office with the award reference.` },
    { id: "complaint", domain: "general", phrases: ["complaint", "escalate", "not handled properly", "unhappy", "ombudsman"], tokens: ["complaint", "escalate", "unhappy"], answer: () => `Call the office line and ask for the office manager, or email office@tigerstriped.ca with the job number. You get a written acknowledgement and a five business day target, and the complaint is logged in the audit trail.

If a case is still unresolved, escalate it from the case detail \u2014 it moves to a senior specialist with a 2-day response. Every step stays in the case record and audit trail.` },
    { id: "accessibility", domain: "general", phrases: ["large text", "high contrast", "reduce motion", "screen reader", "tty", "accessibility"], tokens: ["accessibility", "contrast", "tty", "motion"], answer: () => `Support \u2192 Accessibility turns on larger text, high contrast and reduced motion; the settings apply app-wide and persist in this browser.

If you use TTY or a relay service, call or email the office at 1-587-914-6423 or office@tigerstriped.ca and ask for accessibility support; we can arrange a callback. Case records can be downloaded as plain text. We aim to keep controls keyboard reachable; tell the office if any control blocks you.` },
    { id: "auction", domain: "roofing", phrases: ["how does the auction work", "auction price", "auction priced", "price set", "listing price", "96%", "reserve price", "sealed bid", "how is the winner chosen", "award the job"], tokens: ["auction", "reserve", "award", "winner"], answer: (s2) => `A work order becomes a sealed best-and-final auction at a labour price for its trade: a roofing job divides the sold price after 12.8% Tiger Striped, 8% sales staff, 50\u201365% materials (set per job) and 5% waste on materials by the unit count; other trades open at the city crew labour rate with the reserve set below the opening price. The auction publishes a ceiling (the labour budget) and keeps the office floor private. Partners submit one sealed bid per unit at or under the ceiling; after the first sealed bid, 1 super token adds one extra sealed bid so two can stand from the same partner. The lowest bid at or above the floor from a partner in good standing wins at that price, and a bid paid or covered by a super token wins a tie. The sold price is not shown to partners.

${openJobs2(s2).length} auction(s) are open right now. The best-and-final window runs 24 hours from posting, one bid per partner, and a partner can change the number before the close for no extra fee. Up to five partners can bid; partners never see each other\u2019s rates. Awarding is a sales/admin action and records the winner, the amount and an audit reference. A bid below the office floor is not awarded; if the window ends without an awardable bid, the job goes back on the board with a fresh 24-hour window. Each job carries ${money(withGst(s2.roofing?.bidFee ?? 8.5).total)} (${money(s2.roofing?.bidFee ?? 8.5)} + GST) once \u2014 changing your number before the window closes is free, and passing is free.` },
    { id: "bidfee", domain: "roofing", phrases: ["bid fee", "how much to bid", "5 dollars", "fee refund"], tokens: ["fee"], answer: (s2) => `Current bid fee:

\u2022 ${money(withGst(s2.roofing?.bidFee ?? 8.5).total)} per bid (${money(s2.roofing?.bidFee ?? 8.5)} + GST)

Watching and passing are free. The fee is charged once per job and deducted from your partner funds when you submit your first bid; changing your number before a sealed window closes is free. It keeps bidding serious \u2014 a partner pays only for a job they actually want \u2014 and helps cover Tiger Striped\u2019s cost of running the auction. It is not refunded if you are outbid. Top up your funds by credit/debit card through Stripe or by Interac e-Transfer.` },
    { id: "partnerfunds", domain: "contractor", phrases: ["wallet", "partner funds", "funds balance", "account balance", "top up", "top-up", "preload", "load funds", "email money transfer", "interac transfer"], tokens: ["wallet", "funds", "balance", "top"], answer: (s2) => {
      const c = (s2.roofing?.contractors || []).find((x) => x.id === currentPersona().contractorId) || (s2.roofing?.contractors || [])[0];
      return `Your partner funds account holds the money used for bids and seats. ${c ? `The balance shown in the portal is ${money(Number(c.walletBalance) || 0)}.` : "The current balance is shown on the partner dashboard and auction portal."}

\u2022 Every bid fee (${money(s2.roofing?.bidFee ?? 8.5)} plus GST) is deducted when you submit a bid.
\u2022 Your monthly partner subscription is paid from the same balance.
\u2022 Add funds with a credit or debit card through Stripe, or send an Interac e-Transfer to office@tigerstriped.ca with the memo PARTNER-${c?.id || "your-id"}.
\u2022 Card top-ups open the Stripe card form; e-Transfer top-ups are recorded as auto-deposits.

The balance and recent activity are on the Partner funds card in the portal.`;
    } },
    { id: "bidding", domain: "contractor", phrases: ["how do i bid", "place a bid", "submit a bid", "pass on a job", "watch a job"], tokens: ["bid", "pass", "watch"], answer: (s2) => `As a partner: open the Auction feed, choose a job (address and unit count are on every card), then Place a bid. Enter one sealed price per unit at or under the published ceiling; the office floor is private, and a bid below it loses. The bid is sealed and you get a confirmation. You can change your number before the 24-hour best-and-final window closes at no extra fee. Only five partners can bid on a job \u2014 once the fifth joins, the field closes to everyone else. The job page shows the labour ceiling and your own bid, never the customer's sold price.

Passing and watching are free. Each job carries ${money(withGst(s2.roofing?.bidFee ?? 8.5).total)} (${money(s2.roofing?.bidFee ?? 8.5)} + GST) once, and changing your number before the sealed window closes is free, which keeps bidding serious and helps cover Tiger Striped\u2019s cost of running the auction. ${openJobs2(s2).length} job(s) are open; your bids appear on the job page and in the feed.` },
    { id: "bundles", domain: "roofing", phrases: ["bundle count", "log installed", "progress report", "installed bundles"], tokens: ["bundle", "progress", "install"], answer: (s2) => `Bundle counts live on the job address, so the feed, job page and reports agree. The count is calculated from the measured roof area, and it drives the 13 material lines on the work order.

After a job is awarded, the contractor logs installed bundles from the job page. That updates daily, weekly, monthly and yearly progress, plus per-contractor completion. Across the company, ${bundleTotal(s2)} bundles have been logged so far.` },
    { id: "workorder", domain: "sales", phrases: ["create a work order", "new work order", "sales enters", "materials list", "13 material", "launch the auction"], tokens: ["work", "order", "material", "launch"], answer: () => `Sales picks the trade, enters the address, product and measured area. For a roofing job that means the roof area, roof type and per-square rate: the takeoff turns the area into bundles at 33.3 sq ft per bundle (3 bundles per square), adds a 5% waste allowance by default (the office can change it on the job) and calculates 13 material lines: field shingles, starter strip, hip and ridge cap, synthetic underlayment, ice and water shield, drip edge, valley metal, step flashing, ridge vent, nails, cap nails, pipe boots and sealant. Architectural shingles have a city base rate of ${money(ARCH_RATE_MIN)} to ${money(ARCH_RATE_MAX)} per square in the updated 2026 Alberta table, and pitch adds 4% for every point above 4/12, so the estimate is squares \xD7 base rate \xD7 pitch premium. Every other trade follows its own takeoff and unit in the estimator. Any line can still be adjusted up or down before launch.

Launching opens a sealed best-and-final auction at the per-unit ceiling on the work order; for roofing the ceiling is calculated from the labour pool and defaults to a rounded per-bundle amount, and the office floor defaults to 80% of the ceiling unless the office sets the reserve. The window runs 24 hours. The sold price is visible to sales during entry, but after launch only admins can see it. A draft can be saved and edited; once launched it appears in the contractor feed and starts accepting sealed per-unit bids.` },
    { id: "award", domain: "roofing", phrases: ["award job", "award the job", "who wins", "winning bid", "lowest bid"], tokens: ["award", "lowest", "win"], answer: (s2) => `The lowest sealed bid at or above the office floor wins the auction; sales or admin confirms the award from the job page. Awarding records the winner, the winning bid per unit, the labour total, timestamp and audit reference, and the job moves from open to awarded.

After the award, the customer signs the measured agreement, the invoice is issued and the full price is paid into escrow, the winning partner signs the subcontractor agreement and the daily safety plan, and then logs crew progress. The completion money leaves escrow only after both the customer and Tiger Striped accept the finished work and the supplier invoice is paid; then the crew is paid, less the 10% holdback that releases 30 days after the payment. ${openJobs2(s2).length} job(s) are still open.` },
    { id: "crewpay", domain: "contractor", phrases: ["release crew payment", "crew pay", "milestone payment", "contractor payment", "get paid for the job"], tokens: ["crew", "milestone", "payout"], answer: (s2) => `Crew pay is released once from the job page after the work is complete and both the customer and Tiger Striped accept it. The payment is sent by direct deposit \u2014 same day, no fee to the crew. Ten percent is held back for thirty days after the payment is released, then releases once the punch list is closed.

Each payout is tied to a work order and recorded in the audit trail, so the contractor and the office see the same record. There are ${(s2.roofing?.workOrders || []).length} work orders on file.` },
    { id: "weather", domain: "roofing", phrases: ["the weather", "weather like", "rain", "wind", "workable", "forecast"], tokens: ["weather", "rain", "wind", "snow", "cold"], answer: () => `The portal shows a seven-day forecast for the selected city. Roof work is flagged as not recommended when wind is above 40 km/h or the rain chance is 60% or higher.

Below 5\xB0C, ice and water membrane is recommended, and shingle sealing can be affected. The forecast is advisory \u2014 the crew lead still makes the call on site.` },
    { id: "contractorsub", domain: "contractor", phrases: ["375 subscription", "400 subscription", "2500 subscription", "main partner", "worker subscription", "contractor subscription", "per worker", "what does the subscription cover", "my plan"], tokens: ["subscription", "worker", "seat"], answer: (s2) => `Partner crew seats follow crew size: 1 seat is $400 a month for up to 4 workers, 2 seats are $800 a month for up to 8 workers, and 3+ seats use the $2,500 package for 12+ workers (it also covers crews of 9 to 11). The fee is paid from your partner funds balance and includes the auction feed, bidding, crew logs, progress reports and direct deposit for payouts. A main partner is the premium advertising tier: $2,500 a month, a full written page and placement across Tiger Striped advertising, with two main partners per trade. Outside-the-trades partners pay the same $2,500 a month for their advertising page and placement. Only an administrator can appoint either from the Partners portal.

Your portal shows your crew seat plan, billed monthly; a past-due plan pauses bidding until it is paid. Partners see their own plan and invoices, not the whole company's revenue.` },
    { id: "salesseat", domain: "sales", phrases: ["sales seat", "sales subscription", "per sales", "seat cost", "sales plan"], tokens: ["sales", "seat"], answer: (s2) => `Sales seats follow the size of the sales team: 1 salesman is 1 seat at $400 a month, 2 salesmen are 2 seats at $800 a month, and 3+ salesmen are 3 seats at the $2,500 package. The plan includes work-order creation, quantity visibility on every job, auction launching and the sales dashboard. The company has ${s2.roofing?.salesSeats ?? 0} sales seat(s) on a team of ${(s2.roofing?.salesStaff || []).length} salesmen.

Sales seats are billed monthly through the subscription portal. Sales staff do not see company-wide revenue or bid-fee controls \u2014 those are admin-only.` },
    { id: "adminsubs", domain: "admin", phrases: ["mrr", "subscription revenue", "run billing", "billing run", "invoice register", "subscription portal"], tokens: ["mrr", "revenue", "billing", "invoice"], answer: (s2) => `The admin-only subscription portal shows recurring revenue, seats, invoices and billing runs. Current MRR is ${money(s2.roofing?.subscriptions?.mrr ?? 0)} with ${(s2.roofing?.subscriptions?.invoices || []).length} invoices on file. Partner seats are 1 seat $400 for up to 4 workers, 2 seats $800 for up to 8 workers, and the 3+ seat package at $2,500 for 12+ workers. Sales seats are 1 salesman $400, 2 salesmen $800, and 3+ salesmen $2,500 as 3 seats.

Run monthly billing creates invoices for every active plan and records a billing run. Export gives the invoice register. The portal is hidden and route-gated for every other role.` },
    { id: "bidfeeset", domain: "admin", phrases: ["change the bid fee", "change bid fees", "change bid fee", "edit bid fees", "set the bid fee", "bid fee settings", "who can change bid fees", "who can change fees"], tokens: ["bid", "fee", "admin"], answer: (s2) => `Only an administrator can change bid fees, from Subscription revenue \u2192 Bid fee options. The current fee is ${money(withGst(s2.roofing?.bidFee ?? 8.5).total)} per bid (${money(s2.roofing?.bidFee ?? 8.5)} + GST).

Changes apply to future bids and new auctions; bids already placed keep the fee they were charged. Each change writes an audit record with the old and new values.` },
    { id: "permissions", domain: "admin", phrases: ["what can each role see", "role permissions", "who can see what", "admin only", "switch role"], tokens: ["role", "permission", "admin"], answer: () => `Role visibility:

\u2022 Customer \u2014 own customer portal, quotes, contracts, invoices and messages
\u2022 Crew member \u2014 own jobs, check-in, daily progress and safety sign-offs
\u2022 Contractor partner \u2014 auction feed, sealed bids, crew, jobs, payouts and messenger
\u2022 Sales associate \u2014 work orders, estimates, quotes, invoices, sales desk and customer book
\u2022 Administrator \u2014 everything, including accounting, subscription revenue, payroll and Roles & screens

An administrator can also give a person a named screen role that opens only the screens it lists. The base role still decides what the account can do; the screen list narrows what it sees and never adds powers. Welcome, Privacy and Support stay open for every role.` },
    { id: "progress", domain: "sales", phrases: ["bundles sold", "sales per day", "progress per partner", "top partners", "star rating"], tokens: ["sold", "rating", "contractor", "series"], answer: (s2) => `The roofing dashboard rolls up bundles per day, week, month and year, plus per-contractor progress and sales per day. Partner cards show customer star ratings, and the top-50 list ranks by completed work.

${bundleTotal(s2)} bundles are logged so far. Sales can see counts on every address; partners see their own progress against the job.` },
    { id: "rolemode", domain: "general", phrases: ["my role", "which role", "switch to contractor", "switch to sales", "change role"], tokens: ["switch", "view"], answer: (s2) => `You are viewing as ${s2.role}. An administrator account can use the role selector in the top bar to switch between Partner, Sales associate, Administrator and Customer views. Other accounts open only their own portal and do not see the selector.

The screen and menu follow the account's base role and any named screen role it holds, and admin-only screens stay gated.` },
    { id: "stone", domain: "general", phrases: ["stone veneer", "masonry stone", "manufactured stone", "honey badger", "stone brand", "stone cost", "natural stone", "ledgestone"], tokens: ["stone", "masonry", "veneer", "ledgestone", "honeybadger"], answer: (s2, role, t) => tradeSupportAnswer("stone", t) },
    { id: "vinyl", domain: "general", phrases: ["vinyl siding", "siding", "rhino", "soffit", "fibre cement", "hardie", "siding brand", "siding cost"], tokens: ["vinyl", "siding", "soffit"], answer: (s2, role, t) => tradeSupportAnswer("siding", t) },
    { id: "stripe", domain: "general", phrases: ["stripe", "payment link", "checkout", "pay the bid fee", "how do i pay", "card payment", "billing"], tokens: ["stripe", "checkout", "payment"], answer: (s2) => {
      const c = (s2.roofing?.contractors || []).find((x) => x.id === currentPersona().contractorId);
      return `Bid fees and monthly seats are paid from the partner funds balance${c ? ` (${money(Number(c.walletBalance) || 0)} right now)` : ""}. Add funds with a credit or debit card through the secure Stripe card form, or send an Interac e-Transfer to office@tigerstriped.ca with the memo PARTNER-${c?.id || "your-id"}.

Each bid fee (${money(withGst(s2.roofing?.bidFee ?? 8.5).total)} including GST) comes out of the balance when the bid is submitted. The $400 listed partner subscription \u2014 or $2,500 main partner or outside-partner advertising subscription \u2014 comes out of the same balance. The Payment Links in Subscription revenue \u2192 Stripe payments are optional separate links for sales seats and test charges; partner card top-ups use Stripe directly.`;
    } },
    { id: "roofcraft", domain: "roofing", phrases: ["start to finish", "tear off to shingles", "tearing the shingles off", "whole roof", "walk me through a roof", "walk me through the roof", "how do you roof", "roof from scratch", "roofing process", "full process", "explain the roof", "foreman", "how a roof goes together", "roof a house"], tokens: ["foreman", "craft", "roofprocess"], answer: () => `Think of a roof as ten stages, and every one of them can bite you later if you rush it:

1. Set up and protect \u2014 tarp the plants, plywood against the siding, dumpster on boards, ladders tied off.
2. Tear off \u2014 shingle shovel and flat bar, all the way to the deck. Two layers is the limit on most warranties.
3. Deck check \u2014 walk every panel, replace soft sheathing, re-nail what is loose, look for sag.
4. Ice and water \u2014 eaves, both sides of valleys, around every penetration.
5. Underlayment \u2014 synthetic or 15 lb felt, 2" side laps, 4" end laps, over the ice and water.
6. Drip edge \u2014 eave first and under the membrane, rake over the underlayment.
7. Flashing \u2014 step flashing at walls, counter-flashing at the chimney, a boot on every pipe, kick-outs where a wall meets a gutter.
8. Starter course, then field shingles \u2014 joints staggered, exposure exact, level checked every five courses.
9. Nail it right \u2014 6 nails on architectural, on the nail line, flush, never overdriven.
10. Ridge, vents, cleanup and inspection \u2014 cap the ridge, balance the ventilation, magnet-sweep twice, attic check for daylight.

Ask me about any single stage and I will give you the numbers.` },
    { id: "teardown", domain: "roofing", phrases: ["tear off", "tearing off", "strip the shingles", "strip the roof", "remove old shingles", "tear-off", "old shingles off", "shingle shovel"], tokens: ["teardown"], answer: () => `Tear-off is grunt work with rules:

\u2022 Two layers is the practical limit \u2014 most manufacturers will not warrant a third, and the deck gets heavy and hot.
\u2022 Work from the ridge down in strips. Shingle shovel under the course, flat bar at the edges so you do not chew the sheathing.
\u2022 Protect first: tarp the garden, plywood on the siding, dumpster on plywood rather than the driveway, and check the street permit.
\u2022 Bag nails as you go, then run a magnet over the lawn, walkway and driveway twice. Tires find what your eyes miss.
\u2022 Once it is bare, walk the whole deck: soft spots, delamination, popped nails, rot at the eaves and valleys. That walk decides whether it is a re-roof or a deck repair.
\u2022 Never leave a bare deck open overnight in Alberta. Tarp it, weight the tarp \u2014 a 4 pm hail storm turns an open deck into a flooded house.

A 2,000 sq ft ranch with a 3\u20134 man crew is most of a day to strip, and you will want a dumpster per 20\u201325 squares.` },
    { id: "deck", domain: "roofing", phrases: ["decking", "sheathing", "osb", "plywood", "soft spot", "rotten deck", "replace the deck", "roof deck", "deck repair"], tokens: ["decking", "sheathing"], answer: () => `The deck is the part nobody sees and everything depends on:

\u2022 7/16" OSB or 3/8" plywood minimum on 24" centres. If it flexes under your knee, it is coming out.
\u2022 Replace any panel that is delaminated, swollen, or soft around valleys, chimneys and eaves \u2014 water finds those first.
\u2022 Leave a 1/8" gap between panels for expansion. Butted tight panels buckle and pop nails.
\u2022 Re-nail loose panels 6" on the edges, 12" in the field, into the rafters \u2014 not into the old nail holes.
\u2022 Check the fascia and soffit while you are there. Rotten fascia means the drip edge has nothing to hold and the gutter will sag.
\u2022 Sweep the deck clean before membrane. Grit under ice and water is a blister waiting to happen.

A deck repair now is cheaper than a callback in February.` },
    { id: "tools", domain: "roofing", phrases: ["what tools", "tools of the trade", "what do i need on the truck", "tool list", "what gear", "equipment list"], tokens: ["tools", "tool", "equipment"], answer: () => `What actually rides on the truck for a tear-off and re-roof:

Tear-off: shingle shovel, flat bar, pitchfork, square shovel, wheelbarrow, tarps, magnetic sweeper, 5-gallon buckets for nails.
Deck: hammer or 15-degree nailer, framing square, circular saw, recip saw for nails and sheathing.
Dry-in: utility knife with hook blades, tin snips and hand seamer for metal, chalk line, tape measure, roofing nailer with 1-1/4" coil nails, hammer for spot nailing.
Details: caulking gun with roofing cement, pop rivets, step flashing, W-valley, drip edge, pipe boots.
Safety: harness and lanyard, roof anchors, roof jacks and planks, ladder stabiliser, soft-soled boots, gloves, eye protection.
Finishing: leaf blower or broom for granules, gutter scoop, spare bundle, business cards.

One rule from the old guys: a sharp hook blade and a chalk line will save you more time than any power tool on the roof.` },
    { id: "icewater", domain: "roofing", phrases: ["ice and water", "ice water shield", "ice dam", "eave membrane", "water shield", "ice barrier", "eave protection"], tokens: ["membrane", "icedam"], answer: () => `Ice and water shield is cheap insurance, and in Alberta it is standard on every roof I do:

\u2022 Along the eaves, at least 900 mm past the inside face of the exterior wall \u2014 that is the code line for heated roofs, and I run a full 3 ft up from the wall here.
\u2022 Both sides of every valley, 18\u201336" wide.
\u2022 Around chimneys, skylights, and every pipe penetration \u2014 anywhere water can back up.
\u2022 It goes straight on the clean deck, under the underlayment, and the eave drip edge goes under it.
\u2022 Overlap runs 6" and roll it down hard with your palm or a roller. Bubbles are where the ice gets in.

An ice dam is really a heat problem: the attic melts snow, it refreezes at the cold eave. The membrane buys you time \u2014 ventilation and insulation fix the cause.` },
    { id: "underlayment", domain: "roofing", phrases: ["underlayment", "tar paper", "felt paper", "synthetic felt", "roofing felt"], tokens: ["underlayment"], answer: () => `Underlayment is the second line of defence:

\u2022 15 lb felt or a synthetic. Synthetic is lighter, does not wrinkle and does not tear at the eaves in wind \u2014 that is what I put on a real roof.
\u2022 Side laps 2", end laps 4", always lapped so water runs over the top of the layer below. Start at the eave, work up.
\u2022 It goes over the ice and water shield, never under it.
\u2022 On 4/12 and steeper one layer is standard; 3/12 to 4/12 gets doubled or a manufacturer-approved low-slope system.
\u2022 Do not leave it exposed for days \u2014 UV eats synthetic felt and wind lifts the laps.
\u2022 Chalk your course lines before shingles. A snapped line every five courses keeps the exposure honest.` },
    { id: "dripedge", domain: "roofing", phrases: ["drip edge", "eavestrough", "gutter edge", "rake edge", "fascia edge"], tokens: ["dripedge", "gutter"], answer: () => `Drip edge is a ten-minute detail per side that decides whether the fascia rots:

\u2022 Eave (bottom) drip edge goes on first, under the ice and water shield, so water sheds off the membrane into the gutter.
\u2022 Rake (gable) drip edge goes over the underlayment, so water running down the rake cannot get behind it.
\u2022 Overhang the fascia about 1/4"\u20133/4". More and the gutter misses the water; less and it wicks back.
\u2022 Nail every 12" and at every joint, and lap the pieces 2" in the direction water runs.
\u2022 Set the gutters so the roof edge dumps inside them, hangers every 24" \u2014 an Alberta ice load finds a weak gutter.
\u2022 If the fascia is soft, fix it before the drip edge goes on. Otherwise you are nailing to sponge.` },
    { id: "flashing", domain: "roofing", phrases: ["step flashing", "flashing", "chimney", "skylight", "pipe boot", "kick out", "wall flashing", "counter flashing"], tokens: ["flashing", "chimney", "skylight"], answer: () => `Most callbacks I get are flashing, not shingles:

\u2022 Step flashing at sidewalls: one L-piece per course, woven into the shingles, 4" up the wall and 4" onto the roof, never face-nailed through the shingle above it.
\u2022 Counter-flashing over the step flashing, set into a reglet or a sealed groove in the masonry.
\u2022 Chimneys: a cricket on the uphill side when it is wider than 30", counter-flashing all round, and a new cap and crown if the old ones are cracked.
\u2022 Skylights: follow the kit exactly \u2014 head, sill, both curbs \u2014 with ice and water under the whole thing.
\u2022 Pipe boots on every penetration, sized right, rubber collar seated, stainless ring. Lead boots on the hot-side stacks.
\u2022 Kick-out flashing where a sidewall meets a gutter, so water goes into the gutter instead of behind the siding.
\u2022 Sealant is a backup, not a flashing. If sealant is the only thing keeping water out, it is wrong.` },
    { id: "valley", domain: "roofing", phrases: ["valley", "open valley", "woven valley", "closed cut valley"], tokens: ["valley"], answer: () => `Valleys carry more water than any other part of the roof, so we do not get creative:

\u2022 Ice and water down both sides first, 18\u201336" wide.
\u2022 Open metal valley is my default in Alberta: 24" wide, 16\u201320" exposure, fastened at the edges only, shingles trimmed back from the centre line.
\u2022 Closed-cut: the larger roof plane runs through the valley, the other side is cut parallel about 2" off centre and the cut edge is sealed.
\u2022 Woven valleys look tidy on steep simple roofs but they hold debris \u2014 not what you want under snow.
\u2022 Keep nails 6" off the centre line and never nail through the pan in the water path.
\u2022 Trim so water cannot run sideways under the cut edge, and check the valley is straight from the ground before you leave.` },
    { id: "ventilation", domain: "roofing", phrases: ["ventilation", "ridge vent", "soffit vent", "attic vent", "intake vent", "exhaust vent", "attic breathing"], tokens: ["ventilation", "soffit"], answer: () => `A roof that cannot breathe dies early \u2014 curled shingles, ice dams, mould:

\u2022 Rule of thumb: 1 sq ft of net free vent area per 150 sq ft of attic floor, split 50/50 between intake and exhaust.
\u2022 Intake at the soffits, continuous, with baffles so insulation does not block it.
\u2022 Exhaust at the ridge: cut 2" each side of the ridge, set the vent over its filter, and never cover it with ridge cap.
\u2022 On a hip roof with no ridge, box vents or a powered vent \u2014 but keep the intake balanced or you will pull air out of the house.
\u2022 Keep 4\u20136 ft between a ridge vent and a gable end, and do not mix ridge vents with turbines or powered vents on the same attic.
\u2022 A hot attic bakes shingles from underneath. That is a warranty claim, not just a comfort issue.` },
    { id: "starter", domain: "roofing", phrases: ["starter strip", "starter course", "first course", "offset the shingles", "stagger the shingles", "stagger"], tokens: ["starter"], answer: () => `The starter course is what stops wind getting under the roof:

\u2022 Use the manufacturer's starter strip, or a 3-tab turned upside down with the tabs cut off. Never start with a regular field shingle.
\u2022 Run it along the eave, flush with the drip edge or back 1/4"\u20133/8", sealant strip facing up.
\u2022 Nail it high, above the exposure line, so the first field course covers the nails.
\u2022 The first field course goes right on top, offset half a tab, so joints never line up.
\u2022 Stagger every course at least 6" \u2014 a full tab on 3-tab \u2014 and never let four corners meet.
\u2022 Check the exposure every few courses with a chalk line. Drift a 1/4" a course and you are a full tab out by the ridge, and the last course will not fit.` },
    { id: "install", domain: "roofing", phrases: ["install shingles", "install the shingles", "lay the shingles", "shingle course", "racking shingles", "exposure line", "run the shingles"], tokens: ["exposure"], answer: () => `Laying field shingles is rhythm and discipline:

\u2022 Work up from the eave in one direction, so every lap faces away from the weather.
\u2022 Architectural shingles: follow the manufacturer's exposure (usually 5 5/8" on metric); 3-tab is 5". The exposure line is moulded into the shingle \u2014 use it.
\u2022 Rack them in a stair-step if you are working alone, or run full courses with a helper. Either way the joints stay staggered.
\u2022 Keep the shingle square to the eave. If the eave is not straight, snap a chalk line and trim \u2014 do not follow a crooked fascia.
\u2022 Press each course into the adhesive strip of the one below, especially at the rakes and valleys.
\u2022 Walk on the flats, not the tabs, and stay off fresh sealant in the heat.
\u2022 Check every five courses: level, exposure, no high nails. Fix it now, not from the ground later.` },
    { id: "nailing", domain: "roofing", phrases: ["nail pattern", "nailing pattern", "how many nails", "high nail", "nail line", "overdriven nails", "nail the shingles", "nails per shingle"], tokens: ["nails", "nail"], answer: () => `Nailing is where most wind claims are won or lost:

\u2022 4 nails per shingle on 3-tab, 6 on architectural \u2014 and 6 on anything in an exposed Alberta location. Some manufacturers want 6 everywhere for the wind warranty.
\u2022 12-gauge, 1-1/4" coil roofing nails, long enough to get 3/4" into the deck.
\u2022 On the nail line: about 1" above the exposure line and 1-1/2" in from each end.
\u2022 Drive them flush with the surface \u2014 not through it, not proud. An overdriven nail cuts the mat; a high nail holds nothing.
\u2022 Nail straight. An angled nail tears the shingle and rusts at the head.
\u2022 In valleys keep nails 6" off the centre line. At ridges and hips, nail where the cap will cover.
\u2022 Spot-check behind the crew with a hammer handle \u2014 if it slides under a head, it is high.

Six nails, straight, flush. Every shingle.` },
    { id: "ridgecap", domain: "roofing", phrases: ["ridge cap", "hip and ridge", "hip cap", "ridge shingles", "cap the ridge", "the ridge", "ridge line"], tokens: ["ridge", "hipcap"], answer: () => `Ridge and hip caps finish the job and seal the top:

\u2022 Use the matching manufacturer's hip and ridge cap \u2014 it is made to bend and has the right exposure.
\u2022 About 5" exposure, lapped so the overlap faces away from the prevailing weather, two nails per cap about 1" from each edge and 1" above the exposure line. More in high wind.
\u2022 Start at the bottom of a hip and work up. On a ridge, start at the end away from the weather.
\u2022 Keep the cap centred on the ridge line \u2014 a wandering ridge cap is the first thing you see from the street.
\u2022 With a ridge vent, the cap goes over the vent profile, never straight over the vent slots.
\u2022 Cut the last cap to fit, seal the end, and check the whole ridge from the ladder before you come down.` },
    { id: "sealing", domain: "roofing", phrases: ["seal down", "cold weather", "too cold", "temperature", "hand seal", "windy", "seal the shingles", "sealant strip"], tokens: ["temperature", "seal"], answer: () => `Shingles seal with sun and heat, and Alberta does not always cooperate:

\u2022 The adhesive strip needs about 10\xB0C and direct sun to activate. Below that they will sit unsealed until spring.
\u2022 Manufacturer minimums are usually around 5\xB0C for installation. Below freezing it is cold-weather handling: keep bundles warm, do not walk the roof more than you must, and hand-seal.
\u2022 Hand-sealing is a dab of roofing cement under each tab, about the size of a loonie, pressed down. Tedious, but it is what keeps a November roof on until June.
\u2022 Wind is the other killer \u2014 above roughly 40 km/h, stop. Shingles become sails and the tear-off turns into a mess.
\u2022 Never roof over wet or frosty decking. Trapped moisture blisters the mat.
\u2022 Too cold or too windy? Tarp it and come back. A tarp is cheaper than a re-roof.` },
    { id: "bundlemath", domain: "roofing", phrases: ["how many bundles", "how many shingles", "per square", "coverage", "waste factor", "how much material", "squares of shingles", "order materials", "material takeoff"], tokens: ["coverage", "square"], answer: () => `Material math, the way I order it:

\u2022 A square is 100 sq ft of finished roof.
\u2022 Field shingles: 33.3 sq ft per bundle, so 3 bundles per square. GAF Timberline HDZ, Malarkey Highlander and IKO Cambridge/Dynasty all publish 3 bundles per 100 sq ft. Heavier designer lines can take 4-5, so read the wrapper.
\u2022 Measure the roof planes, not the floor plan \u2014 length \xD7 width per plane, then add hips, ridges and valleys separately.
\u2022 Waste: 10% on a simple gable, 15% on hips and valleys, 20% on a cut-up roof with dormers and skylights.
\u2022 Starter strip: 105 linear feet per bundle, run along eaves and rakes.
\u2022 Hip and ridge cap: 25 linear feet per bundle (GAF Seal-A-Ridge), measured over ridge plus hips \u2014 do not subtract ridge vent.
\u2022 Underlayment: synthetic covers 10 squares (1,000 sq ft) per roll, less laps; 15 lb felt is about 4 squares.
\u2022 Ice and water: a 36" \xD7 66.7' roll covers 2 squares. In Alberta run a 6 ft band up the eaves (two courses) plus every valley and penetration.
\u2022 Drip edge: 10 ft pieces with a 2" lap, along eaves and rakes.
\u2022 Nails: 320 per square at 4 per shingle, 7,200 per coil box; 6-nail high-wind pattern takes more.
\u2022 Ridge vent: 4 ft sections along the ridge, matched to soffit intake.
\u2022 Leave a spare bundle with the homeowner \u2014 future repairs match the dye lot.` },
    { id: "inspection", domain: "roofing", phrases: ["final inspection", "punch list", "clean up", "cleanup", "magnet sweep", "before you leave", "before i leave", "check before leaving", "walk the roof", "quality check", "final walk"], tokens: ["inspection", "magnet"], answer: () => `The last hour on site is what the customer remembers:

\u2022 Walk every plane: exposure straight, caps tight, no lifted tabs, no exposed nails.
\u2022 Re-check the details \u2014 every pipe boot, both chimney corners, valley cuts, kick-outs and ridge ends.
\u2022 Go into the attic with a light: daylight at a penetration, staining on the deck, nails poking through the sheathing.
\u2022 Magnet-sweep the yard, driveway, walkway and gutters twice, then rinse the gutters.
\u2022 Clean granules off siding, windows and eavestrough \u2014 they stain stucco and clog downspouts.
\u2022 Photograph the finished roof, the flashings and the attic. That is your warranty evidence and the customer's proof.
\u2022 Hand over the spare bundle, the warranty card and the bill, then walk it with the homeowner.

A clean site and an honest walkthrough prevent more callbacks than any tube of sealant.` },
    { id: "safetycraft", domain: "roofing", phrases: ["fall protection", "harness", "ladder safety", "tie off", "scaffold", "ohs", "work safe", "safety plan"], tokens: ["harness", "ladder", "safety"], answer: () => `No roof is worth a fall. Alberta rules are simple and I enforce them:

\u2022 Fall protection is required once you are working at 3 m \u2014 about 10 ft. Harness, lanyard, proper anchor, or a guardrail system.
\u2022 Anchor to a manufactured roof anchor at the ridge, not a chimney or a vent pipe. Inspect the anchor and lanyard every morning.
\u2022 Ladders: 1:4 angle, 3 ft above the eave, tied off at the top, firm footing. Never carry a bundle up a ladder \u2014 hoist it.
\u2022 Keep 10 ft from power lines, and watch the service drop at the eave on older Alberta houses.
\u2022 Roof jacks and a plank walkway on steep pitches. Do not "just balance" on a 10/12.
\u2022 Soft-soled boots, not hard-lug work boots \u2014 lugs tear shingles and slip on granules.
\u2022 Do not walk a cold roof in the morning. Frost on granules is ice.
\u2022 The safety plan is signed before the first bundle comes off the truck, and every worker signs the daily tailgate \u2014 the app files that with the work order.` },
    { id: "troubleshoot", domain: "roofing", phrases: ["roof leak", "nail pop", "curling shingles", "algae", "moss", "granule loss", "granules", "blown off", "missing shingles", "ice dam leak", "roof repair", "shingles curling"], tokens: ["leak", "curling", "algae"], answer: () => `When a roof leaks, work from the leak up, not the ceiling down:

\u2022 Water travels. The stain is usually downhill of the hole \u2014 check valleys, chimney corners, pipe boots, skylights and wall step flashing first.
\u2022 Curling shingles are usually ventilation or age. Fix the attic before you re-roof or the new roof does the same thing.
\u2022 Nail pops are overdriven or short nails working back out. Reset, seal and re-nail beside them \u2014 do not just hammer them down.
\u2022 Black streaks are algae, not dirt. Copper-bearing granules or a zinc strip stop it; pressure washing ruins the roof.
\u2022 Granules in the gutter on a new roof are normal for a few months. A bald spot on an old roof is not.
\u2022 Missing tabs after wind: check the sealant line and the nail pattern. If the deck was nailed high, the whole plane is suspect.
\u2022 Ice dam leaks come from heat loss and poor ventilation \u2014 clear the eave now, fix the attic before next winter.
\u2022 Repair with matching shingles from the same dye lot, hand-sealed, and photograph it.` },
    { id: "warrantycraft", domain: "roofing", phrases: ["manufacturer warranty", "warranty void", "class 4", "wind warranty", "installation requirements", "warranty claim"], tokens: ["warranty"], answer: () => `Manufacturer warranties are mostly about how you installed it:

\u2022 Match the whole system \u2014 shingles, starter, ridge cap, underlayment and ventilation from the same manufacturer. That is what unlocks the extended coverage.
\u2022 Nail pattern is the first thing an adjuster checks: 4 or 6 nails, on the nail line, flush. High or overdriven nails void wind coverage.
\u2022 Ventilation has to be balanced. A hot, wet attic is an exclusion.
\u2022 Do not roof over a third layer, and do not install below the manufacturer's minimum temperature without their cold-weather method.
\u2022 Class 4 shingles are impact-rated for hail. In Alberta that can matter for insurance, but only if the whole roof is Class 4 \u2014 shingles, underlayment and flashing as listed.
\u2022 Keep receipts, bundle labels and photos. A warranty claim without documentation is an argument.

That is exactly why the job file keeps the photos, the safety log and the signed contract.` },
    /* ---------- Product quality: brand-by-brand, ranked, accessories, warranties ---------- */
    {
      id: "productquality",
      domain: "roofing",
      phrases: ["best shingle", "which shingle", "which brand", "best brand", "best quality", "better shingle", "shingle quality", "shingle comparison", "compare shingle", "rank the shingle", "gaf", "iko", "malarkey", "owens corning", "timberline", "duration storm", "mystique", "vangard", "dynasty", "nordic", "vista ar", "highlander", "best material", "best underlayment", "best nails", "hail rating", "class 4", "class 3", "how do you judge", "what makes a good shingle", "worst shingle", "quality of"],
      tokens: ["quality", "brand", "rank", "grade", "comparison"],
      answer: (s2, role, q) => productQualityAnswer(q)
    }
  ];
  /* Every trade in the company file answers from its own knowledge module, so a
     plumber, a welder and a roofer all get the same depth of answer. */
  TS_TRADES.forEach((trade) => {
    INTENTS.push({
      id: `trade:${trade.id}`,
      domain: "general",
      phrases: trade.phrases,
      tokens: trade.tokens,
      answer: (s2, role, t) => tradeSupportAnswer(trade.id, t)
    });
  });
  var answerFor = (question, s2, role) => {
    const t = normalize(question);
    if (!t) return { text: "Ask me anything about banking, cards, roofing, contractor pay, sales or admin.", topic: "capabilities" };
    const words = new Set(t.split(" ").map(canon));
    /* Name the trade in the question and that trade answers, ahead of a generic
       roofing intent that happens to share a word. */
    let tradeHit = null;
    TS_TRADES.forEach((trade) => {
      let weight = 0;
      (trade.phrases || []).forEach((p) => { if (t.includes(p)) weight = Math.max(weight, p.split(" ").length === 1 ? 9 : 18 + p.split(" ").length); });
      (trade.tokens || []).forEach((tok) => { if (words.has(canon(tok))) weight = Math.max(weight, 9); });
      if (weight && (!tradeHit || weight > tradeHit.weight)) tradeHit = { id: trade.id, weight };
    });
    let best = null;
    let bestScore = 0;
    INTENTS.forEach((intent) => {
      if (intent.domain === "banking") return;
      let score = 0;
      (intent.phrases || []).forEach((p) => {
        if (t.includes(p)) score += 6 + p.split(" ").length;
      });
      const matched = /* @__PURE__ */ new Set();
      (intent.tokens || []).forEach((tok) => {
        const key = canon(tok);
        if (words.has(key) && !matched.has(key)) {
          matched.add(key);
          score += 3;
        }
      });
      if (tradeHit && intent.id === `trade:${tradeHit.id}`) score += tradeHit.weight;
      /* A named trade that is not roofing should not lose to a roofing answer
         that happens to share a word like "square" or "cost". */
      if (tradeHit && tradeHit.id !== "roofing" && intent.domain === "roofing" && !String(intent.id).startsWith("trade:")) score -= 8;
      if (intent.domain === ROLE_DOMAIN[role]) score += 1.5;
      if (s2.aiLastTopic === intent.id && isFollowUp(t)) score += 5;
      if (score > bestScore) {
        bestScore = score;
        best = intent;
      }
    });
    if (!best || bestScore < 3) {
      return { text: `I want to give you a precise answer rather than guess. I can help with:

\u2022 Auctions \u2014 bid fees, best-and-final rules, closing times, awards
\u2022 Jobs \u2014 work orders, takeoffs, bundles, progress, safety
\u2022 Materials \u2014 shingles, underlayment, ice and water, nails, vents
\u2022 Product quality \u2014 lines ranked best to worst, brands, warranties, hail classes
\u2022 Craft \u2014 tear-off, decking, flashing, valleys, ventilation, nailing, final inspection
\u2022 Partner \u2014 subscriptions, bidding, crew logs, payouts
\u2022 Sales \u2014 pricing, invoices, receipts, bundles sold
\u2022 Admin \u2014 MRR, billing runs, bid fees, permissions
\u2022 All sixteen trades \u2014 roofing, siding, stone, solar, heating & cooling, electrical, plumbing, steamfitting, carpentry, drywall, welding, windows & doors, eavestrough, painting, insulation, concrete: brands ranked, Alberta code rules, price bands and the step-by-step

Try: "${suggestionsFor(role)[0]}" \u2014 or call the office at 1-587-914-6423.`, topic: "capabilities" };
    }
    return { text: best.answer(s2, role, t), topic: best.id };
  };
  var SUPPORT_TIERS = [
    {
      id: "standard",
      name: "Standard",
      price: "Included with every paid seat",
      response: "First reply within 1 business day",
      points: [
        "Support screen, Reno assistant and every Help & training guide",
        "Email office@tigerstriped.ca",
        "Office line 1-587-914-6423 in office hours",
        "Site emergency: call 911 first, then the office line"
      ]
    },
    {
      id: "priority",
      name: "Priority",
      price: "$149 CAD per company / month",
      response: "First reply within 4 business hours",
      points: [
        "Everything in Standard",
        "One 60-minute remote onboarding session",
        "30-minute review each quarter",
        "No 24-hour telephone line"
      ]
    },
    {
      id: "enterprise",
      name: "Enterprise",
      price: "$399 CAD per company / month",
      response: "First reply within 2 business hours",
      points: [
        "Everything in Priority",
        "Named support contact",
        "90-minute onboarding plus two crew training sessions",
        "Quarterly service review; signed SLA or 24/7 phone only by separate written agreement"
      ]
    }
  ];

  var DEFAULT_TIER_IDS = SUPPORT_TIERS.map((tier) => tier.id);
  function cleanSupportTier(raw, fallbackId) {
    if (!raw || typeof raw !== "object") return null;
    const id = String(raw.id || fallbackId || "").trim().slice(0, 40);
    const name = String(raw.name || "").trim().slice(0, 60);
    const price = String(raw.price || "").trim().slice(0, 100);
    const response = String(raw.response || "").trim().slice(0, 120);
    if (!id || !name || !price || !response) return null;
    const points = (Array.isArray(raw.points) ? raw.points : String(raw.points || "").split("\n")).map((point) => String(point || "").trim().slice(0, 200)).filter(Boolean).slice(0, 12);
    return { id, name, price, response, points };
  }
  function supportTiersOf(s2) {
    const held = Array.isArray(s2?.supportTiers) ? s2.supportTiers.map((tier) => cleanSupportTier(tier)).filter(Boolean) : [];
    if (!held.length) return SUPPORT_TIERS;
    /* Once a tier list is saved, that list is the truth. That is what lets an
       owner delete a default tier and keeps the order they set. Reset clears
       the saved list and brings the three defaults back. */
    return held.slice(0, 8);
  }

  function supportB2CardHtml(isAdmin) {
    let statusBadge = badge("Owner only", "muted");
    let body = `<p class="small muted">Only an administrator can see the B2 off-site backup status. The owner can check it on this screen and in Import &amp; bulk edit.</p>`;
    if (isAdmin) {
      if (!supportB2 && supportB2Error) {
        statusBadge = badge("Could not read", "warn");
        body = `<div class="note warn">${icon("alert")} Could not read the B2 backup status. ${esc(supportB2Error)} Press Refresh to try again.</div>`;
      } else if (!supportB2) {
        statusBadge = badge("Reading", "muted");
        body = `<p class="small muted">Reading the B2 backup status from the office…</p>`;
      } else if (!supportB2.configured) {
        statusBadge = badge("Not connected", "muted");
        const missing = (supportB2.missing || []).length ? supportB2.missing.map((key) => `<b>${esc(key)}</b>`).join(", ") : "OFFSITE_BACKUP_ENDPOINT, OFFSITE_BACKUP_BUCKET, OFFSITE_BACKUP_KEY_ID, OFFSITE_BACKUP_APP_KEY, OFFSITE_BACKUP_PASSPHRASE";
        body = `<p class="small muted">Backblaze B2 off-site copies are not connected yet. No encrypted copy leaves this host for a second place.</p>
          <div class="note warn mt10">${icon("shield")} Add these server settings on the host to turn it on: ${missing}. The settings and passphrase stay on the server and are never shown on this screen. Steps are in OFFSITE-BACKUP.md and the owner reminder.</div>`;
      } else {
        const store = esc(supportB2.store || "the second store");
        const bucket = esc(supportB2.bucket || "bucket");
        if (supportB2.last && supportB2.last.ok) {
          statusBadge = badge("On", "ok");
          body = `<p class="small muted">Connected to ${store} (${bucket}). Last off-site copy: ${esc(fmtDateTime(supportB2.last.lastAt))} · ${Math.max(1, Math.round((Number(supportB2.last.bytes) || 0) / 1024))} KB · read back and unlocked · ${Number(supportB2.last.kept) || 1} of 30 kept.</p>`;
        } else if (supportB2.last) {
          statusBadge = badge("Needs a look", "warn");
          body = `<p class="small muted">Connected to ${store} (${bucket}). Last try failed: ${esc(fmtDateTime(supportB2.last.tryAt))} · ${esc(supportB2.last.error || "Try again.")}${supportB2.last.lastAt ? ` Last good copy: ${esc(fmtDateTime(supportB2.last.lastAt))}.` : ""}</p>`;
        } else {
          statusBadge = badge("Connected", "ok");
          body = `<p class="small muted">Connected to ${store} (${bucket}). No copy has been sent yet.</p>`;
        }
        body += `<div class="btn-row mt10"><a class="btn ghost sm" href="#/data-tools">${icon("archive")}Open backups</a></div>`;
      }
      body += `<div class="tiny dim mt10">${supportB2 && supportB2Error ? `${esc(supportB2Error)} ` : ""}Rule: one encrypted copy each day, last 30 daily copies kept. Keys and passphrase stay on the server, never on this screen.</div>`;
    }
    return `<div class="card mt18" id="support-b2" data-support-b2>
      <div class="card-head"><h3>${icon("cloud")}Backblaze B2 off-site backup</h3><div class="right">${statusBadge}${isAdmin ? `<button class="btn xs ghost" type="button" data-action="support-b2-refresh">${icon("settings")}Refresh</button>` : ""}</div></div>
      ${body}
    </div>`;
  }
  function index2() {
    const s2 = get();
    /* A partner session can arrive without the assistant's history or the
       accessibility settings. The page still has to open. */
    const chats = Array.isArray(s2.supportChat) ? s2.supportChat : [];
    const tiers = supportTiersOf(s2);
    const isAdmin = s2.role === "admin";
    if (isAdmin) askSupportB2();
    const canSeeAllRequests = isAdmin || s2.role === "sales";
    const requests = (Array.isArray(s2.supportRequests) ? s2.supportRequests : []).slice(0, 12);
    s2.preferences = s2.preferences || {};
    const suggestions = suggestionsFor(s2.role);
    const ranked = rankedShingles();
    const openAuctions = s2.roofing.workOrders.filter((w) => auctionOpen(w.auction)).length;
    const running = s2.roofing.workOrders.filter((w) => ["awarded", "progress", "in progress"].includes(String(w.status || "").toLowerCase())).length;
    const faqs = [
      ["bidfee", "How does the bid fee work?", `Bids cost ${money(withGst(s2.roofing.bidFee).total)} (${money(s2.roofing.bidFee)} + GST), paid from your partner funds balance. Watching and passing cost nothing, and fees are not refunded if you are outbid.`],
      ["bundle", "How are bundle counts tracked?", "The bundle count is attached to every job address. Contractors log installed bundles from the job page, and the totals roll up to daily, weekly, monthly and yearly progress reports on Current jobs."],
      ["quality", "Which shingle line should I spec?", `${ranked[0].label} ranks first in the quality library: Class ${ranked[0].cls}, ${ranked[0].weightLbsPerSquare} lb/sq, ${ranked[0].windMph} mph, score ${ranked[0].score}/100. Ask the assistant "rank the shingles best to worst" for the full order, or name a brand for the deep dive.`],
      ["safety", "What does the safety sign-off block?", "Nothing starts on a roof without today's safety sign-off. The fall protection plan and site safety plan travel with the address, and Current jobs shows whether the crew is cleared for the day."],
      ["admin", "Who can see subscription revenue?", "Only administrators. The portal is hidden from other roles and the route is gated, so it cannot be opened by typing the address."]
    ];
    return {
      title: "Support",
      eyebrow: "Help & controls",
      html: `
      <div class="page-head">
        <div><h1>Support</h1><div class="lede">Ask the assistant about auctions, materials, product quality, safety and pay. Accessibility settings and a real person are on this page too.</div></div>
        <div class="actions">
          <a class="btn ghost" href="#/help">${icon("file")}Help &amp; training</a>
          ${s2.role === "customer" ? `<a class="btn primary" href="#/customer-auctions">${icon("gavel")}My auction board</a><a class="btn ghost" href="#/customer">${icon("home")}My portal</a>` : `<a class="btn ghost" href="#/jobs-in-progress">${icon("check")}Current jobs</a><a class="btn primary" href="#/auctions">${icon("gavel")}Auction feed</a>`}
        </div>
      </div>

      <div class="grid g4 mb18">
        ${stat({ k: "Open auctions", v: String(openAuctions), s: "Accepting contractor bids", tone: "accent" })}
        ${stat({ k: "Jobs running", v: String(running), s: "Awarded or in progress" })}
        ${stat({ k: "AI conversations", v: String(chats.filter((m) => m.from === "me").length), s: "Assistant" })}
        ${stat({ k: "Accessibility", v: s2.preferences.largeText || s2.preferences.highContrast ? "On" : "Standard", s: "Applies everywhere" })}
      </div>

      <div class="grid g-2-1">
        <div class="card">
          <div class="card-head">
            <div class="flex gap8"><span class="avatar viking">${icon("bolt")}</span><div><h3>Reno \xB7 AI assistant</h3><div class="tiny dim">Auctions \xB7 jobs \xB7 materials \xB7 sixteen trades \xB7 craft</div></div></div>
            <div class="right">${badge("Assistant", "viking")}</div>
          </div>
          <div class="chat" id="ai-chat">
            ${chats.map((m) => `<div class="msg ${m.from === "me" ? "me" : ""}">
              <div class="avatar ${m.from === "me" ? "tiger" : "viking"}" style="width:28px;height:28px;border-radius:9px;font-size:13.5px">${m.from === "me" ? "You" : "R"}</div>
              <div><div class="who">${m.from === "me" ? "You" : "Reno"} \xB7 ${timeAgo(m.at)}</div><div class="bubble">${esc(String(m.body).replace("I'm the Tiger Striped assistant", "I'm Reno, the Tiger Striped assistant").replace("I am the Tiger Striped assistant", "I am Reno, the Tiger Striped assistant"))}</div></div>
            </div>`).join("")}
          </div>
          <div class="flex wrap gap6 mt14 support-ask">
            ${suggestions.map((q) => `<button class="btn xs ghost" data-action="ai-suggest" data-id="${esc(q)}">${esc(q)}</button>`).join("")}
          </div>
          <form class="chat-input" data-action="ai-send">
            <input id="ai-input" placeholder="Ask about a bid, a bundle count, a shingle or a detail\u2026" aria-label="Message the assistant">
            <button class="btn primary" type="submit">${icon("send")}Send</button>
          </form>
          <div class="tiny dim mt6">This Support chat uses the built-in answer rules on this device. The separate Ask Reno assistant can send your question, screen text and needed company or customer records to a third-party AI provider outside Tiger Striped. With no company AI key, free public providers answer by default. With a company AI key, no free public AI provider is used. Reno cannot move money; check important answers with the office.</div>
        </div>

        <div class="col gap16">
          <div class="card">
            <div class="card-head"><h3>Talk to a person</h3></div>
            <figure class="support-art">
              <img src="./photos/support-tiger-help.jpg" alt="A white-grey ghost tiger reaching a paw down to a young mother carrying her small boy, on a rooftop at dusk" loading="lazy" decoding="async">
              <figcaption>Somebody answers. If the day has gone sideways, start with a call \u2014 a real person picks up.</figcaption>
            </figure>
            <div class="list support-contact">
              <div class="list-item"><div class="ico">${icon("user")}</div><div class="main"><div class="t">Office line \u2014 <a href="tel:+15879146423">1-587-914-6423</a></div><div class="s">Mon\u2013Fri 7am\u20137pm MT \xB7 Sat 8am\u20134pm</div></div></div>
              <div class="list-item"><div class="ico">${icon("chat")}</div><div class="main"><div class="t"><a href="mailto:office@tigerstriped.ca">office@tigerstriped.ca</a></div><div class="s">Replies within one business day</div></div></div>
              <div class="list-item"><div class="ico">${icon("alert")}</div><div class="main"><div class="t">Site emergency</div><div class="s">Call 911 first, then the office line</div></div></div>
            </div>
            <div class="note mt14">Office staff answer auction and job questions. Partners with a bid or payout issue get a named contact in the award email.</div>
          </div>

          <div class="card">
            <div class="card-head"><h3>Accessibility</h3><div class="right">${badge("Applies app-wide", "muted")}</div></div>
            ${[["largeText", "Larger text", "Increase body and table text"], ["highContrast", "High contrast", "Stronger borders and brighter text"], ["reduceMotion", "Reduce motion", "Turn off animations and transitions"], ["copperShine", "Copper shine", "Moving copper light on buttons, cards and sign-in"]].map(([key, label, desc]) => {
              const on = key === "copperShine" ? s2.preferences[key] !== false : Boolean(s2.preferences[key]);
              return `<div class="switch"><div class="txt"><b>${label}</b><span>${desc}</span></div><div class="toggle ${on ? "on" : ""}" data-action="a11y-toggle" data-id="${key}" role="switch" aria-checked="${on ? "true" : "false"}" aria-label="${label}" tabindex="0"></div></div>`;
            }).join("")}
          </div>
          <div class="btn-row mt10"><a class="btn xs ghost" href="#/accessibility" id="support-accessibility-link">${icon("access")}Accessibility statement</a></div>
        </div>
      </div>

      <div class="card mt18" id="support-tiers">
        <div class="card-head"><h3>Support tiers and response times</h3><div class="right">${badge("Owner editable", "tiger")}${isAdmin ? `<button class="btn xs ghost" type="button" data-action="support-tier-new">${icon("plus")}Add tier</button>` : ""}${isAdmin && Array.isArray(s2.supportTiers) && s2.supportTiers.length ? `<button class="btn xs ghost" type="button" data-action="support-tier-reset-open">Reset</button>` : ""}</div></div>
        <p class="small muted">Support runs from the office in Mountain Time. Every tier includes the Support screen, the Reno assistant and the short Help &amp; training guides. Response times are targets during office hours, Mon–Fri 7am–7pm MT and Sat 8am–4pm MT, and are not a signed service level agreement. No tier includes a 24-hour telephone line.</p>
        <div class="grid g3 mt14" data-support-tiers>
          ${tiers.map((tier) => `<div class="card" data-support-tier="${esc(tier.id)}">
            <div class="card-head"><h3>${esc(tier.name)}</h3><div class="right">${badge(tier.id === "standard" ? "Included" : "Add-on", tier.id === "standard" ? "ok" : "tiger")}${isAdmin ? `<button class="btn xs ghost" type="button" data-action="support-tier-edit" data-id="${esc(tier.id)}" aria-label="Edit ${esc(tier.name)} tier">Edit</button>` : ""}${isAdmin && tiers.length > 1 ? `<button class="btn xs ghost" type="button" data-action="support-tier-delete-open" data-id="${esc(tier.id)}" aria-label="Delete ${esc(tier.name)} tier">Delete</button>` : ""}</div></div>
            <div class="small" style="font-weight:700;color:var(--tiger)">${esc(tier.price)}</div>
            <div class="small mt6"><b>${esc(tier.response)}</b></div>
            <ul class="small muted mt10" style="padding-left:18px;display:grid;gap:5px;line-height:1.5">${tier.points.map((point) => `<li>${esc(point)}</li>`).join("")}</ul>
          </div>`).join("")}
        </div>
        <div class="note mt14">${icon("shield")} Prices are CAD before tax. ${isAdmin ? "Edit a tier to change its name, price, response time or what is included. Delete removes a tier, as long as at least one tier stays. Changes show to every role on this screen." : "An administrator can edit tiers. Ask the office at office@tigerstriped.ca to add or change a tier."} This build does not charge support tiers in the app. A signed SLA or 24/7 phone line is only by separate written agreement.</div>
      </div>

      ${supportB2CardHtml(isAdmin)}

      <div class="card mt18" id="support-request">
        <div class="card-head"><h3>Request support</h3><div class="right">${badge(canSeeAllRequests ? "Office inbox" : "Your requests", "muted")}</div></div>
        <p class="small muted">Send a written request to the office. It is saved with a reference and appears below. For a site emergency call 911 first, then the office line.</p>
        <form class="grid g2 mt12" data-action="support-request-submit">
          <div class="col gap12">
            ${field({ label: "Topic", id: "sr-topic", type: "select", value: supportReqDraft.topic, options: ["Account or sign-in", "Billing or subscription", "Auction or bid", "Work order or job", "Payroll or payout", "Technical problem", "Accessibility request", "Other"] })}
            ${field({ label: "Priority", id: "sr-priority", type: "select", value: supportReqDraft.priority, options: ["Normal", "High \u2014 a job or payment is at risk"] })}
          </div>
          <div class="col gap12">
            ${field({ label: "What do you need help with?", id: "sr-details", type: "textarea", rows: 4, value: supportReqDraft.details, placeholder: "Tell us what happened, the job or invoice number if any, and what you would like us to do", attrs: 'maxlength="2000"' })}
            <div class="btn-row"><button class="btn primary" type="submit">${icon("send")}Send request</button></div>
          </div>
        </form>
        <div class="mb10 mt16"><b class="small">${canSeeAllRequests ? "Recent support requests" : "Your support requests"}</b></div>
        ${requests.length ? `<div class="list" data-support-requests>${requests.map((r) => `<div class="list-item" data-support-request="${esc(r.id)}">
          <div class="ico">${icon("chat")}</div>
          <div class="main"><div class="t">${esc(r.id)} \xB7 ${esc(r.topic)} ${badge(String(r.priority || "Normal"), r.priority === "High" ? "warn" : "muted")} ${badge(String(r.status || "Open"), r.status === "Resolved" ? "ok" : "tiger")}</div>
          <div class="s">${esc(r.details)}</div>
          <div class="tiny dim">${esc(r.byName || r.byEmail || "Account")} \xB7 ${timeAgo(r.at)}${r.resolvedAt ? ` \xB7 Resolved ${timeAgo(r.resolvedAt)}${r.resolvedBy ? ` by ${esc(r.resolvedBy)}` : ""}` : ""}</div></div>
          ${canSeeAllRequests ? `<div class="right"><button class="btn xs ${r.status === "Resolved" ? "ghost" : "primary"}" type="button" data-action="support-request-resolve" data-id="${esc(r.id)}" aria-label="${r.status === "Resolved" ? "Reopen" : "Resolve"} support request ${esc(r.id)}">${icon(r.status === "Resolved" ? "arrow-left" : "check")}${r.status === "Resolved" ? "Reopen" : "Resolve"}</button></div>` : ""}
        </div>`).join("")}</div>` : `<div class="tiny dim" data-support-requests-empty>No support requests yet.</div>`}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Product quality library</h3><div class="right">${badge("Ranked by the assistant", "tiger")}${s2.role === "customer" ? "" : `<a class="btn xs ghost" href="#/work-orders">Work orders</a>`}</div></div>
        <div class="tiny dim mb10">Every approved line, best to worst, scored on hail class, asphalt chemistry, weight, wind rating, warranty, algae resistance and local supply.</div>
        <div class="tbl-wrap">
          <table class="tbl compact">
            <thead><tr><th>#</th><th>Line</th><th>Hail</th><th class="r">lb / sq</th><th class="r">Wind</th><th class="r">Score</th></tr></thead>
            <tbody>
              ${ranked.map((r, i) => `<tr>
                <td class="dim">${i + 1}</td>
                <td><div style="font-weight:600">${esc(r.brand)} \xB7 ${esc(r.line)}</div><div class="tiny dim">${esc(r.bestFor)}</div></td>
                <td>${badge(`Class ${r.cls}`, r.cls === 4 ? "ok" : "muted")}</td>
                <td class="r num">${numFmt(r.weightLbsPerSquare)}</td>
                <td class="r num">${r.windMph} mph</td>
                <td class="r num">${r.score}/100</td>
              </tr>`).join("")}
            </tbody>
          </table>
        </div>
        <div class="note mt14">Scores are the assistant's judgement built from published specifications, not a manufacturer claim. Ask it "GAF vs Owens Corning" or "best underlayment" for the detail behind any row.</div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Frequently asked questions</h3><div class="right">${badge("Auctions & jobs", "muted")}<a class="btn xs ghost" href="#/help">${icon("file")}Help &amp; training</a></div></div>
        ${faqs.map(([id, q, a]) => `<div class="accordion">
          <button class="acc-btn ${openFaq === id ? "open" : ""}" data-action="faq-toggle" data-id="${id}"><span>${esc(q)}</span><span class="chev">${icon("plus")}</span></button>
          <div class="acc-body ${openFaq === id ? "open" : ""}">${esc(a)}</div>
        </div>`).join("")}
      </div>
    `
    };
  }
  var auditShown = 120;
  var wheelShownAll = false;
  /* The seal that freezes the trail: who froze it, when, and how many lines it
     held. It is read when the trail screen opens, never at boot. */
  var auditSeal = null;
  var auditSealBadge = null;
  var auditSealAskedAt = 0;
  var auditSealKick = false;
  var auditSealCount = 0;
  /* How many lines the office holds from today. Null until the office answers,
     so the page can fall back to the lines it has read. */
  var auditSealToday = null;
  /* The newest line the office holds, not the newest this phone has read. */
  var auditSealLast = null;
  /* E10: the office clock, the read log and the written retention rule. */
  var auditClock = null;
  var auditClockAt = 0;
  var auditClockAskedAt = 0;
  var auditReads = null;
  var auditReadsLoaded = false;
  var auditOpenedAt = 0;
  var auditRetention = null;
  var auditRetentionAsked = false;
  var auditRetentionFailed = false;
  function loadAuditRetention() {
    if (auditRetention || auditRetentionAsked) return;
    auditRetentionAsked = true;
    fetch("/api/audit/retention", { credentials: "same-origin", cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((out) => {
        if (out && out.ok) auditRetention = out;
        else auditRetentionFailed = true;
      })
      .catch(() => { auditRetentionFailed = true; })
      .finally(() => render());
  }
  function openAuditReads() {
    if (get().role !== "admin") return;
    if (Date.now() - auditClockAskedAt < 1e4) return;
    auditClockAskedAt = Date.now();
    fetch("/api/audit/clock", { credentials: "same-origin", cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((out) => {
        if (out && out.ok && out.at) {
          auditClock = out;
          auditClockAt = Date.now();
        }
      })
      .catch(() => null)
      .finally(() => render());
    fetch("/api/audit/reads", { credentials: "same-origin", cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((out) => {
        if (out && out.ok) {
          auditReads = Array.isArray(out.reads) ? out.reads : [];
          auditReadsLoaded = true;
        }
      })
      .catch(() => null)
      .finally(() => render());
    /* Opening the screen is written into the read log once. Two opens inside two
       minutes are one read; the office applies the same rule. */
    if (Date.now() - auditOpenedAt > 120000) {
      auditOpenedAt = Date.now();
      fetch("/api/audit/opened", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: "{}" })
        .then((res) => (res.ok ? res.json() : null))
        .then((out) => {
          if (out && out.ok) {
            auditReads = Array.isArray(out.reads) ? out.reads : auditReads;
            auditReadsLoaded = true;
            render();
          }
        })
        .catch(() => null);
    }
  }
  function openAuditSeal() {
    if (get().role !== "admin") return;
    if (Date.now() - auditSealAskedAt < 1e4) return;
    auditSealAskedAt = Date.now();
    openAuditReads();
    fetch("/api/audit/freeze", { credentials: "same-origin", cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((out) => {
        if (!out) return;
        auditSeal = out.frozen || null;
        auditSealCount = Number(out.count) || 0;
        auditSealToday = Number.isFinite(Number(out.today)) ? Number(out.today) : null;
        auditSealLast = out.lastRef ? { ref: String(out.lastRef), at: String(out.lastAt || "") } : null;
        auditSealBadge = out.frozen && out.frozen.at ? "Frozen" : "Open";
        render();
      })
      .catch(() => null);
  }
  var localDay = (iso) => {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-CA", { timeZone: "America/Edmonton" });
  };
  function audit() {
    const sealHeld = auditSeal && auditSeal.at ? auditSeal : null;
    const s2 = get();
    loadAuditRetention();
    /* Every time the screen opens, ask the office again, so the figures are the
       office's and not a copy read when the trail first opened. The ask itself
       waits ten seconds, so opening and closing the screen cannot flood it. */
    if (s2.role === "admin" && !auditSealKick) {
      auditSealKick = true;
      setTimeout(() => {
        auditSealKick = false;
        openAuditSeal();
      }, 0);
    }
    /* The wheel records: every spin checked against its prize, XP rows, Super XP
       wallet and audit line. */
    const wheelAudit = typeof xpwAudit === "function" ? xpwAudit() : null;
    const wheelSpins = typeof xpwSpins === "function" ? xpwSpins() : [];
    const wheelNewest = wheelShownAll ? wheelSpins : wheelSpins.slice(0, 12);
    const nowMs = Date.now();
    /* A state that has never recorded an action carries no audit array at all:
       the page used to throw on it and fall through to the error screen. */
    const records = (Array.isArray(s2.audit) ? s2.audit : []).map((a) => {
      const t = new Date(a.at).getTime();
      const safe2 = Number.isFinite(t) ? Math.min(t, nowMs) : nowMs;
      return { ...a, at: new Date(safe2).toISOString() };
    }).filter((a) => s2.role !== "sales" || !/contractor paid|contractor payment|holdback|payout|partner subcontractor agreement|payment receipt|job profit recorded|auction awarded/i.test(`${a.action || ""} ${a.outcome || ""}`)).sort((a, b) => new Date(b.at) - new Date(a.at));
    const today2 = records.filter((a) => localDay(a.at) === localDay((/* @__PURE__ */ new Date()).toISOString()));
    /* The office knows how many lines it holds. The phone may hold fewer, so the
       count on the screen is the office's, not the page's. */
    const heldLines = Math.max(Number(auditSealCount) || 0, records.length);
    /* Same rule for today: the office's number, never the phone's page. */
    const heldToday = auditSealToday == null ? today2.length : Math.max(auditSealToday, today2.length);
    /* The last reference is the office's newest line. The phone's newest line is
       only a fallback for an office that has not answered yet. */
    const lastLine = auditSealLast || (records[0] ? { ref: records[0].ref, at: records[0].at } : null);
    const visible = records.slice(0, auditShown);
    const actorCounts = /* @__PURE__ */ new Map();
    const actionCounts = /* @__PURE__ */ new Map();
    records.forEach((a) => {
      const actor = String(a.actor || "Unknown").trim() || "Unknown";
      const action = String(a.action || "Untitled action").trim() || "Untitled action";
      actorCounts.set(actor, (actorCounts.get(actor) || 0) + 1);
      actionCounts.set(action, (actionCounts.get(action) || 0) + 1);
    });
    const topCount = (map) => [...map.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])))[0] || null;
    const topActor = topCount(actorCounts);
    const topAction = topCount(actionCounts);
    const weekAgo = nowMs - 7 * 24 * 60 * 60 * 1e3;
    const weekCount = records.filter((a) => new Date(a.at).getTime() >= weekAgo).length;
    /* Office clock against this device clock: the office time at the moment the
       office answered, carried forward by the time since it answered. */
    const clock = auditClock && auditClock.at ? auditClock : null;
    const clockNowMs = clock ? Date.parse(clock.at) + Math.max(0, Date.now() - auditClockAt) : 0;
    const skewMs = clock ? Date.now() - clockNowMs : 0;
    const skewMin = Math.round(Math.abs(skewMs) / 60000);
    const skewWarn = Boolean(clock && Math.abs(skewMs) > 120000);
    const officeTimeText = clock ? new Date(clockNowMs).toLocaleString("en-CA", { timeZone: "America/Edmonton" }) : "";
    const deviceTimeText = new Date().toLocaleString("en-CA");
    const reads = Array.isArray(auditReads) ? auditReads : [];
    return {
      title: "Audit trail",
      eyebrow: "Controls",
      html: `
      <div class="page-head">
        <div><h1>Audit trail</h1><div class="lede">Every important action in this app is traceable and recorded \u2014 who did what, to which job or subscription, and the outcome.</div></div>
        <div class="actions">${rowsMore("audit") ? `<button class="btn subtle" data-action="rows-more" data-id="audit">${icon("plus")}${esc(rowsLabel("audit"))}</button>` : ""}<button class="btn ghost" data-action="check-audit">${icon("shield")}Check the trail</button><button class="btn ghost" data-action="download-audit">${icon("file")}Export audit log</button><a class="btn subtle" href="#/jobs-in-progress">${icon("check")}Current jobs</a></div>
      </div>

      <div class="card mt18" id="audit-seal">
        <div class="card-head"><h3>${icon("lock")}${sealHeld ? (sealHeld.auto === false ? "The trail is frozen" : "The trail seals itself") : "The trail can be frozen"}</h3>${badge(sealHeld ? (sealHeld.auto === false ? "Frozen" : "Sealed") : auditSealBadge ? "Open" : "Reading", sealHeld ? "ok" : "muted")}</div>
        <p class="small muted">${sealHeld
          ? (sealHeld.auto === false
            ? `Sealed ${esc(new Date(sealHeld.at).toLocaleString())} by ${esc(sealHeld.by || "an administrator")}, and the seal no longer moves. The ${esc(String(sealHeld.lines))} ${Number(sealHeld.lines) === 1 ? "line" : "lines"} it holds cannot be changed or removed by a save.`
            : `Sealed automatically after every save. The last seal was ${esc(new Date(sealHeld.at).toLocaleString())}, and that is seal ${esc(String(sealHeld.times || 1))} since ${esc(new Date(sealHeld.since || sealHeld.at).toLocaleString())}. The ${esc(String(sealHeld.lines))} ${Number(sealHeld.lines) === 1 ? "line" : "lines"} it holds cannot be changed or removed by a save.`)
          : "The office seals the trail after every save, so the newest lines are watched too. Pressing Freeze puts a seal on the trail that no save can get past, and the seal then stops moving."}</p>
        ${sealHeld && sealHeld.auto === false
          ? `<div class="btn-row mt12"><a class="btn subtle" href="#/monitor">${icon("activity")}Monitor</a></div>`
          : `<div class="btn-row mt12"><button class="btn ghost" data-action="freeze-audit">${icon("lock")}${sealHeld ? "Freeze it now" : "Freeze the trail"}</button><a class="btn subtle" href="#/monitor">${icon("activity")}Monitor</a></div>
        <div class="tiny dim mt10">Only an administrator can freeze it. A frozen trail can be read but not unfrozen: a freeze that could be undone would not be worth much.</div>`}
      </div>

      <div class="grid g2 mt18">
        ${s2.role === "admin" ? `<div class="card" id="audit-clock">
          <div class="card-head"><h3>${icon("clock")}Office clock</h3>${badge(clock ? (skewWarn ? "Device clock off" : "Matched") : "Reading", clock ? (skewWarn ? "warn" : "ok") : "muted")}</div>
          <p class="small muted">The office stamps every new line with the office time it received it, beside the event time on the line. This card compares the office clock with this device.</p>
          <div class="grid g2 mt10">
            ${stat({ k: "Office time", v: clock ? esc(officeTimeText) : "\u2014", s: "America/Edmonton" })}
            ${stat({ k: "This device", v: clock ? esc(deviceTimeText) : "\u2014", s: clock ? (skewWarn ? `Off by about ${skewMin} min` : "Within two minutes of the office") : "", tone: skewWarn ? "warn" : "" })}
          </div>
        </div>` : ""}
        <div class="card" id="audit-retention">
          <div class="card-head"><h3>${icon("file")}Written retention rule</h3>${badge(auditRetention ? `Version ${esc(String(auditRetention.version || "1"))}` : auditRetentionFailed ? "Not read" : "Reading", auditRetention ? "ok" : "muted")}</div>
          ${auditRetention ? `<div class="tiny dim">Updated ${esc(String(auditRetention.updated || ""))} \xB7 keeps ${esc(String(auditRetention.keepMonths || 24))} months \xB7 last ${esc(String(auditRetention.readLogKeep || 200))} reads kept</div>
          <div class="setup-list mt10">${(Array.isArray(auditRetention.facts) ? auditRetention.facts : []).map((f) => `<div class="setup-row" data-policy-fact="${esc(String(f.id || ""))}"><div><b>${esc(f.label || "")}</b><div class="small muted mt6">${esc(f.text || "")}</div></div></div>`).join("")}</div>
          <div class="btn-row mt12"><a class="btn ghost sm" id="audit-retention-download" href="/api/audit/retention.txt" download>${icon("file")}Download the rule</a><a class="btn subtle sm" href="#/security">${icon("shield")}Security page</a></div>`
          : auditRetentionFailed ? `<div class="note warn">${icon("alert")}The written rule could not be read from the office. <a href="/api/audit/retention.txt" download>Download the rule</a></div>`
          : `<div class="small muted">Reading the written retention rule from the office\u2026</div>`}
        </div>
      </div>

      ${s2.role === "admin" ? `<div class="card mt18" id="audit-reads">
        <div class="card-head"><h3>${icon("eye")}Who read the trail</h3><div class="right">${badge(auditReads ? `${reads.length} read${reads.length === 1 ? "" : "s"} on file` : "Reading", "muted")}</div></div>
        <p class="small muted">The office records who opens this screen and who exports the trail, with office time. The last 200 reads are kept beside the office settings and cannot be changed or wiped by a device save.</p>
        ${reads.length ? `<div class="mt10">${reads.slice(0, 12).map((r) => `<div class="audit-read-row" data-audit-read="1"><b>${esc(r.action || "Trail read")}</b> \xB7 ${esc(r.by || r.byEmail || "Office")} <span class="tiny dim">\xB7 ${esc(fmtDateTime(r.at))}${r.detail ? ` \xB7 ${esc(r.detail)}` : ""}</span></div>`).join("")}</div>${reads.length > 12 ? `<div class="tiny dim mt8">Showing 12 of ${reads.length} reads.</div>` : ""}` : `<div class="tiny dim mt10">${auditReadsLoaded ? "No reads recorded yet." : "Reading the read log\u2026"}</div>`}
      </div>` : ""}

      ${wheelAudit ? `<div class="card mt18" id="audit-wheel">
        <div class="card-head"><h3>${icon("star")}XP Spin Wheel records</h3><div class="right">${badge(wheelAudit.total ? (wheelAudit.ok ? `All ${wheelAudit.total} spin${wheelAudit.total === 1 ? "" : "s"} match` : `${wheelAudit.problems.length} need${wheelAudit.problems.length === 1 ? "s" : ""} a look`) : "No spins yet", wheelAudit.total ? (wheelAudit.ok ? "ok" : "warn") : "muted")}</div></div>
        <p class="small muted">Each spin writes its prize, its XP rows, any Super XP wallet row and one audit trail line. This check reads them back and compares them.</p>
        <div class="grid g4 mt10">
          ${stat({ k: "Spins on record", v: String(wheelAudit.total), s: `${wheelAudit.free} free \xB7 ${wheelAudit.paid} paid with XP` })}
          ${stat({ k: "XP won", v: `${numFmt(wheelAudit.xp)} XP`, s: `${numFmt(wheelAudit.costXp)} XP paid in` })}
          ${stat({ k: "Super XP won", v: numFmt(wheelAudit.superXp), s: `${wheelAudit.tokens} super token${wheelAudit.tokens === 1 ? "" : "s"}` })}
          ${stat({ k: "Records match", v: wheelAudit.total ? (wheelAudit.ok ? "Yes" : "No") : "\u2014", s: wheelAudit.total ? (wheelAudit.ok ? "Every spin matches" : `${wheelAudit.problems.length} thing${wheelAudit.problems.length === 1 ? "" : "s"} need${wheelAudit.problems.length === 1 ? "s" : ""} a look`) : "No spins on record yet", tone: wheelAudit.total && !wheelAudit.ok ? "warn" : "" })}
        </div>
        ${wheelAudit.problems.length ? `<div class="note mt12 audit-wheel-problems" id="audit-wheel-problems"><b>${icon("alert")} Needs a look</b><ul>${wheelAudit.problems.slice(0, 12).map((one) => `<li>${esc(one)}</li>`).join("")}</ul>${wheelAudit.problems.length > 12 ? `<div class="tiny dim">Showing 12 of ${wheelAudit.problems.length}.</div>` : ""}</div>` : `<div class="note mt12">${icon("shield")} ${wheelAudit.total ? "Every spin on record matches its prize, XP rows, Super XP wallet and audit line." : "No wheel spins on record yet."}</div>`}
        ${wheelNewest.length ? `<div class="audit-wheel-list mt12${wheelSpins.length > 12 && !wheelShownAll ? " has-many" : ""}">
          ${wheelNewest.map((spin) => {
            const spinIssues = wheelAudit.issues[String(spin.id || "")] || [];
            return `<div class="audit-wheel-row" data-spin="${esc(String(spin.id || ""))}">
              <div><b>${esc(spin.name || spin.email || spin.role || "Account")}</b> <span class="tiny dim">${esc(spin.role || "")}</span></div>
              <div class="tiny">${esc(typeof xpwPrizeText === "function" ? xpwPrizeText(spin) : spin.label || "")} \xB7 ${spin.paid === "xp" ? `Extra \xB7 ${numFmt(Number(spin.costXp) || 0)} XP paid` : "Free spin"}</div>
              <div class="tiny dim">${esc(fmtDateTime(spin.at))} \xB7 <code>${esc(String(spin.id || ""))}</code></div>
              <div class="tiny ${spinIssues.length ? "audit-wheel-bad" : "dim"}">${spinIssues.length ? esc(spinIssues.join(" \xB7 ")) : "Records match"}</div>
            </div>`;
          }).join("")}
        </div>` : `<div class="tiny dim mt12">No wheel spins on record yet.</div>`}
        ${wheelSpins.length > 12 ? `<div class="flex between wrap mt10" style="gap:8px"><span class="tiny dim audit-wheel-count" id="audit-wheel-count">Showing ${wheelNewest.length} of ${wheelSpins.length} spins</span><button class="btn ghost sm" type="button" data-action="audit-wheel-more">${icon("plus")}${wheelShownAll ? "Show newest 12" : `Show all ${wheelSpins.length} spins`}</button></div>` : (wheelSpins.length ? `<div class="tiny dim mt10 audit-wheel-count" id="audit-wheel-count">Showing all ${wheelSpins.length} spin${wheelSpins.length === 1 ? "" : "s"} on record</div>` : "")}
      </div>` : ""}

      <div class="grid g4 mb18">
        ${stat({ k: "Audit records", v: String(heldLines), s: heldLines > records.length ? `${records.length} read on this phone` : "Append-only record", tone: "accent" })}
        ${stat({ k: "Today", v: String(heldToday), s: heldToday > today2.length ? `${today2.length} read on this phone` : "Since midnight, local time" })}
        ${stat({ k: "Last reference", v: lastLine ? esc(lastLine.ref) : "\u2014", s: lastLine && lastLine.at ? timeAgo(lastLine.at) : "" })}
        ${stat({ k: "Every job action logged", v: "Policy", s: "Awards, sign-offs, bundle counts" })}
      </div>

      <div class="card mt18 audit-summary" id="audit-summary">
        <div class="card-head"><h3>${icon("file")}Audit summary</h3><div class="right">${badge(`Newest ${records.length} on this device`, "muted")}</div></div>
        <div class="audit-summary-grid">
          <div class="audit-summary-item"><div class="tiny dim">Lines on file</div><b class="num">${heldLines}</b><div class="tiny dim">${heldToday} today \xB7 ${weekCount} in the last 7 days</div></div>
          <div class="audit-summary-item"><div class="tiny dim">People active</div><b class="num">${actorCounts.size}</b><div class="tiny dim">${topActor ? `Most active: ${esc(topActor[0])} (${topActor[1]})` : "No actions on this device yet"}</div></div>
          <div class="audit-summary-item"><div class="tiny dim">Top action</div><b class="audit-summary-action">${topAction ? esc(topAction[0]) : "\u2014"}</b><div class="tiny dim">${topAction ? `${topAction[1]} time${topAction[1] === 1 ? "" : "s"}` : "No actions yet"}</div></div>
          <div class="audit-summary-item"><div class="tiny dim">Newest line</div><b class="num">${lastLine ? esc(lastLine.ref) : "\u2014"}</b><div class="tiny dim">${lastLine && lastLine.at ? timeAgo(lastLine.at) : "No lines yet"}</div></div>
        </div>
        <div class="note mt14">${icon("shield")} ${records.length ? `Summary of the newest ${records.length} audit line${records.length === 1 ? "" : "s"} on this phone${heldLines > records.length ? ` (${heldLines} on file)` : ""}.` : "No audit lines on this phone yet. Saves, awards, sign-offs and access changes appear here."}</div>
      </div>

      <div class="card flush">
        <div class="card-head" style="padding:16px 18px 0;margin-bottom:8px"><h3>Records</h3><div class="right">${badge(`Showing ${visible.length} of ${heldLines}`, "muted")}</div></div>
        <div class="audit-list">
          ${visible.map((a) => `<div class="audit-row">
            <div class="audit-act">${esc(a.action)}</div>
            <div class="audit-when">${fmtDateTime(a.at)}<span class="dim"> \xB7 ${timeAgo(a.at)}</span></div>
            <div class="audit-meta"><code>${esc(a.ref)}</code> \xB7 ${esc(a.actor)} \xB7 <span class="mono">${esc(a.subject)}</span>${a.officeAt ? ` \xB7 <span class="audit-office">Office received ${esc(fmtDateTime(a.officeAt))}</span>` : ""}</div>
            <div class="audit-out">${esc(a.outcome)}</div>
          </div>`).join("")}
        </div>
        ${records.length > visible.length ? `<div class="flex between wrap" style="padding:12px 18px;gap:10px">
          <div class="tiny dim">Older records are kept and exported in full; the page shows the newest ${auditShown}.</div>
          <button class="btn ghost sm" data-action="audit-more">${icon("plus")}Show ${Math.min(120, records.length - visible.length)} more</button>
        </div>` : `<div class="tiny dim" style="padding:12px 18px">Every record is on this page.</div>`}
      </div>
      <div class="tiny dim mt10">The trail keeps two years. Lines older than that are written to an office file first and then removed, and the owner's export brings that file with the log. The newest ${records.length} lines are here on the device.</div>

      <div class="grid g2 mt18">
        <div class="card">
          <div class="card-head"><h3>Operating flow</h3></div>
          <div class="flow">
            <div class="flow-step"><b>1.</b> Work order priced</div>
            <div class="flow-step"><b>2.</b> Auction launched</div>
            <div class="flow-step"><b>3.</b> Partner bids</div>
            <div class="flow-step"><b>4.</b> Job awarded</div>
            <div class="flow-step"><b>5.</b> Safety sign-off</div>
            <div class="flow-step"><b>6.</b> Bundles logged</div>
            <div class="flow-step"><b>7.</b> Progress report</div>
            <div class="flow-step"><b>8.</b> Invoice &amp; receipt</div>
            <div class="flow-step"><b>9.</b> Audit record</div>
          </div>
          <div class="note mt14">Records are never edited. A correction is a new record that references the original \u2014 that is how a real audit trail behaves.</div>
        </div>
        <div class="card">
          <div class="card-head"><h3>Who can see what</h3></div>
          ${kv("Sales associate", "Work orders, auctions, invoices, receipts")}
          ${kv("Partner", "Auction feed, bids, crew logs, progress, pay")}
          ${kv("Administrator", "Everything, including subscription revenue")}
          <div class="note mt14">Permissions are enforced on every request, not by hiding buttons.</div>
        </div>
      </div>
    `
    };
  }
  var customerJobs = (s2, c) => {
    if (!c) return [];
    const trim = (a) => String(a || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const mail = String(c.email || "").toLowerCase();
    return (s2.roofing?.workOrders || []).filter((w) => {
      if (!w) return false;
      if (w.customerEmail) return Boolean(mail) && String(w.customerEmail).toLowerCase() === mail;
      return Boolean(w.customer && c.name && w.customer.toLowerCase() === String(c.name).toLowerCase() || c.address && trim(w.address) === trim(c.address));
    });
  };
  var customerQuotes2 = (s2, c) => {
    if (!c) return [];
    return (s2.roofing?.quoteRequests || []).filter((q) => q.customerId && q.customerId === c.id || String(q.email || "").toLowerCase() === String(c.email || "").toLowerCase());
  };
  var progressWords = (w) => {
    const pct3 = jobProgressPct(w);
    return pct3 > 0 ? `${pct3}% installed` : "not started yet \u2014 the crew date is confirmed by phone";
  };
  var jobProgressPct = (w) => {
    const done = Object.values(w.installed || {}).reduce((n4, v) => n4 + Number(v || 0), 0);
    return Math.max(0, Math.min(100, Math.round(done / Math.max(1, Number(w.bundles) || 1) * 100)));
  };
  var customerSuggestions = () => [
    "Where is my quote?",
    "How does the auction work?",
    "What happens on the day?",
    "What does the warranty cover?",
    "How long does a roof take?",
    "Will anyone see my price?"
  ];
  var customerAnswer = (question, s2, customer) => {
    const t = String(question || "").toLowerCase();
    const has2 = (...words) => words.some((w) => t.includes(w));
    const quotes2 = customerQuotes2(s2, customer);
    const jobs = customerJobs(s2, customer);
    const live2 = jobs.find((w) => auctionOpen(w.auction));
    const working = jobs.find((w) => w.status !== "open" && w.status !== "completed") || jobs[0];
    const newest = quotes2[0];
    if (has2("hello", "hi ", "hey", "good morning", "good afternoon")) {
      return { text: `Hello${customer ? ` ${String(customer.name).split(" ")[0]}` : ""}. Ask me about your quote, the auction, the crew, the warranty or what happens next \u2014 I answer from your own file, not a script.`, topic: "greeting" };
    }
    if (has2("thank")) {
      return { text: "Any time. Your job file and quote are always here in the portal, and the office line is 1-587-914-6423 if you would rather talk to a person.", topic: "thanks" };
    }
    if (has2("who are you", "are you real", "robot", "bot", "human")) {
      return { text: "I am Reno, the Tiger Striped assistant inside the customer portal. I read your own quote requests and your job with built-in rules on this device, and I never see other homeowners, partner rates or bid amounts. Nothing in this Ask Tiger chat is sent to an outside AI service.", topic: "identity" };
    }
    if (has2("quote", "quotes", "request", "estimate", "where is my")) {
      if (!quotes2.length) {
        return { text: "There is no quote request on your file yet. Open Request a quote, pick the trades you want (roofing, siding, stone and solar can all go on one visit), describe the work and send it. A sales associate reads it and calls you within one business day.", topic: "quote-none" };
      }
      const lines = quotes2.slice(0, 4).map((q) => `\u2022 ${q.id} \u2014 ${q.trade} \u2014 ${q.status || "New"}`).join("\n");
      const next = quotes2.some((q) => (q.status || "New") === "New") ? "A request marked New is on the sales desk waiting for the first call; Contacted means a sales associate has picked it up." : "The sales desk has your request and will confirm the measurement visit with you by phone.";
      return { text: `Here is what is on your file right now:

${lines}

${next}

Once the measurement is confirmed you get one written quote \u2014 materials, labour, disposal and tax bundled into a single all-in price. Nothing is charged until you approve it.`, topic: "quote" };
    }
    if (has2("price", "cost", "how much", "cheaper", "expensive", "dollar")) {
      return { text: "You get one all-in price from Tiger Striped: materials, labour, disposal and tax in a single number, written on your quote. The auction board you can watch only shows work \u2014 which crews are bidding and where the job stands \u2014 never a price, a bid or a partner rate. Other homeowners and partners never see your number either.", topic: "price" };
    }
    if (has2("auction", "bid", "bidding", "contractor") && !has2("warranty")) {
      return { text: `How the auction works, in plain terms:

1. We measure and price your job.
2. Approved Alberta crews bid for the work behind closed doors \u2014 up to five of them on a job.
3. The lowest responsible bid wins, and Tiger Striped awards it.
4. You watch the board: which crews are in, how far along the job is, and when the crew is on site. No dollar figures appear on it.

${live2 ? `Your ${live2.trade || "roofing"} job at ${live2.address} is on the board now.` : "When your job goes on the board it appears in your portal with its own progress."} The winning crew signs the safety plans before anyone goes on your roof.`, topic: "auction" };
    }
    if (has2("warranty", "guarantee", "covers", "leak")) {
      return { text: "The signed customer agreement provides a 30-year workmanship warranty from the date the work is substantially complete; manufacturer product warranties apply separately. The office explains what it covers and how to make a claim. Accepting finished work does not waive the warranty or any other right you have.", topic: "warranty" };
    }
    if (has2("how long", "timeline", "when will", "how many days", "schedule", "start")) {
      return { text: `Timing depends on the trade and the weather:

\u2022 Roof: usually one to two days on site for an average Alberta house, weather permitting.
\u2022 Siding: three to five days, more with soffit, fascia and trim.
\u2022 Stone: three to six days for an entry and foundation run.
\u2022 Solar: one to two days on the roof, then the utility meter swap.

Nobody starts without a dry forecast and today's safety sign-off, and you get the crew lead's name before the first morning.${working && working.status !== "completed" ? `

Your job at ${working.address} is ${progressWords(working)}.` : ""}`, topic: "timeline" };
    }
    if (has2("day of", "on the day", "what happens", "process", "how does it work", "steps", "next")) {
      return { text: "What actually happens:\n\n1. Visit \u2014 a sales associate measures the roof, wall or stone and records the materials.\n2. Quote \u2014 you get one all-in price to approve. Nothing happens without your yes.\n3. Work order and auction \u2014 the work order is opened and carefully selected Alberta partners bid; Tiger Striped awards the winning partner.\n4. Agreement and invoice \u2014 you sign the measured customer agreement, the invoice is issued, and the full price is paid into escrow.\n5. Partner and safety \u2014 the winning partner signs the subcontractor agreement, and the crew signs the daily safety plan before work starts.\n6. Build \u2014 only the exact paid material invoice releases during the work; the crew installs, files progress photos as it goes, and cleans the site daily.\n7. Finish \u2014 final walkthrough, cleanup and magnet sweep, both you and Tiger Striped accept the finished work, the completion money leaves escrow, and the 30-year workmanship warranty and receipts are in your portal.", topic: "process" };
    }
    if (has2("safe", "safety", "harness", "insur", "wcb", "bond", "licensed")) {
      return { text: "Every crew on your property is approved for the trade and must show current liability insurance and WCB-Alberta clearance (or a valid clearance letter) before work starts. Nobody goes on the roof without a fall-protection plan signed that morning and a daily safety sign-off filed against your address \u2014 you can see the sign-off on your job page. If the wind is over 40 km/h or the roof is wet or frosted, they stop and come back.", topic: "safety" };
    }
    if (has2("crew", "foreman", "who is coming", "team", "workers") && !has2("safe", "insur")) {
      return { text: `${working && working.crewSize ? `Your job runs with a crew of ${working.crewSize}` : "Your crew is named on your job page the day before the work starts"}, and every worker on it is listed on the job file with their tickets.${working ? `

Right now ${working.address} is ${working.status === "completed" ? "complete" : progressWords(working)}.` : ""}

The crew signs in each morning with a safety sign-off, photographs the work as it goes, and leaves the site swept and magnet-swept at the end of every day. You can see all of that on your job page.`, topic: "crew" };
    }
    if (has2("pay", "deposit", "invoice", "receipt", "bill", "financ")) {
      return { text: "The exact order is: quote accepted, work order opened, auction posted and winning partner awarded, your signed customer agreement, invoice issued, full price paid into escrow. Only the exact paid material invoice releases from escrow during the work, and only after Tiger Striped has paid the supplier in full. Then the partner signs the subcontractor agreement and the day's safety plans, the job runs with daily updates, the crew signs it complete, and the completion balance leaves escrow to Tiger Striped only when you and Tiger Striped both accept the finished work and the supplier invoice is paid. After that Tiger Striped pays the subcontractor and your receipts are filed. No separate deposit is collected, and no money paid before the work goes anywhere except into escrow. Every invoice and receipt is a real document you can open or save, with GST shown separately.", topic: "payment" };
    }
    if (has2("job", "project", "my roof", "progress", "status", "address")) {
      if (!jobs.length) {
        return { text: `There is no job on file for ${customer ? customer.address : "your property"} yet. A job appears the moment you approve a quote \u2014 with the crew, the progress bar and the daily notes.` };
      }
      const lines = jobs.slice(0, 3).map((w) => `\u2022 ${w.id} \u2014 ${w.address} \u2014 ${w.status === "completed" ? "Completed" : `${jobProgressPct(w)}% installed`}`).join("\n");
      return { text: `Here is your file:

${lines}

Your job page shows the crew lead, the safety sign-off, progress photos and the daily notes as they are filed. You only ever see your own property.`, topic: "job" };
    }
    if (has2("person", "call", "phone", "contact", "office", "email")) {
      return { text: "The office line is 1-587-914-6423, Monday to Friday 7am to 7pm and Saturday 8am to 4pm, or email office@tigerstriped.ca and you will hear back within one business day. For anything on site, the crew lead named on your job page is the right person.", topic: "person" };
    }
    return { text: `I can help with your quote, how the auction works, what happens on the day, timing, safety, the warranty, invoicing, or reaching a person. Try one of the buttons below \u2014 or ask in your own words.${quotes2.length ? `

For reference, your newest request is ${newest.id} (${newest.trade}, ${newest.status || "New"}).` : ""}`, topic: "capabilities" };
  };
  var handlers7 = {
    "support-tier-edit": (id) => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admins only", "Only an administrator can edit support tiers.", "warn");
      const tier = supportTiersOf(s2).find((t) => t.id === id);
      if (!tier) return;
      openModal({
        title: `Edit ${tier.name} tier`,
        subtitle: "Shown to every role on the Support screen.",
        submitLabel: "Save tier",
        action: "support-tier-save",
        body: `<input type="hidden" id="st-id" value="${esc(tier.id)}">${field({ label: "Tier name", id: "st-name", value: tier.name })}${field({ label: "Price line", id: "st-price", value: tier.price })}${field({ label: "Response time", id: "st-response", value: tier.response })}${field({ label: "What is included (one point per line)", id: "st-points", type: "textarea", rows: 6, value: tier.points.join("\n") })}`
      });
    },
    "support-tier-new": () => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admins only", "Only an administrator can add support tiers.", "warn");
      if (supportTiersOf(s2).length >= 8) return toast("Tier limit", "Support can show up to 8 tiers.", "warn");
      openModal({
        title: "Add support tier",
        subtitle: "Shown to every role on the Support screen.",
        submitLabel: "Add tier",
        action: "support-tier-save",
        body: `${field({ label: "Tier name", id: "st-name", placeholder: "Example: Same-day" })}${field({ label: "Price line", id: "st-price", placeholder: "Example: $249 CAD per company / month" })}${field({ label: "Response time", id: "st-response", placeholder: "Example: First reply within 2 hours" })}${field({ label: "What is included (one point per line)", id: "st-points", type: "textarea", rows: 6, required: false, placeholder: "One point per line" })}`
      });
    },
    "support-tier-save": () => {
      const s2 = get();
      if (s2.role !== "admin") { closeModal(); return toast("Admins only", "Only an administrator can edit support tiers.", "warn"); }
      const id = val("st-id");
      const clean = cleanSupportTier({ id: id || `tier-${Date.now().toString(36)}`, name: val("st-name"), price: val("st-price"), response: val("st-response"), points: val("st-points").split("\n") });
      if (!clean) return toast("Check the tier", "A tier needs a name, price line and response time.", "warn");
      const held = supportTiersOf(s2);
      const at = held.findIndex((t) => t.id === clean.id);
      const next = at >= 0 ? held.map((t) => t.id === clean.id ? clean : t) : [...held, clean];
      s2.supportTiers = next.slice(0, 8);
      addAudit({ action: id ? "Support tier updated" : "Support tier added", subject: clean.name, outcome: `${clean.price} \xB7 ${clean.response}` });
      save();
      closeModal();
      render();
      toast(id ? "Tier updated" : "Tier added", `${clean.name} shows to every role.`, "ok");
    },
    "support-tier-delete-open": (id) => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admins only", "Only an administrator can delete support tiers.", "warn");
      const tiers = supportTiersOf(s2);
      const tier = tiers.find((t) => t.id === id);
      if (!tier) return;
      if (tiers.length <= 1) return toast("Keep at least one tier", "Support needs one tier on the screen. Add another tier before deleting this one.", "warn");
      openModal({
        title: `Delete ${tier.name} tier?`,
        subtitle: "This removes the tier from the Support screen for every role.",
        submitLabel: "Delete tier",
        action: "support-tier-delete",
        danger: true,
        body: `<input type="hidden" id="st-del-id" value="${esc(tier.id)}"><p class="small muted">${esc(tier.name)} · ${esc(tier.price)} · ${esc(tier.response)} is removed from the Support screen for every role. Reset puts the three default tiers back if you change your mind.</p>`
      });
    },
    "support-tier-delete": () => {
      const s2 = get();
      if (s2.role !== "admin") { closeModal(); return toast("Admins only", "Only an administrator can delete support tiers.", "warn"); }
      const id = val("st-del-id");
      const held = supportTiersOf(s2);
      const tier = held.find((t) => t.id === id);
      if (!tier) { closeModal(); return; }
      if (held.length <= 1) { closeModal(); return toast("Keep at least one tier", "Support needs one tier on the screen. Add another tier before deleting this one.", "warn"); }
      const next = held.filter((t) => t.id !== id);
      s2.supportTiers = next;
      addAudit({ action: "Support tier deleted", subject: tier.name, outcome: `${tier.price} \xB7 ${tier.response}` });
      save();
      closeModal();
      render();
      toast("Tier deleted", `${tier.name} is off the Support screen. ${next.length} tier${next.length === 1 ? "" : "s"} remain.`, "ok");
    },
    "support-tier-reset-open": () => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admins only", "Only an administrator can reset support tiers.", "warn");
      openModal({
        title: "Reset support tiers?",
        subtitle: "This puts back the three default tiers.",
        submitLabel: "Reset tiers",
        action: "support-tier-reset",
        danger: true,
        body: `<p class="small muted">Every custom name, price, response time and point is replaced with the default Standard, Priority and Enterprise tiers.</p>`
      });
    },
    "support-tier-reset": () => {
      const s2 = get();
      if (s2.role !== "admin") { closeModal(); return toast("Admins only", "Only an administrator can reset support tiers.", "warn"); }
      delete s2.supportTiers;
      addAudit({ action: "Support tiers reset", subject: "Support tiers", outcome: "Default Standard, Priority and Enterprise restored" });
      save();
      closeModal();
      render();
      toast("Tiers reset", "The default tiers are back.", "ok");
    },
    "support-request-resolve": async (id) => {
      const s2 = get();
      if (!["admin", "sales"].includes(s2.role)) return toast("Office only", "Administrators and sales resolve support requests.", "warn");
      const req = (Array.isArray(s2.supportRequests) ? s2.supportRequests : []).find((r) => r.id === id);
      if (!req) return toast("Request not found", "That support request is no longer on file.", "warn");
      const status = req.status === "Resolved" ? "Open" : "Resolved";
      let out = null;
      try {
        const res = await fetch("/api/support/request/resolve", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, status }) });
        out = await res.json().catch(() => null);
        if (!res.ok || !out || !out.ok) return toast("Request not updated", out?.error || "The office could not be reached. Try again when you are online.", "warn");
      } catch (err) {
        return toast("Request not updated", "The office could not be reached. Try again when you are online.", "warn");
      }
      s2.supportRequests = (Array.isArray(s2.supportRequests) ? s2.supportRequests : []).map((r) => r && r.id === id ? out.request : r);
      if (typeof render === "function") render();
      toast(status === "Resolved" ? "Request resolved" : "Request reopened", `${req.id} \xB7 ${req.topic}`, status === "Resolved" ? "ok" : "info");
    },
    "support-b2-refresh": () => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admins only", "Only an administrator can check the B2 backup status.", "warn");
      supportB2AskedAt = 0;
      askSupportB2(true);
    },
    "support-request-submit": async () => {
      const s2 = get();
      const topic = val("sr-topic") || "Other";
      const priority = (val("sr-priority") || "Normal").startsWith("High") ? "High" : "Normal";
      const details = val("sr-details");
      if (details.length < 10) return toast("Add a few details", "Tell the office what you need help with (at least 10 characters).", "warn");
      let out = null;
      try {
        const res = await fetch("/api/support/request", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ topic, priority, details }) });
        out = await res.json().catch(() => null);
        if (!res.ok || !out || !out.ok) return toast("Request not sent", out?.error || "The office could not be reached. Try again when you are online.", "warn");
      } catch (err) {
        return toast("Request not sent", "The office could not be reached. Try again when you are online.", "warn");
      }
      s2.supportRequests = [out.request, ...(Array.isArray(s2.supportRequests) ? s2.supportRequests : []).filter((r) => r && r.id !== out.request.id)].slice(0, 50);
      supportReqDraft = { topic: "Account or sign-in", priority: "Normal", details: "" };
      const box = document.getElementById("sr-details");
      if (box) box.value = "";
      if (typeof render === "function") render();
      toast("Request sent", `${out.request.id} \xB7 the office has it`, "ok");
    },
    "ai-send": () => {
      const s2 = get();
      const q = (val("ai-input") || "").trim() || "Hello";
      const reply = answerFor(q, s2, s2.role);
      s2.supportChat.push({ from: "me", at: (/* @__PURE__ */ new Date()).toISOString(), body: q });
      if (s2.supportChat.length > 100) s2.supportChat = s2.supportChat.slice(-100);
      save();
      /* Reno takes a beat to think before the answer lands, and looks like it. */
      if (typeof renoThink === "function") renoThink("Give me a second to think about that");
      setTimeout(() => {
        const s3 = get();
        s3.supportChat.push({ from: "ai", at: (/* @__PURE__ */ new Date()).toISOString(), body: reply.text });
        s3.aiLastTopic = reply.topic;
        if (s3.supportChat.length > 100) s3.supportChat = s3.supportChat.slice(-100);
        addAudit({ action: "AI assistant question", subject: "Support chat", outcome: `${reply.topic} \xB7 ${q.slice(0, 60)}` });
        save();
        if (typeof render === "function") render();
        if (typeof renoThinkDone === "function") renoThinkDone();
      }, 1000);
    },
    "ai-suggest": (question) => {
      const s2 = get();
      const q = String(question || "Hello");
      const reply = answerFor(q, s2, s2.role);
      s2.supportChat.push({ from: "me", at: (/* @__PURE__ */ new Date()).toISOString(), body: q });
      if (s2.supportChat.length > 100) s2.supportChat = s2.supportChat.slice(-100);
      save();
      if (typeof renoThink === "function") renoThink("Give me a second to think about that");
      setTimeout(() => {
        const s3 = get();
        s3.supportChat.push({ from: "ai", at: (/* @__PURE__ */ new Date()).toISOString(), body: reply.text });
        s3.aiLastTopic = reply.topic;
        if (s3.supportChat.length > 100) s3.supportChat = s3.supportChat.slice(-100);
        save();
        if (typeof render === "function") render();
        if (typeof renoThinkDone === "function") renoThinkDone();
      }, 1000);
    },
    "faq-toggle": (id) => {
      openFaq = openFaq === id ? null : id;
    },
    "a11y-toggle": (key) => {
      const s2 = get();
      s2.preferences = s2.preferences || {};
      const current = key === "copperShine" ? s2.preferences[key] !== false : Boolean(s2.preferences[key]);
      s2.preferences[key] = !current;
      save();
      const labels = { largeText: "Larger text", highContrast: "High contrast", reduceMotion: "Reduced motion", copperShine: "Copper shine" };
      toast("Preference saved", `${labels[key] || key} ${s2.preferences[key] ? "on" : "off"}`, "info");
    },
    "case-select": (id) => {
      selectedCaseId = id;
    },
    "open-case": (id) => {
      selectedCaseId = id;
      location.hash = "#/support";
    },
    "new-case": () => {
      openModal({
        title: "Open a secure message case",
        subtitle: "You get a case number and an expected response time.",
        submitLabel: "Open case",
        action: "new-case-submit",
        body: `${field({ label: "Topic", id: "nc-topic", type: "select", options: ["Account question", "Card issue", "Transfer or payment", "Statement or document", "Roofing auction or bid", "Work order or bundle count", "Subscription and billing", "Accessibility request"] })}${field({ label: "Priority", id: "nc-priority", type: "select", options: ["Normal", "High \u2014 money is at risk"] })}${field({ label: "What do you need help with?", id: "nc-body", type: "textarea", placeholder: "Tell us what happened and what you would like us to do" })}<div class="note">Secure messages are recorded. You can add to the case at any time, and every reply has an owner.</div>`
      });
    },
    "new-case-submit": () => {
      const c = openCase({
        kind: "Support",
        topic: val("nc-topic"),
        priority: val("nc-priority").startsWith("High") ? "High" : "Normal",
        expectedInDays: val("nc-priority").startsWith("High") ? 1 : 2,
        owner: "Client Care",
        message: val("nc-body")
      });
      const ref = addAudit({ action: "Support case opened", subject: c.id, outcome: c.topic });
      selectedCaseId = c.id;
      toast("Case opened", `${c.id} \xB7 expected ${fmtDate(c.expected)} \xB7 ${ref}`, "ok");
    },
    "case-message": () => {
      const s2 = get();
      const c = s2.cases.find((x) => x.id === document.getElementById("cm-case")?.value);
      const body = val("cm-body");
      if (!c || !body) return toast("Write a message", "Your case message is empty.", "warn");
      c.messages.push({ from: "customer", at: (/* @__PURE__ */ new Date()).toISOString(), body });
      if (c.status === "Resolved") c.status = "Reopened";
      addAudit({ action: "Case message added", subject: c.id, outcome: body.slice(0, 80) });
      save();
      toast("Message sent", `${c.id} \xB7 the case owner will reply`);
    },
    "case-escalate": (id) => {
      const s2 = get();
      const c = s2.cases.find((x) => x.id === id);
      if (!c) return;
      c.status = "Escalated";
      c.priority = "High";
      c.expected = addDays(todayISO(), 2);
      c.owner = "Client Care \u2014 escalations";
      c.messages.push({ from: "agent", at: (/* @__PURE__ */ new Date()).toISOString(), body: "This case has been escalated to a senior specialist. You will receive an update within one business day, and the case record remains available to you." });
      c.records.push("Escalation record");
      const ref = addAudit({ action: "Case escalated", subject: c.id, outcome: "Senior specialist assigned" });
      addAlert({ tone: "warn", title: "Case escalated", body: `${c.id} is with a senior specialist. Expected response ${fmtDate(c.expected)}.`, icon: "alert", link: "#/support" });
      save();
      toast("Case escalated", `${c.id} \xB7 ${ref}`, "warn");
    },
    "case-close": (id) => {
      const s2 = get();
      const c = s2.cases.find((x) => x.id === id);
      if (!c) return;
      c.status = "Resolved";
      c.messages.push({ from: "agent", at: (/* @__PURE__ */ new Date()).toISOString(), body: "Marked resolved at your request. If anything is still wrong, reply here and the case will reopen." });
      const ref = addAudit({ action: "Case resolved", subject: c.id, outcome: "Closed at customer request" });
      save();
      toast("Case resolved", `${c.id} \xB7 ${ref}`, "ok");
    },
    "case-records": (id) => {
      const s2 = get();
      const c = s2.cases.find((x) => x.id === id);
      if (!c) return;
      const lines = [
        "TIGER STRIPED \u2014 CASE RECORD",
        "=====================================",
        `Case number:  ${c.id}`,
        `Kind:         ${c.kind}`,
        `Topic:        ${c.topic}`,
        `Status:       ${c.status}`,
        `Priority:     ${c.priority}`,
        `Owner:        ${c.owner}`,
        `Opened:       ${fmtDateTime(c.openedAt)}`,
        `Expected:     ${fmtDate(c.expected, true)} (${c.sla})`,
        "",
        "MESSAGES",
        ...c.messages.map((m) => `[${fmtDateTime(m.at)}] ${m.from === "customer" ? "Customer" : "Tiger Striped"}: ${m.body}`),
        "",
        "RECORDS ON FILE",
        ...c.records.map((r) => `- ${r}`),
        "",
        "Accessible record. Tiger Striped books \u2014 not a financial institution."
      ];
      download(`TSF-case-${c.id}.txt`, lines.join("\n"));
      addAudit({ action: "Case records downloaded", subject: c.id, outcome: "Accessible record export" });
      toast("Records downloaded", `${c.id} \xB7 case file`);
    },
    "report-fraud": (cardId) => {
      const s2 = get();
      const active = s2.cards.filter((c) => c.status !== "closed");
      openModal({
        title: "Report fraud",
        subtitle: "We will freeze the card and open a fraud case.",
        submitLabel: "Report and protect my card",
        action: "fraud-submit",
        danger: true,
        body: `${field({ label: "Card involved", id: "fr-card", type: "select", options: active.map((c) => ({ value: c.id, label: `${c.name} \u2022\u2022\u2022\u2022 ${c.last4}`, selected: c.id === cardId })) })}${field({ label: "What happened?", id: "fr-what", type: "select", options: ["I do not recognise a charge", "My card was lost", "My card was stolen", "Someone used my card online", "I was tricked into sending money", "Other"] })}${field({ label: "Details", id: "fr-details", type: "textarea", placeholder: "Merchant, amount, date and anything you noticed" })}<label class="checkline"><input type="checkbox" id="fr-freeze" checked> Freeze this card immediately</label><div class="note bad">A frozen card stops new purchases. Pending authorisations may still settle. No money moves on a blocked or declined attempt.</div>`
      });
    },
    "fraud-submit": () => {
      const s2 = get();
      const card = cardById(val("fr-card"));
      const what = val("fr-what");
      const details = val("fr-details");
      const freeze = checked("fr-freeze");
      if (card && freeze && card.status !== "closed") {
        card.status = "frozen";
        card.frozenAt = (/* @__PURE__ */ new Date()).toISOString();
        card.frozenReason = "Fraud report \u2014 " + what;
      }
      const c = openCase({
        kind: "Fraud report",
        topic: `Fraud report \u2014 ${what}`,
        priority: "High",
        expectedInDays: 1,
        owner: "Fraud team",
        message: details || what
      });
      c.records.push("Fraud intake form", card ? `Card \u2022\u2022\u2022\u2022 ${card.last4}` : "Card record", "Freeze confirmation");
      const ref = addAudit({ action: "Fraud reported", subject: c.id, outcome: `${what}${freeze ? " \xB7 card frozen" : ""}` });
      addAlert({ tone: "bad", title: "Fraud case opened", body: `${c.id}. ${freeze ? "Your card is frozen. " : ""}Expected response ${fmtDate(c.expected)}.`, icon: "shield", link: "#/support" });
      selectedCaseId = c.id;
      save();
      closeModal();
      toast("Fraud case opened", `${c.id} \xB7 ${freeze ? "card frozen \xB7 " : ""}${ref}`, "warn");
    },
    "trace-payment": () => {
      openModal({
        title: "Trace a payment",
        subtitle: "For an e-Transfer or bill payment that did not arrive.",
        submitLabel: "Start trace",
        action: "trace-submit",
        body: `${field({ label: "Confirmation or reference number", id: "tp-ref", placeholder: "e.g. ET-8841" })}${field({ label: "Recipient or payee", id: "tp-recipient", placeholder: "Who should have received it?" })}${field({ label: "Amount (CAD)", id: "tp-amount", type: "number", value: "150.00", min: "0.01", step: "any" })}${field({ label: "Date sent", id: "tp-date", type: "date", value: addDays(todayISO(), -1) })}<div class="note">A trace is placed with the payment network. You get a trace reference, a status, and an expected response \u2014 usually one business day.</div>`
      });
    },
    "trace-submit": () => {
      const ref = val("tp-ref") || "ET-0000";
      const c = openCase({
        kind: "Payment trace",
        topic: `Trace \u2014 ${ref} to ${val("tp-recipient") || "recipient"}`,
        priority: "High",
        expectedInDays: 1,
        owner: "Payments Ops",
        message: `${money(numVal("tp-amount"))} sent ${val("tp-date")}. Reference ${ref}. Recipient says it has not arrived.`
      });
      c.records.push("Trace request", `Network reference ${ref}`);
      const audit3 = addAudit({ action: "Payment trace opened", subject: c.id, outcome: ref });
      selectedCaseId = c.id;
      save();
      closeModal();
      toast("Trace started", `${c.id} \xB7 ${audit3}`, "ok");
    },
    "complaint": () => {
      openModal({
        title: "File a complaint",
        subtitle: "Escalated to Client Care with a written record.",
        submitLabel: "Submit complaint",
        action: "complaint-submit",
        body: `${field({ label: "Category", id: "cp-cat", type: "select", options: ["How a case was handled", "A fee or charge I disagree with", "A delay or missed commitment", "Card or payment issue", "Roofing portal or auction issue", "Accessibility barrier", "Other"] })}${field({ label: "What happened?", id: "cp-details", type: "textarea", placeholder: "Include dates and any case numbers" })}${field({ label: "What outcome would resolve this?", id: "cp-resolution", type: "textarea", placeholder: "Tell us what you need", required: false })}<div class="note">Complaints receive a written acknowledgement, a case number and a five business day response target. If unresolved, you can ask for a further review.</div>`
      });
    },
    "complaint-submit": () => {
      const c = openCase({
        kind: "Complaint",
        topic: `Complaint \u2014 ${val("cp-cat")}`,
        priority: "High",
        expectedInDays: 5,
        owner: "Client Care \u2014 escalations",
        message: `${val("cp-details")}

Desired outcome: ${val("cp-resolution") || "not specified"}`
      });
      c.records.push("Complaint intake form", "Acknowledgement of complaint", "Escalation path disclosure");
      const ref = addAudit({ action: "Complaint filed", subject: c.id, outcome: val("cp-cat") });
      addAlert({ tone: "warn", title: "Complaint received", body: `${c.id} \xB7 expected response ${fmtDate(c.expected)}. A written acknowledgement is in your records.`, icon: "alert", link: "#/support" });
      selectedCaseId = c.id;
      save();
      closeModal();
      toast("Complaint filed", `${c.id} \xB7 ${ref}`, "warn");
    },
    "callback": () => {
      const savedPhone = String(get().profile?.phone || "").trim();
      const phone = /^[0-9+() .-]{7,}$/.test(savedPhone) && !/[\u2022\u25cf]/.test(savedPhone) ? savedPhone : "";
      openModal({
        title: "Request a callback",
        subtitle: phone ? "We will call the number on your profile." : "Enter the number we should call.",
        submitLabel: "Request callback",
        action: "callback-submit",
        body: `${field({ label: "Phone number", id: "cb-phone", value: phone, placeholder: "e.g. 403-555-0123" })}${field({ label: "Best time", id: "cb-time", type: "select", options: ["As soon as possible", "Morning (8am\u201312pm)", "Afternoon (12pm\u20135pm)", "Evening (5pm\u20138pm)"] })}${field({ label: "Topic", id: "cb-topic", type: "select", options: ["Account or card", "Payment or transfer", "Fraud or dispute", "Roofing portal", "Accessibility support", "Complaint"] })}<label class="checkline"><input type="checkbox" id="cb-tty"> I need TTY or relay support</label><div class="note">Waiting times are usually under 10 minutes. If it is longer, we call you back instead of keeping you on hold.</div>`
      });
    },
    "callback-submit": () => {
      const phone = String(val("cb-phone") || "").trim();
      if (phone.replace(/[^0-9]/g, "").length < 7) return toast("Phone number needed", "Enter a number we can call you back on.", "warn");
      const ref = addAudit({ action: "Callback requested", subject: val("cb-topic"), outcome: `${phone} \xB7 ${val("cb-time")}${checked("cb-tty") ? " \xB7 TTY" : ""}` });
      addAlert({ tone: "info", title: "Callback requested", body: `We will call ${phone} \xB7 ${val("cb-time")}. Reference ${ref}.`, icon: "user", link: "#/support" });
      save();
      closeModal();
      toast("Callback requested", `${val("cb-time")} \xB7 ${ref}`, "ok");
    },
    "audit-more": () => {
      auditShown += 120;
    },
    "audit-wheel-more": () => {
      wheelShownAll = !wheelShownAll;
    },
    "freeze-audit": async () => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admins only", "Only an administrator can freeze the trail.", "warn");
      if (auditSeal && auditSeal.at && auditSeal.auto === false) return toast("Already frozen", `It was sealed ${new Date(auditSeal.at).toLocaleString()}.`, "info");
      if (typeof confirm === "function" && !confirm("Freeze the trail? Every line it holds now cannot be changed or removed. This cannot be undone.")) return;
      let out = null;
      try {
        const res = await fetch("/api/audit/freeze", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" } });
        out = await res.json().catch(() => null);
        if (res.status !== 200 || !out?.ok) return toast("The trail was not frozen", out?.error || `The office answered ${res.status}.`, "warn");
      } catch (err) {
        return toast("The trail was not frozen", "The office could not be reached. Try again when you are online.", "warn");
      }
      auditSeal = out.frozen || null;
      auditSealCount = Math.max(auditSealCount, Number(out.count) || 0);
      auditSealBadge = "Frozen";
      auditSealAskedAt = Date.now();
      render();
      toast("The trail is frozen", `${auditSeal?.lines || 0} lines are sealed. A save cannot change or remove one of them.`, "ok");
    },
    "check-audit": async () => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admins only", "Only an administrator can check the trail.", "warn");
      let out = null;
      try {
        const res = await fetch("/api/audit/verify", { credentials: "same-origin", cache: "no-store" });
        if (res.status !== 200) return toast("The check did not run", "The office could not be reached. Try again when you are online.", "warn");
        out = await res.json();
      } catch (err) {
        return toast("The check did not run", "The office could not be reached. Try again when you are online.", "warn");
      }
      if (out?.ok) {
        addAudit({ action: "Audit trail checked", subject: "Audit trail", outcome: `${out.lines} lines, no gaps` });
        return toast("The trail is sound", `${out.lines} lines checked, no gaps.`, "ok");
      }
      const why = out?.why === "no fingerprint" ? "a line written before the trail was chained" : out?.why === "out of place" ? "a line that is not where it was written" : "a line that changed after it was written";
      addAudit({ action: "Audit trail check failed", subject: out?.firstBad || "Audit trail", outcome: `${why} \u00B7 ${out?.good || 0} of ${out?.lines || 0} lines sound` });
      toast("The trail does not match", `Line ${out?.firstBad || "?"}: ${why}. ${out?.good || 0} of ${out?.lines || 0} lines are sound.`, "warn");
    },
    "download-audit": async () => {
      const s2 = get();
      /* One button, one file. An administrator takes the whole trail from the
         office, so an auditor gets every line, including the lines older than the
         two-year rule that sit in office files of their own. The device's own copy
         is the fallback when the office cannot be reached. */
      let took = 0;
      if (s2.role === "admin") {
        try {
          const res = await fetch("/api/audit/trail", { credentials: "same-origin", cache: "no-store" });
          if (res.status === 200) {
            const text = await res.text();
            const rows2 = text.split("\n").filter((line) => line.trim());
            if (rows2.length > 1) {
              download(`tiger-striped-audit-${todayISO()}.csv`, text);
              took = rows2.length - 1;
            }
          }
        } catch (err) {
          console.warn("the audit file did not come down", String(err && err.message ? err.message : err));
        }
      }
      if (!took) {
        /* The device's copy, in the same shape. A sales associate never sees a
           partner's pay here, the same rule the screen keeps. */
        const records = (Array.isArray(s2.audit) ? s2.audit : []).filter((a) => s2.role !== "sales" || !/contractor paid|contractor payment|holdback|payout|partner subcontractor agreement|payment receipt|job profit recorded|auction awarded/i.test(`${a.action || ""} ${a.outcome || ""}`)).slice().sort((a, b) => new Date(a.at) - new Date(b.at));
        const cell = (value) => {
          const text = value === undefined || value === null ? "" : String(value);
          return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
        };
        const lines = [
          "reference,at,actor,actor_email,actor_role,action,subject,outcome",
          ...records.map((a) => [a.ref, a.at, a.actor, a.actorEmail, a.actorRole, a.action, a.subject, a.outcome].map(cell).join(","))
        ];
        download(`tiger-striped-audit-${todayISO()}.csv`, lines.join("\n"));
        took = records.length;
      }
      addAudit({ action: "Audit trail exported", subject: "Audit trail", outcome: `${took} lines in one file` });
      toast("Audit trail exported", `${took} lines in one file`, "ok");
    }
  };

