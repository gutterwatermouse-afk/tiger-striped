  // files/js/views/welcome.js
  var ROLE_LABEL = { contractor: "Partner", sales: "Sales associate", admin: "Administrator", worker: "Crew member", customer: "Customer", guest: "Visitor" };
  var GUEST_START = {
    title: "Explore the company before you join",
    line: "The sixteen trade portals are open to visitors. Sales and partner access opens after the Become a partner application and the office approval process; homeowners can create an account and sign in immediately.",
    links: [
      { href: "#/contractor-apply", label: "Become a partner", icon: "plus", primary: true },
      { href: "#/driver-apply", label: "Become a driver", icon: "truck" },
      { href: "#/pricing", label: "Plans & pricing", icon: "card" },
      { href: "#/calculator", label: "Cost calculator", icon: "chart" },
      { href: "#/customer", label: "Customer sign in", icon: "user" },
      { href: "#/roofing", label: "Browse roofing", icon: "roof" }
    ],
    steps: [
      "Open any trade portal to see the work, the materials and how the auction is priced.",
      "Trades and sales: use Become a partner, complete the application and interview, then sign in after the office approves you and your subscription starts.",
      "Homeowners: create a customer account and use the customer portal immediately."
    ]
  };
  var ROLE_START = {
    contractor: {
      title: "You are signed in as a Tiger Striped partner",
      line: "You see jobs at the labour price per unit \u2014 per bundle, square, kW, ton, circuit, fixture, zone, square foot or weld inch, depending on the trade. The price the homeowner paid is never shown to you, and other partners\u2019 bids stay sealed until the job is awarded \u2014 then a losing bidder can see the winning rate.",
      links: [
        { href: "#/auction-portal", label: "Open the auction portal", icon: "gavel", primary: true },
        { href: "#/jobs-in-progress", label: "My current jobs", icon: "check" },
        { href: "#/work-orders", label: "See work orders", icon: "hammer" },
        { href: "#/contractor-apply", label: "Crew and agreement details", icon: "file" },
        { href: "#/roofing", label: "My funds and seat", icon: "card" }
      ],
      steps: [
        "Open the auction portal and filter by any of the sixteen trades.",
        "Place a sealed bid under the posted labour price for that trade\u2019s unit \u2014 per bundle, square, kW, ton, circuit, fixture, zone, square foot or weld inch. The bid fee is posted on the platform, plus GST, and comes out of your partner funds unless a free-bid window is running.",
        "Five partners maximum per job. A sealed best-and-final job takes one bid per partner in a 24-hour window; a live auction starts a 30\u201345 minute clock on each bid.",
        "Once awarded, sign the partner subcontractor agreement and the safety plan before anyone starts, then log the units installed each day.",
        "Crew pay is released from the job page after customer and Tiger Striped acceptance: 90% then, with the 10% holdback released 30 days after the crew payment once the punch list is closed."
      ]
    },
    sales: {
      title: "You are signed in to the sales desk",
      line: "You pick the trade, build the work order, the takeoff prices every material line, you launch the auction and keep the homeowner informed. All sixteen trades run through the same numbers.",
      links: [
        { href: "#/work-orders", label: "Create a work order", icon: "plus", primary: true },
        { href: "#/map", label: "Job map", icon: "pin" },
        { href: "#/ballpark", label: "Instant ballpark from a photo", icon: "camera" },
        { href: "#/quote", label: "Request a quote", icon: "send" },
        { href: "#/rhino", label: "Siding and stone portals", icon: "home" }
      ],
      steps: [
        "Choose any of the sixteen trades \u2014 roofing, windows & doors, eavestrough, painting, insulation, concrete, siding, stone, solar, heating & cooling, electrical, plumbing, steamfitting, carpentry, drywall or welding \u2014 then enter the address and the measured quantity.",
        "The takeoff fills every material line for that trade \u2014 from 13 shingle lines to 17 welding lines \u2014 at the city price.",
        "Set the sold price, launch the auction and let partners bid under it. Five partners maximum.",
        "Award the lowest bid at or above the office floor, then follow units installed, photos, daily notes and safety sign-offs on the job page.",
        "Issue the receipt and invoice from the job, or from the receipt maker."
      ]
    },
    customer: {
      title: "You are signed in as a customer",
      line: "Your account follows your property from the first quote to the finished job: the auction board, the crew\u2019s progress, your contract, invoices and receipts. Partner bids and the prices behind them stay private.",
      links: [
        { href: "#/customer", label: "Open my customer portal", icon: "home", primary: true },
        { href: "#/quote", label: "Request a quote", icon: "send" },
        { href: "#/support", label: "Talk to support", icon: "chat" }
      ],
      steps: [
        "Open your customer portal to see your property, the live auction board and every update from the crew.",
        "Request a quote for another property whenever you need one.",
        "Sign your contract and follow the job as the crew logs progress, photos and safety sign-offs.",
        "Your invoice and receipt stay in the portal when the work is finished."
      ]
    },
    admin: {
      title: "You are signed in as the administrator",
      line: "You see everything: every seat, invoice, bid fee, Stripe payment and every action in the audit trail. Nothing is hidden from you and nothing is editable by anyone else.",
      links: [
        { href: "#/subscriptions", label: "Subscription revenue and Stripe", icon: "chart", primary: true },
        { href: "#/team", label: "Appoint another administrator", icon: "shield" },
        { href: "#/audit", label: "Open the audit trail", icon: "shield" },
        { href: "#/work-orders", label: "All work orders", icon: "hammer" },
        { href: "#/map", label: "Job map", icon: "pin" }
      ],
      steps: [
        "Bid fees are posted on the platform plus GST. Partner crew seats are 1 seat $400 a month (up to 4 workers), 2 seats $800 (up to 8 workers), or the 3+ seat package at $2,500 (12+ workers). Sales seats are 1 salesman $400 (1 seat), 2 salesmen $800 (2 seats), and 3+ salesmen $2,500 (3 seats). All plus GST.",
        "Subscriptions are billed to partners from their funds balance, topped up by card or e-Transfer. Stripe Payment Links under Subscription revenue \u2192 Stripe payments cover sales seat card payments and test charges.",
        "Run monthly billing, export the invoice register and watch bid fee income per month.",
        "Appoint another administrator under People & access; every grant or removal is written to the audit trail.",
        "Every screen is role-gated, and every change lands in the audit trail with a reference, actor and outcome."
      ]
    },
    worker: {
      title: "You are signed in as a crew member",
      line: "You see the jobs assigned to your crew, the scope and safety sign-off for each job, and the progress you log. Customer prices, partner bids and office records stay private.",
      links: [
        { href: "#/crew", label: "Open today's crew board", icon: "hammer", primary: true },
        { href: "#/scan", label: "Scan a job code", icon: "target" },
        { href: "#/support", label: "Talk to support", icon: "chat" }
      ],
      steps: [
        "Open the crew board to see today's assigned jobs and the work order for each one.",
        "Read the scope and sign the daily fall protection and site safety sign-off before work starts.",
        "Log installed quantities and progress on the job page, and report changes to the office.",
        "Ask the office in job chat or support if plans, materials or the schedule change."
      ]
    }
  };
  var PORTALS = [
    {
      href: "#/roofing",
      label: "Roofing",
      trade: "Roofing",
      mark: "viking",
      icon: "roof",
      accent: "var(--tiger)",
      tone: "tiger",
      line: "Shingle roofs, tear-offs and storm work. Measured in squares, bid by carefully selected partners per bundle.",
      facts: ["3 bundles = 1 square", "Class 3 & 4 impact shingles", "Bid per bundle"]
    },
    {
      href: "#/windows",
      label: "Windows & doors",
      trade: "Windows & doors",
      mark: "windows",
      icon: "home",
      accent: "#6fa8dc",
      tone: "ok",
      line: "Replacement windows, entry doors and patio sliders, measured and bid by the opening with capping, casing and flashing inside the price.",
      facts: ["Measured per opening", "Triple-pane standard", "Bid per opening"]
    },
    {
      href: "#/eavestrough",
      label: "Eavestrough",
      trade: "Eavestrough",
      mark: "eavestrough",
      icon: "roof",
      accent: "#7fb3a6",
      tone: "ok",
      line: "Seamless aluminum trough formed on site, downspouts, leaf guards and the drainage that protects the foundation.",
      facts: ["Measured in linear ft", "Seamless, .027\u2013.032 in.", "Bid per linear ft"]
    },
    {
      href: "#/painting",
      label: "Painting",
      trade: "Painting",
      mark: "painting",
      icon: "card",
      accent: "#b98c5a",
      tone: "warn",
      line: "Interior and exterior repaints \u2014 two coats, real prep, caulk and primer where bare, with the sheen named on the quote.",
      facts: ["Measured in sq ft", "Two finish coats", "Bid per sq ft"]
    },
    {
      href: "#/insulation",
      label: "Insulation",
      trade: "Insulation & air sealing",
      mark: "insulation",
      icon: "bolt",
      accent: "#e0b64a",
      tone: "tiger",
      line: "Attic top-ups to R-60, air sealing, spray foam and dense-pack walls \u2014 the work that decides the heating bill.",
      facts: ["Measured in sq ft", "R-50 code floor", "Bid per sq ft"]
    },
    {
      href: "#/concrete",
      label: "Concrete flatwork",
      trade: "Concrete flatwork",
      mark: "concrete",
      icon: "hammer",
      accent: "#8b8f98",
      tone: "muted",
      line: "Driveways, sidewalks, garage pads, patios and footings \u2014 32 MPa air-entrained over a real base, jointed and cured.",
      facts: ["Measured in sq ft", "32 MPa air-entrained", "Bid per sq ft"]
    },
    {
      href: "#/rhino",
      label: "Siding",
      trade: "Siding (vinyl)",
      mark: "rhino",
      icon: "home",
      accent: "var(--rhino)",
      tone: "viking",
      line: "Vinyl and insulated siding, soffit and fascia, with a full vinyl knowledge base behind it.",
      facts: ["Measured in squares", '0.040"\u20130.046" panels', "Bid per square"]
    },
    {
      href: "#/honeybadger",
      label: "Masonry stone",
      trade: "Masonry stone",
      mark: "hb",
      icon: "hammer",
      accent: "var(--hb)",
      tone: "warn",
      line: "Manufactured and natural stone veneer for entries, foundations and full facades.",
      facts: ["Measured in sq ft", "10 stone types", "Bid per sq ft"]
    },
    {
      href: "#/solar",
      label: "Solar PV",
      trade: "Solar PV",
      mark: "solar",
      icon: "sun",
      accent: "#e0a53a",
      tone: "warn",
      line: "Roof-mounted arrays, inverters, optimizers, racking and the electrical permit that goes with them.",
      facts: ["Measured in kW DC", "Tier-1 panels only", "Bid per kW"]
    },
    {
      href: "#/hvac",
      label: "Heating & cooling",
      trade: "Heating & cooling",
      mark: "hvac",
      icon: "bolt",
      accent: "#4f9dde",
      tone: "ok",
      line: "Furnaces, air conditioning, cold-climate heat pumps and sealed ductwork, sized by heat loss at -30 \xB0C.",
      facts: ["Measured in tons", "CSA B149.1 gas work", "Bid per ton"]
    },
    {
      href: "#/electrical",
      label: "Electrical",
      trade: "Electrical",
      mark: "electrical",
      icon: "bolt",
      accent: "#c9a227",
      tone: "warn",
      line: "Services, panels, rewires, EV chargers, AFCI protection and the inspection that closes it.",
      facts: ["Measured in circuits", "200 A service standard", "Bid per circuit"]
    },
    {
      href: "#/plumbing",
      label: "Plumbing",
      trade: "Plumbing",
      mark: "plumbing",
      icon: "activity",
      accent: "#42a5a5",
      tone: "viking",
      line: "Whole-house repipes, water heaters, drain and vent work, fixtures, permits and inspection.",
      facts: ["Measured in fixtures", "PEX-A or copper", "Bid per fixture"]
    },
    {
      href: "#/steam",
      label: "Steamfitting",
      trade: "Steamfitting",
      mark: "steam",
      icon: "settings",
      accent: "#8c7ae6",
      tone: "viking",
      line: "Hydronic boilers, in-floor loops, radiators and steam, with ABSA registration and mechanical permits.",
      facts: ["Measured in zones", "ABSA registered", "Bid per zone"]
    },
    {
      href: "#/carpentry",
      label: "Carpentry",
      trade: "Carpentry",
      mark: "carpentry",
      icon: "hammer",
      accent: "#b07d4f",
      tone: "warn",
      line: "House frames, basements, decks, garages, additions and mass timber, engineered to CSA O86.",
      facts: ["Measured in sq ft framed", "LVL, PSL and trusses", "Bid per sq ft"]
    },
    {
      href: "#/drywall",
      label: "Drywall",
      trade: "Drywall",
      mark: "drywall",
      icon: "card",
      accent: "#7f8fa6",
      tone: "ok",
      line: "Board, taping and finishing from GA-214 Level 4 to a full Level 5 skim, plus texture and repairs.",
      facts: ["Measured in sq ft of board", "GA-214 Levels 0\u20135", "Bid per sq ft"]
    },
    {
      href: "#/welding",
      label: "Welding",
      trade: "Welding",
      mark: "welding",
      icon: "target",
      accent: "#d05c5c",
      tone: "tiger",
      line: "Structural steel, pressure pipe, aluminum and stainless, welded to CSA W59 and ASME IX and certified to CWB.",
      facts: ["Measured in weld inches", "CSA W59 / CWB", "Bid per inch"]
    }
  ];
  function index3() {
    const s2 = get();
    const persona = currentPersona();
    const guest = Boolean(s2.auth.signedOut || !s2.auth.onboarded);
    const role = guest ? "guest" : s2.role;
    const customer = !guest && role === "customer";
    const roBid = Number(s2.roofing?.bidFee);
    const bidFee = Number.isFinite(roBid) ? roBid : 8.5;
    const bidFeeGst = round2(bidFee * 0.05);
    const bidFeeTotal = round2(bidFee + bidFeeGst);
    const bidFree = typeof bidFreeEndsAt === "function" ? bidFreeEndsAt() : s2.bidFreeUntil;
    const bidFreeNow = Boolean(bidFree && new Date(bidFree).getTime() > Date.now());
    const partnerFee = typeof SUB_PER_SEAT === "number" ? SUB_PER_SEAT : 400;
    const salesFee = typeof SALES_SEAT === "number" ? SALES_SEAT : 400;
    const partnerTwo = typeof PARTNER_TWO_SEAT_FEE === "number" ? PARTNER_TWO_SEAT_FEE : 800;
    const partnerPackage = typeof PARTNER_PACKAGE_FEE === "number" ? PARTNER_PACKAGE_FEE : 2500;
    const salesTwo = typeof SALES_TWO_SEAT_FEE === "number" ? SALES_TWO_SEAT_FEE : 800;
    const salesPackage = typeof SALES_PACKAGE_FEE === "number" ? SALES_PACKAGE_FEE : 2500;
    const mainFee = typeof MAIN_PARTNER_FEE === "number" ? MAIN_PARTNER_FEE : 2500;
    let start = guest ? GUEST_START : ROLE_START[role] || GUEST_START;
    if (!guest && role === "contractor") {
      start = { ...start, steps: start.steps.map((t, i) => i === 1 ? `Place a sealed bid under the posted labour price for that trade\u2019s unit \u2014 per bundle, square, kW, ton, circuit, fixture, zone, square foot or weld inch. The ${money(bidFeeTotal)} bid fee (${money(bidFee)} plus GST) comes out of your partner funds${bidFreeNow ? `; bids are free until ${esc(fmtDate(bidFree, true))}` : ""}.` : t) };
    }
    if (!guest && role === "admin") {
      start = { ...start, steps: start.steps.map((t, i) => i === 0 ? `Bid fees are ${money(bidFeeTotal)} including GST (${money(bidFee)} plus GST) per bid. Partner crew seats are 1 seat ${money(partnerFee)} a month (up to 4 workers), 2 seats ${money(partnerTwo)} (up to 8 workers), or the 3+ seat package at ${money(partnerPackage)} (12+ workers). Sales seats are 1 salesman ${money(salesFee)}, 2 salesmen ${money(salesTwo)}, and 3+ salesmen ${money(salesPackage)} (3 seats). All plus GST. Optional main partner appointment ${money(mainFee)} plus GST.` : t) };
    }
    const me2 = { name: guest ? "" : s2.profile?.name || persona.name || "", email: guest ? "" : s2.auth?.email || persona.email || "" };
    const admin = !guest && role === "admin";
    const savings = customerSavings();
    const customerEmail = String(me2.email || s2.customerSession || "").toLowerCase();
    const customerName = String(me2.name || "").toLowerCase();
    const ownJob = (w) => !customer || (customerEmail && String(w.customerEmail || w.email || "").toLowerCase() === customerEmail) || (!w.customerEmail && !w.email && String(w.customer || "").toLowerCase() === customerName);
    const jobs = customer ? s2.roofing.workOrders.filter(ownJob).length : s2.roofing.workOrders.length;
    const live2 = s2.roofing.workOrders.filter((w) => w.status === "open" && ownJob(w)).length;
    const crew = guest || !["contractor", "worker"].includes(role) ? null : contractorById(persona.contractorId || s2.staffContractorId || "") || null;
    const auctionOpen = (w) => w.auction?.status === "open" && (!w.auction.endsAt || new Date(w.auction.endsAt).getTime() > Date.now());
    const onTheBoard = s2.roofing.workOrders.filter((w) => auctionOpen(w) && ownJob(w));
    const lowBid = (w) => w.auction?.bids?.length ? Math.min(...w.auction.bids.map((b) => Number(b.perBundle != null ? b.perBundle : (Number(w.bundles) ? Number(b.amount) / Number(w.bundles) : b.amount)) || 0)) : null;
    /* A partner is never shown a price another partner named. Only the office
       sees the lowest bid; a partner sees their own bid or the posted rate. */
    const officeView = !guest && ["sales", "admin"].includes(s2.role);
    const ownBidOn = (w) => (w.auction?.bids || []).filter((b) => b && b.contractorId === (persona.contractorId || "")).sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0))[0] || null;
    const shownBid = (w) => officeView ? lowBid(w) : ownBidOn(w) ? Number(ownBidOn(w).perBundle ?? ownBidOn(w).amount) || 0 : null;
    const shownBidLabel = (w) => officeView && lowBid(w) ? "lowest bid" : ownBidOn(w) ? "your bid" : "listed rate";
    const where = (w) => `${String(w.city || "Alberta").toUpperCase()} \xB7 ${String(w.id)}`;
    const tickets = onTheBoard.slice(0, 2).map((w) => {
      const low = shownBid(w);
      return `<a class="c-ticket" href="${customer ? "#/customer-progress/" : "#/job/"}${esc(w.id)}">
      <div class="c-ticket-top">
        <div>
          <div class="c-ticket-id">${esc(where(w))}</div>
          <div class="c-ticket-title">${esc(w.product || w.trade || "Roofing")} \xB7 ${numFmt(w.bundles)} ${esc((typeof tradeOf === "function" && tradeOf(w.trade || "roofing").unitMany) || "units")}</div>
        </div>
        <span class="badge ok">Live</span>
      </div>
      <div class="c-ticket-bid">
        <div>
          <div class="c-ticket-price">${low ? money(low) : money(w.auction?.listedPerBundle || w.auction?.listedPrice || 0)}</div>
          <div class="c-ticket-sub">${shownBidLabel(w)} \xB7 ${numFmt((w.auction?.bids || []).length)} bid${(w.auction?.bids || []).length === 1 ? "" : "s"}</div>
        </div>
        <div class="c-ticket-go">Open job \u2192</div>
      </div>
    </a>`;
    }).join("") || `<div class="empty"><b>No live auctions right now</b>The next work order posted to auction appears here.</div>`;
    const strip = onTheBoard.slice(0, 6).map((w) => {
      const low = shownBid(w);
      return `<a class="c-mini" href="${customer ? "#/customer-progress/" : "#/job/"}${esc(w.id)}">
      <div class="id">${esc(where(w))}</div>
      <div class="t">${esc(w.address)}</div>
      <div class="p">${low ? money(low) : money(w.auction?.listedPerBundle || w.auction?.listedPrice || 0)}</div>
      <div class="s">${shownBidLabel(w)} \xB7 ${numFmt((w.auction?.bids || []).length)} bid${(w.auction?.bids || []).length === 1 ? "" : "s"}</div>
    </a>`;
    }).join("");
    return {
      title: "Welcome",
      eyebrow: "Welcome aboard",
      html: `
      ${installAppRow()}
      <figure class="welcome-art">
        <img src="./photos/welcome-tiger-family.jpg" alt="A white tiger sits on the step of an Alberta home at dusk beside a mother and her young child on the porch." decoding="async" loading="lazy">
      </figure>
      <div class="c-split">
        <div class="c-left">
          <span class="ts-eyebrow"><span class="ts-dot"></span>Tiger Striped \xB7 Alberta</span>
          <h1 class="c-title">Welcome, ${esc((me2.name || "there").split(" ")[0])}<br><em>one contractor, sixteen trades.</em></h1>
          <p class="c-lede"><b>Tiger Striped is an Alberta general contractor for complete construction projects</b> \u2014 roofing, windows and doors, vinyl siding, masonry stone, eavestrough, painting, insulation, concrete, solar, heating and cooling, electrical, plumbing, steamfitting, carpentry, drywall and welding \u2014 delivered to one standard, from the first quote to the 30-year workmanship warranty.</p>
          <p class="c-lede">One company takes the call, measures the property, prices every material line and selects the crew. The work order then follows the job to the final invoice: the measured quote, the material takeoff, the sealed-bid auction, the signed contract, daily progress and safety records, the invoice and the warranty. Our partners are independent, pre-qualified subcontractors working to Tiger Striped\u2019s standard, not employees.</p>
          <div class="c-actions">
            ${customer ? `<a class="btn primary" href="#/quote">${icon("send")}Request a quote</a><a class="btn ghost" href="#/customer-auctions">${icon("gavel")}My auction board</a>` : `<a class="btn primary" href="#/roofing">${icon("roof")}Explore roofing</a>${guest ? `<a class="btn ghost" href="#/booking">${icon("calendar")}Book a visit</a><a class="btn ghost" href="#/contractor-apply">${icon("gavel")}Become a partner to bid</a>` : `<a class="btn ghost" href="#/auctions">${icon("gavel")}Live auctions</a>`}${get().role === "worker" ? "" : `<a class="btn ghost" href="#/ballpark">${icon("camera")}Snap a photo, get a ballpark</a>`}`}
          </div>
          <div class="c-stats">
            <div><span class="ts-num">${jobs}</span><span class="ts-cap">work orders on file</span></div>
            <div><span class="ts-num">${live2}</span><span class="ts-cap">work orders open</span></div>
            <div><span class="ts-num">16</span><span class="ts-cap">trades, one company</span></div>
            <div><span class="ts-num">${money(savings.total)}</span><span class="ts-cap">back in customers' pockets</span></div>
            <div><span class="ts-num">30</span><span class="ts-cap">year workmanship warranty</span></div>
          </div>
        </div>
        <aside class="c-tickets">
          <div class="c-ticket-head"><h3>Live now</h3>${badge(`${onTheBoard.length} auction${onTheBoard.length === 1 ? "" : "s"}`, onTheBoard.length ? "ok" : "muted")}</div>
          ${guest ? `<div class="note">The live board is open to signed-in partners and the office. Homeowners see their own job and price, and every visitor can request a quote.</div>` : tickets}
          <a class="btn ghost block" href="${customer ? "#/customer-auctions" : guest ? "#/contractor-apply" : "#/auctions"}">${customer ? "Open my auction board" : guest ? "Become a partner to bid" : "Open the auction feed"}</a>
          <div class="note" id="welcome-savings">${icon("gavel")} <b>Customers have saved ${money(savings.total)} in total so far</b>${savings.jobs ? ` across ${savings.jobs} finished job${savings.jobs === 1 ? "" : "s"}` : ""}. Every partner auction saving is passed on as a lower price. That total includes ${money(savings.rates)} in rate pass-throughs${savings.profit ? ` and ${money(savings.profit)} in profit shares` : ""}.</div>
        </aside>
      </div>

      ${guest ? "" : `<div class="c-strip-wrap">
        <div class="c-strip-head"><span>Jobs on the board</span><span>${onTheBoard.length} live \xB7 swipe for more</span></div>
        <div class="c-strip">${strip || `<div class="empty" style="flex:1"><b>The board is clear</b>New work orders appear here the moment they go to auction.</div>`}</div>
      </div>`}

      <div class="note c-note">
        <b>The savings our partners give at auction go straight back into the loyal customer's pocket.</b>
        When the bids come in under the job's crew budget, that difference is taken off the homeowner's price before the invoice, so the customer pays less \u2014 often on the same day the auction closes.
      </div>

      ${mainPartnerAdStrip()}

      <div class="between wrap mt22 mb6">
        <h3 style="margin:0">Sixteen trades, one company</h3>
        <span class="tiny dim">Open a trade to see its published price card, materials, live auctions and completed work.</span>
      </div>
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:14px">
        ${PORTALS.map((p) => `<a class="card ts-portal ts-portal-${p.mark}" href="${customer ? "#/quote" : p.href}" style="text-decoration:none;color:inherit;border-left:3px solid ${p.accent}">
          <div class="between">
            <span class="ts-portal-mark">${icon(p.icon)}</span>
            ${badge("Tiger Striped", p.tone)}
          </div>
          <div style="font-weight:680;font-size:19.7px;margin-top:10px">${esc(p.label)}</div>
          <p class="small muted mt6">${esc(p.line)}</p>
          <div class="col gap4 mt10">
            ${p.facts.map((f) => `<div class="tiny dim">${esc(f)}</div>`).join("")}
          </div>
          <div class="tiny mt12" style="color:var(--accent);font-weight:600">${customer ? "Request a quote \u2192" : "Open the portal \u2192"}</div>
        </a>`).join("")}
      </div>

      <div class="grid g3 mt18">
        <div class="card">
          <div class="card-head"><h3>${icon("home")}For customers</h3>${badge("Homeowners", "tiger")}</div>
          <p class="small muted">A measured price before any work starts. The homeowner sees the product, its class and exactly what is included, then follows daily progress photos while the crew is on site. Partner bids and labour rates stay private.</p>
          <div class="receipt mt14">
            <div class="between"><span class="tiny dim">What they see</span><span class="tiny">Their own price and product</span></div>
            <div class="between"><span class="tiny dim">What they never see</span><span class="tiny">Partner bids</span></div>
            <div class="between"><span class="tiny dim">Login needed</span><span class="tiny">No \u2014 one quote link</span></div>
          </div>
          ${get().role === "worker" ? "" : `<a class="btn primary block mt14" href="#/ballpark">${icon("camera")}Snap a photo, get a ballpark</a>`}
          <a class="btn ghost block mt8" href="#/quote">${icon("send")}See the quote request form</a>
        </div>

        <div class="card">
          <div class="card-head"><h3>${icon("hammer")}For partners</h3>${badge("Partners & crews", "viking")}</div>
          <p class="small muted">Steady work at published labour rates. Up to five pre-qualified partners bid blind on each job, the lowest bid at or above the office floor wins, and the safety plan is signed before anyone starts. Crew pay is released from the job page after the work is accepted by the customer and Tiger Striped: 90% then, with the 10% holdback released 30 days after the crew payment once the punch list is closed.</p>
          <div class="receipt mt14">
            <div class="between"><span class="tiny dim">Bid fee</span><span class="tiny">${money(s2.roofing.bidFee)} standard</span></div>
            <div class="between"><span class="tiny dim">Partners per job</span><span class="tiny">5 maximum</span></div>
            <div class="between"><span class="tiny dim">Sold price</span><span class="tiny">Hidden from partners</span></div>
          </div>
          ${customer ? `<a class="btn ghost block mt14" href="#/customer-auctions">${icon("gavel")}My auction board</a>` : guest ? `<a class="btn ghost block mt14" href="#/contractor-apply">${icon("gavel")}Become a partner to bid</a>` : `<a class="btn ghost block mt14" href="#/auction-portal">${icon("gavel")}Open the auction portal</a>`}
        </div>

        <div class="card">
          <div class="card-head"><h3>${icon("shield")}For owners</h3>${badge("Office", "tiger")}</div>
          <p class="small muted">The whole company on one screen: work in progress, auctions running, units installed, crew ratings, seat revenue and invoices \u2014 with every action written to an audit trail that cannot be quietly edited.</p>
          <div class="receipt mt14">
            <div class="between"><span class="tiny dim">Partner crew plan</span><span class="tiny">1 seat ${money(partnerFee)} / 2 seats ${money(partnerTwo)} / 3+ seats ${money(partnerPackage)}</span></div>
            <div class="between"><span class="tiny dim">Sales team plan</span><span class="tiny">1 salesman ${money(salesFee)} / 2 ${money(salesTwo)} / 3+ ${money(salesPackage)}</span></div>
            <div class="between"><span class="tiny dim">Payments</span><span class="tiny">Card / debit \xB7 e-Transfer</span></div>
            <div class="between"><span class="tiny dim">Records</span><span class="tiny">Append-only audit trail</span></div>
          </div>
          ${["sales", "admin"].includes(get().role) ? `<a class="btn ghost block mt14" href="#/audit">${icon("shield")}Open the audit trail</a>` : ""}
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("roof")}How a job moves through Tiger Striped</h3>${badge("Six steps", "muted")}</div>
        <div class="grid g3" style="gap:12px">
          <div class="card pad-sm" style="background:rgba(255,255,255,.025)">
            <div class="tiny dim">Step 1</div>
            <div style="font-weight:650">Quote request</div>
            <p class="small muted">Address, trade, measurement and the product the homeowner has chosen.</p>
          </div>
          <div class="card pad-sm" style="background:rgba(255,255,255,.025)">
            <div class="tiny dim">Step 2</div>
            <div style="font-weight:650">Work order and takeoff</div>
            <p class="small muted">The measured area becomes units, waste and every material line, priced by city.</p>
          </div>
          <div class="card pad-sm" style="background:rgba(255,255,255,.025)">
            <div class="tiny dim">Step 3</div>
            <div style="font-weight:650">Sealed-bid auction</div>
            <p class="small muted">Up to five pre-qualified partners bid labour rates blind in a sealed best-and-final round.</p>
          </div>
          <div class="card pad-sm" style="background:rgba(255,255,255,.025)">
            <div class="tiny dim">Step 4</div>
            <div style="font-weight:650">Award and contract</div>
            <p class="small muted">The lowest bid at or above the office floor wins and the terms are signed before work starts.</p>
          </div>
          <div class="card pad-sm" style="background:rgba(255,255,255,.025)">
            <div class="tiny dim">Step 5</div>
            <div style="font-weight:650">Installation</div>
            <p class="small muted">Safety sign-off, daily units, photos and weather checks on the job page.</p>
          </div>
          <div class="card pad-sm" style="background:rgba(255,255,255,.025)">
            <div class="tiny dim">Step 6</div>
            <div style="font-weight:650">Invoice and warranty</div>
            <p class="small muted">Receipt, invoice, 30-year workmanship warranty and an audit reference.</p>
          </div>
        </div>
      </div>

      <div class="grid g-2-1 mt18">
        <div class="card">
          <div class="card-head"><h3>${start.title}</h3>${badge(ROLE_LABEL[role] || "Guest", "ok")}</div>
          <p class="small muted">${start.line}</p>
          <div class="btn-row mt14">
            ${start.links.map((l) => `<a class="btn ${l.primary ? "primary" : "ghost"}" href="${l.href}">${icon(l.icon)}${esc(l.label)}</a>`).join("")}
          </div>
          ${guest ? "" : `<button class="btn ghost block mt10" type="button" data-action="tour-start">${icon("chat")}Take the interactive tour of this portal</button>
          <div class="tiny dim mt6">Reno points at each button and explains it in plain words. Every stop can be skipped.</div>`}
          <div class="note mt14"><b>Your first ${guest ? "three" : "five"} moves here:</b><br>${start.steps.map((t, i) => `${i + 1}. ${t}`).join("<br>")}</div>
        </div>

        ${guest ? `<div class="card">
          <div class="card-head"><h3>Your way in</h3>${badge("Visitor", "muted")}</div>
          <p class="small muted">You are browsing without an account. The trade pages are open; the office controls and job records are not.</p>
          <div class="receipt mt14">
            <div class="between"><span class="tiny dim">Trades and sales</span><span class="tiny">Apply, interview, then sign in</span></div>
            <div class="between"><span class="tiny dim">Homeowners</span><span class="tiny">Create and use an account now</span></div>
            <div class="between"><span class="tiny dim">Office</span><span class="tiny">Existing staff sign in</span></div>
          </div>
          <div class="btn-row mt14">
            <a class="btn primary" href="#/contractor-apply">${icon("plus")}Become a partner</a>
            <a class="btn ghost" href="#/driver-apply">${icon("truck")}Become a driver</a>
            <a class="btn ghost" href="#/pricing">${icon("card")}See plans &amp; pricing</a>
            <a class="btn ghost" href="#/calculator">${icon("chart")}Compare 3-year costs</a>
            <a class="btn ghost" href="#/signin">${icon("lock")}Sign in</a>
          </div>
          <div class="tiny dim mt10">Homeowner? <a href="#/customer">Create or open a customer account</a>.</div>
        </div>` : `<div class="card">
          <div class="card-head"><h3>Your account</h3></div>
          <div class="receipt">
            <div class="between"><span class="tiny dim">Name</span><span class="tiny">${esc(me2.name)}</span></div>
            <div class="between"><span class="tiny dim">Email</span><span class="tiny">${esc(me2.email)}</span></div>
            <div class="between"><span class="tiny dim">Role</span><span class="tiny">${esc(ROLE_LABEL[role] || "Guest")}</span></div>
            ${crew ? `<div class="between"><span class="tiny dim">Company</span><span class="tiny">${esc(crew.company || "")}</span></div>` : ""}
            <div class="between"><span class="tiny dim">Cinematic brand sound</span><span class="tiny">${s2.preferences?.growl === false ? "Off" : "On"} <button class="btn xs ghost" data-action="growl-toggle">${s2.preferences?.growl === false ? "Turn on" : "Mute"}</button></span></div>
            <div class="between"><span class="tiny dim">Two-factor</span><span class="tiny">${s2.profile?.twoFactor ? "On" : "Off"}</span></div>
            ${crew ? `<div class="between"><span class="tiny dim">Bid fees paid</span><span class="tiny">${money(crew.bidFeesPaid || 0)}</span></div>` : ""}
          </div>
          <div class="note mt14">${icon("lock")} Every job, bid, invoice and payment is saved to your company account and opens on any device. Bid fees and subscriptions are paid from partner funds by card or e-Transfer${admin ? " \u2014 that is under Subscription revenue \u2192 Stripe payments" : ""}.</div>
          <div class="btn-row mt14">
            ${get().role === "worker" ? "" : `<a class="btn ghost" href="#/support">${icon("chat")}Support and the AI assistant</a>`}
            ${admin ? `<a class="btn ghost" href="#/subscriptions">${icon("chart")}Stripe settings</a>` : ""}
          </div>
        </div>`}
      </div>
    `
    };
  }

