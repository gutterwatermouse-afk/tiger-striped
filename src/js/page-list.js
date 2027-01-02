  // files/js/page-list.js
  /* One shared list of the app's pages for Ask Reno, AI insights, Reno's checks and
     the guided tours. The routes come from the app's own ROUTES table, then the
     menu and the extra screens add the human label, group, words and what the
     page is for. Roles come from the app's ROUTE_ROLES gate, so every surface
     agrees on which pages exist and which role can open each one. */

  var PAGE_LIST_CACHE = null;

  /* Real screens that are opened from another page or a button, not the menu. */
  var PAGE_EXTRAS = [
    {
      route: "roof-finishes", key: "roof-finishes", label: "Roof finishes", group: "Roofing", href: "#/roof-finishes",
      roles: ["sales", "admin", "contractor"],
      path: "Roofing portal → Open roof finishes (also in 3D Roof Studio and job files)",
      words: "roof finishes finish shingle shingles 17 finishes architectural metal slate tile cedar shake brands class 4 impact hail colours",
      what: "Roof finishes compares the 17 roofing finishes side by side: score, installed price, materials, colours, brands and a full write-up for each."
    },
    {
      route: "customer-3d", key: "customer-3d", label: "Customer 3D Studio", group: "Your home", href: "#/customer-3d",
      roles: ["customer", "worker"],
      path: "Sidebar → Your home → 3D Studio",
      words: "3d studio customer model roof pictures render view house turn home",
      what: "Customer 3D Studio shows the 3D model and roof pictures the sales associate or office sent to the customer with their quote."
    },
    {
      route: "roof3d", key: "roof3d", label: "3D Roof Studio", group: "Roofing", href: "#/roof3d",
      roles: ["admin", "sales", "contractor", "worker"],
      words: "3d roof studio model render design blueprint drawing visualise visualise shingles colours roof plan measure",
      what: "3D Roof Studio draws the measured roof as a 3D model with the chosen finish and colours, and makes the blueprint, quote and work order drawings."
    },
    {
      route: "estimator", key: "estimator", label: "Estimate portal", group: "Roofing", href: "#/estimator",
      roles: ["sales", "admin"],
      path: "Sidebar → Roofing → Estimator & work orders → Estimate",
      words: "estimate portal estimator estimate maker quote builder roof camera satellite measure price materials takeoff",
      what: "The Estimate portal prices a job from the roof measurement, the satellite roof camera, the materials takeoff and the labour rate, then makes the quote and work order."
    },
    {
      route: "manual-estimate", key: "manual-estimate", label: "Manual estimate", group: "Roofing", href: "#/manual-estimate",
      roles: ["sales", "admin"],
      path: "Estimate portal → Manual estimate",
      words: "manual estimate by hand type estimate kitchen table quote quantity price without measuring off menu",
      what: "Manual estimate is for a quote written without a measurement: type the quantity, price, trade and roof finish and the app builds the materials and posts the work order."
    },
    {
      route: "measure-roof", key: "measure-roof", label: "Measure roof", group: "Roofing", href: "#/measure-roof",
      roles: ["sales", "admin"],
      path: "Job file → Measure from a photo",
      words: "measure roof photo measure roof photo on roof snap measure square footage pitch overage ai measure",
      what: "Measure roof measures a roof from a photo: an on-roof or overhead picture, the traced or AI-snapped roof edge, the pitch and the 8 to 10 percent overage."
    },
    {
      route: "partner-receipts", key: "partner-receipts", label: "Partner receipts", group: "Partners", href: "#/partner-receipts",
      roles: ["sales", "admin", "contractor"], aliases: ["Snap a receipt"],
      words: "partner receipt receipts snap a receipt expense expenses reimburse credit materials slip photo paid back",
      what: "Partner receipts is where a partner or the office snaps a supply slip, the AI reads the store, date, GST and total, and the money is credited back to whoever paid."
    },
    {
      route: "insights", key: "insights", label: "AI insights", group: "Home", href: "#/insights",
      adminOnly: true,
      words: "ai insights insight analysis ai review subject subjects reno health audit risks watch",
      what: "AI insights is the administrator's one-page review of every subject area: live facts, built-in checks and Reno's AI insight and next step for each."
    },
    {
      route: "email-settings", key: "email-settings", label: "Email settings", group: "Home", href: "#/email-settings",
      adminOnly: true,
      words: "email settings mail smtp resend postbox mailbox sender test email feature update log outbox bounce failed delivery connection",
      what: "Email settings shows how mail leaves the site, lets an administrator check the connection and send a test email to the owner, and lists feature update emails and recent mail activity."
    }
  ];

  /* Screens that exist in ROUTES but have no menu row. They still belong to the
     shared list so Ask Reno, AI insights, Reno and the tours can point to them
     with the right name and the same role gate as the app. */
  var PAGE_ROUTE_META = {
    pricing: { label: "Plans & pricing", group: "Help & controls", roles: ["sales", "admin", "contractor", "customer", "worker"], words: "pricing plans price cost seats partner sales annual monthly setup onboarding gst trial fees", what: "Plans & pricing publishes the monthly and annual seat prices, what each seat includes, setup, bid fees, payment terms and GST." },
    onboarding: { label: "First-week onboarding", group: "Help & controls", roles: ["sales", "admin"], words: "onboarding first week checklist new company setup import roles training first job", what: "First-week onboarding is a three-phase checklist for a new company: prepare the office, set the work up, then run and check the first live job." },
    help: { label: "Help & training", group: "Help & controls", roles: ["sales", "admin", "contractor", "customer", "worker"], words: "help training guides learn office crew partner customer how to onboarding support", what: "Help & training holds short guides by role for the office, crew, partners and customers, with progress saved on the office record." },
    jobber: { label: "Jobber sync", group: "Help & controls", roles: ["admin"], words: "jobber sync connect integrate customers clients addresses jobs work orders quotes estimates invoices webhooks two-way oauth conflict", what: "Jobber sync lets an administrator connect Jobber, move customers and service addresses both ways, send new work orders as Jobber jobs, read Jobber jobs, quotes and invoices, take signed webhook notices, resolve conflicts and review the sync log." },
    calculator: { label: "Cost calculator", group: "Help & controls", roles: ["sales", "admin", "contractor", "customer", "worker"], words: "calculator cost compare servicetitan price seats setup three year planning quote savings", what: "The cost calculator compares Tiger Striped and ServiceTitan over a chosen term, showing seat, setup, report, payment and tax costs in CAD." },
    dispatch: { label: "Dispatch board", group: "Roofing", roles: ["admin", "sales", "contractor"], words: "dispatch board schedule crews assign day jobs time window drag conflicts", what: "The dispatch board shows one day at a time by crew. Assign crews, start times and windows, see conflicts, and move jobs between crews." },
    "customer-timeline": { label: "Customer timeline", group: "Customers", words: "customer timeline history calls emails notes", what: "Customer timeline is the dated history of one customer: calls, quotes, jobs, messages and notes in order." },
    "main-partner": { label: "Main partner", group: "Partners", words: "main partner trade partner application", what: "Main partner is the application and information page for a main trade partner." },
    "outside-partner": { label: "Outside partner", group: "Partners", words: "outside partner trade contractor application", what: "Outside partner is the information page for an outside trade partner." },
    contractor: { label: "Partner profile", group: "Partners", words: "partner profile contractor crew reviews", what: "Partner profile shows one partner's crew, trades, reviews and finished jobs." },
    "bid-rules": { label: "Bid rules", group: "Partners", words: "bid rules auction fees how bidding works", what: "Bid rules explains how bids, bid fees and job awards work on the auction feed." },
    job: { label: "Job file", group: "Roofing", words: "job file work order address scope photos", what: "Job file is the full record for one job: address, scope, crew, photos, safety and paperwork." },
    status: { label: "System status", group: "Help & controls", words: "status system health online services", what: "System status shows whether the app and its connected services are running." },
    security: { label: "Security", group: "Help & controls", words: "security privacy data protection", what: "Security explains how the app protects accounts and company records." },
    vendors: { label: "Vendor list", group: "Help & controls", roles: ["sales", "admin", "contractor", "customer", "worker"], words: "vendor list vendors subprocessors outside services suppliers reviews last checked due diligence", what: "Vendor list names every outside service that can touch company data, what it holds, when it is used and when the owner last checked it." },
    dependencies: { label: "Software and patch watch", group: "Help & controls", roles: ["sales", "admin", "contractor", "customer", "worker"], words: "software patch watch dependencies libraries versions licences vulnerabilities audit npm dependabot updates plan", what: "Software and patch watch lists the direct libraries this build uses, how known holes are watched for, the written patch plan and the owner checks on record." },
    trust: { label: "Trust page", group: "Help & controls", roles: ["sales", "admin", "contractor", "customer", "worker"], words: "trust page buyer questions security evidence data audit uptime export rules support", what: "Trust page answers the six buyer questions with links to the security page, data agreement, vendor list, data location note, status page and other evidence." },
    questionnaire: { label: "Security questionnaire", group: "Help & controls", roles: ["sales", "admin", "contractor", "customer", "worker"], words: "security questionnaire pack buyer questions vendor assessment evidence gaps csv", what: "Security questionnaire answers 100 buyer questions in 10 sections with evidence links and gaps named, and downloads as CSV or text." },
    "change-log": { label: "Change log", group: "Help & controls", roles: ["sales", "admin", "contractor", "customer", "worker"], words: "change log changes builds releases shipped what changed who asked went live audit history", what: "Change log lists every build in the app's release record, newest first, with what changed, who asked and the release date, and downloads as plain text." },
    contract: { label: "Contract", group: "Partners", words: "contract agreement sign terms", what: "Contract is the agreement for a partner or a job, ready to read and sign." },
    "contractor-agreement": { label: "Partner agreement", group: "Partners", words: "partner agreement contract terms insurance warranty", what: "Partner agreement is the contract between Tiger Striped and a partner: rates, insurance, warranty and disputes." },
    quotes: { label: "Quote requests", group: "Roofing", words: "quote requests quote desk leads", what: "Quote requests lists the quote requests waiting for the office to price and answer." },
    interview: { label: "Interview", group: "Roofing", words: "interview applicant hiring partner", what: "Interview is the hiring worksheet for a partner applicant: notes, trade and crew size." },
    insurance: { label: "Insurance jobs", group: "Roofing", aliasOf: "insurance-portal", words: "insurance jobs claims", what: "Insurance jobs lists the insurance claim jobs and their paperwork." },
    "escrow-register": { label: "Escrow portal", group: "Roofing", words: "escrow register holdback funds", what: "Escrow portal shows the money held for jobs, the releases and the holdback register." },
    escrow: { label: "Escrow portal", group: "Roofing", aliasOf: "escrow-register", words: "escrow register holdback funds", what: "Escrow portal shows the money held for jobs, the releases and the holdback register." },
    ballpark: { label: "Ballpark estimate", group: "Roofing", words: "ballpark estimate rough price range cost", what: "Ballpark estimate gives a quick price range before a measured quote." },
    booking: { label: "Book online", group: "Roofing", words: "book online booking appointment visit schedule time service address phone", what: "Book online lets a customer pick a service, address, phone, day and time. The request lands in the office quote inbox as a new lead." },
    "access-review": { label: "Access review", group: "Help & controls", words: "access review people screen permissions", what: "Access review shows who can open each screen and which role holds it." },
    "quote-view": { label: "Shared quote", group: "Roofing", words: "shared quote link customer quote view", what: "Shared quote is a quote opened from a link for a customer to read and accept." },
    "health-safety": { label: "Health & safety", group: "Help & controls", words: "health safety safety plan sign-off incident site rules", what: "Health & safety holds the site safety plans, daily sign-offs, incidents and emergency contacts." },
    "sales-customer": { label: "Customer book", group: "Roofing", aliasOf: "sales-customers", words: "customer book customers", what: "Customer book holds every customer with their address, jobs and contact history." },
    customer: { label: "Customer portal", group: "Your home", words: "customer portal homeowner welcome my job", what: "Customer portal is the homeowner's home base for their job, quote, crew and paperwork." },
    "customer-inside": { label: "How it works", group: "Your home", words: "how it works steps process homeowner guide", what: "How it works explains each step from quote to finished job for the homeowner." },
    "customer-stats": { label: "Stats & top 50", group: "Your home", words: "stats top 50 leaderboard ranking", what: "Stats & top 50 shows the community numbers and the top 50 list." },
    "customer-help": { label: "Ask Tiger Striped", group: "Your home", words: "help ask tiger striped chat support question", what: "Ask Tiger Striped is the homeowner's chat with the office, with Reno answering simple questions." },
    "customer-contracts": { label: "Your contracts", group: "Your home", words: "contracts signed agreement change order", what: "Your contracts holds every contract and signed change order for the homeowner's job." },
    "customer-estimates": { label: "Quote portal", group: "Your home", words: "quote portal estimates quotes price", what: "Quote portal holds every quote sent to the homeowner, ready to read and accept." },
    "customer-progress": { label: "Progress & photos", group: "Your home", words: "progress photos job updates pictures", what: "Progress & photos shows the stage of the job, the crew's daily photos and notes." },
    "customer-documents": { label: "Your documents", group: "Your home", words: "documents invoices warranty papers files", what: "Your documents holds contracts, invoices, warranty papers and filed reports for the homeowner." },
    "customer-disputes": { label: "Disputes & morale", group: "Your home", words: "dispute concern complaint morale issue", what: "Disputes & morale is the calm way to raise a concern about a job and see every reply." },
    "customer-auctions": { label: "Auction portal", group: "Your home", words: "auction portal bids partners board", what: "Auction portal shows the sealed-bid board for a job the homeowner has approved." },
    "customer-contractor": { label: "Your partner card", group: "Your home", words: "partner card crew contractor assigned", what: "Your partner card shows the crew assigned to the homeowner's job." },
    "customer-sales": { label: "Your Tiger Striped partner", group: "Your home", words: "sales partner contact representative", what: "Your Tiger Striped partner is the sales contact who looks after the homeowner's address." },
    "contractor-customer": { label: "Customer view", group: "Partners", words: "customer view details homeowner", what: "Customer view shows the customer details on a partner's job." },
    "job-chat": { label: "Job chat", group: "Roofing", words: "job chat messages crew customer thread", what: "Job chat keeps the messages about one job together for the crew and the office." },
    checkin: { label: "Site check-in", group: "Home", words: "check in checkin site arrival crew hours", what: "Site check-in records when a crew arrives on site and when it leaves." },
    premium: { label: "Tiger Premium", group: "Marketplace", roles: ["sales", "admin", "contractor", "worker", "customer"], words: "tiger premium membership store reviews checkout month quarter preset storefront renewal device badge", what: "Tiger Premium is the premium storefront for the Tiger Striped Store. It shows the Month preset and the Quarter preset, the free device in the Quarter preset, the premium checkout, your membership card with its renewal date, and the store reviews with filters." },
    "office-store": { label: "Office store admin", group: "Marketplace", roles: ["admin"], words: "office store admin tiger store catalogue stock orders credits gift cards restock", what: "Office store admin keeps Tiger Striped Store work in one screen: shelf counts, low stock, orders, the catalogue editor, and store credits and gift cards." },
    "premium-product": { label: "Tiger Premium product", group: "Marketplace", roles: ["sales", "admin", "contractor", "worker", "customer"], words: "tiger premium product page store item watch jewelry add to cart delivery", what: "A Tiger Premium product page shows one premium collection item in the premium look. Add the item to the cart and check out with your saved address." },
    product: { label: "Product details", group: "Marketplace", words: "product details item photo price size stock store", what: "Product details shows one Tiger Striped Store item with its photo, description, prices, stock, size picker and add to cart buttons." },
    "tiger-store-track": { label: "Store order tracking", group: "Marketplace", words: "store order tracking parcel delivery", what: "Store order tracking follows a Tiger Striped Store order from payment to delivery." },
    "gift-card": { label: "Gift card", group: "Marketplace", words: "gift card voucher balance redeem", what: "Gift card buys, checks or redeems a Tiger Striped gift card." },
    "tool-delivery": { label: "Tool Delivery Driver", group: "Marketplace", roles: ["sales", "admin", "contractor", "worker", "customer"], words: "tool delivery driver deliver tools to job courier semi truck cab rate per km calgary edmonton red deer lethbridge pickup dropoff 35 labour tiger fee 25 15 payout on completion partner deduction receipt payout report date filter driver filter driver totals work order csv pdf route preview map esri eta driver tracking trip vehicle location points km driven offline office map trip history saved trip route map check in geofence check-in stop alert stops esri world route pickup time route km pricing open saved route criminal record check drivers abstract screening subcontractor contract e-signature precise trip private office assigned driver watchdog 20 second still phone check-in rules outside geofence block override compact phone layout ownership check redacted summary", what: "Tool Delivery Driver is the tools-only delivery portal for every portal: request tool delivery, city cab-rate ceilings, driver hiring with criminal record and driver's abstract screening, independent contractor contracts and e-signed pickup and drop-off." }
  };

  function pageRouteOf(href) {
    const raw = String(href || "").trim();
    const hash = raw.indexOf("#/");
    const tail = hash >= 0 ? raw.slice(hash + 2) : raw.replace(/^#?\/?/, "");
    return tail.split("?")[0].split("/")[0];
  }

  function pageTitleOf(route) {
    return String(route || "")
      .split("-")
      .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ""))
      .join(" ");
  }

  function pagePathOf(page) {
    if (page.path) return page.path;
    if (page.inMenu) {
      const secondary = typeof SECONDARY_NAV !== "undefined" && SECONDARY_NAV && SECONDARY_NAV.has(page.key);
      return `Sidebar \u2192 ${secondary ? "More tools" : page.group || "More tools"} \u2192 ${page.label}`;
    }
    if (page.group === "Your home") return `Sidebar \u2192 Your home \u2192 ${page.label}`;
    return `${page.group || "More tools"} \u2192 ${page.label}`;
  }

  function pageList() {
    if (PAGE_LIST_CACHE) return PAGE_LIST_CACHE;
    const out = [];
    const seen = new Set();
    const add = (item, group, forcedRoute, inMenu = false) => {
      const keyRoute = item && item.key && typeof ROUTES !== "undefined" && ROUTES && ROUTES[item.key] ? item.key : "";
      const route = forcedRoute || keyRoute || pageRouteOf(item && (item.href || item.route));
      if (!route || seen.has(route)) return;
      seen.add(route);
      out.push({
        route,
        key: item.key || route,
        label: item.label || pageTitleOf(route),
        group: group || item.group || "More tools",
        href: item.href || `#/${route}`,
        inMenu: Boolean(inMenu),
        path: String(item.path || ""),
        roles: Array.isArray(item.roles) ? item.roles.slice() : null,
        adminOnly: Boolean(item.adminOnly),
        ownerOnly: Boolean(item.ownerOnly),
        aliasOf: item.aliasOf || "",
        words: String(item.words || ""),
        aliases: Array.isArray(item.aliases) ? item.aliases.slice() : [],
        what: String(item.what || "")
      });
    };
    const navReady = typeof NAV !== "undefined" && Array.isArray(NAV);
    if (navReady) {
      NAV.forEach((g) => (g.items || []).forEach((it) => add(it, g.label || "", "", true)));
    }
    /* Merge the extra screens. When the menu already has the page, the extra entry
       fills in the clearer name, the search words and any missing roles. */
    (Array.isArray(PAGE_EXTRAS) ? PAGE_EXTRAS : []).forEach((extra) => {
      const route = extra.route;
      const held = out.find((p) => p.route === route);
      if (held) {
        held.label = extra.label || held.label;
        held.group = extra.group || held.group;
        held.href = extra.href || held.href;
        if (extra.path && !held.inMenu) held.path = extra.path;
        if (extra.roles && !held.roles) held.roles = extra.roles.slice();
        held.adminOnly = Boolean(held.adminOnly || extra.adminOnly);
        held.words = [held.words, extra.words].filter(Boolean).join(" ");
        held.what = held.what || extra.what || "";
        held.aliases = [...new Set([...(held.aliases || []), ...(extra.aliases || []), ...(extra.label && extra.label !== held.label ? [extra.label] : [])])];
        return;
      }
      add(extra, extra.group || "More tools", route);
      const added = out[out.length - 1];
      if (added && added.route === route) {
        added.what = extra.what || "";
        added.words = extra.words || "";
        added.aliases = Array.isArray(extra.aliases) ? extra.aliases.slice() : [];
        added.path = extra.path || "";
      }
    });
    /* Every registered app route belongs in the shared list, even with no menu
       row. The metadata gives it a readable name; the route table proves it is a
       real screen. */
    const routesReady = typeof ROUTES !== "undefined" && ROUTES && typeof ROUTES === "object";
    if (routesReady) {
      Object.keys(ROUTES).forEach((route) => {
        if (seen.has(route)) return;
        const meta = PAGE_ROUTE_META[route] || {};
        const group = meta.group || "More tools";
        add({
          key: route,
          label: meta.label || pageTitleOf(route),
          group,
          href: `#/${route}`,
          path: meta.path || "",
          roles: meta.roles || null,
          adminOnly: meta.adminOnly,
          ownerOnly: meta.ownerOnly,
          aliasOf: meta.aliasOf || "",
          words: meta.words || "",
          what: meta.what || `${meta.label || pageTitleOf(route)} is a screen in Tiger Striped.`,
        }, group, route);
      });
    }
    /* The route role gate is the single source of truth for who can open a
       page. The menu's role hints only fill in before ROUTE_ROLES exists. */
    const roleMap = typeof ROUTE_ROLES !== "undefined" && ROUTE_ROLES ? ROUTE_ROLES : null;
    if (roleMap) {
      out.forEach((p) => {
        if (Array.isArray(roleMap[p.route])) p.roles = roleMap[p.route].slice();
      });
    }
    out.forEach((p) => { p.path = pagePathOf(p); });
    /* ROUTES and NAV are defined late in the bundle. Do not keep a half-built list. */
    if (navReady && routesReady) PAGE_LIST_CACHE = out;
    return out;
  }

  function pageEntry(route) {
    const key = pageRouteOf(route);
    if (!key) return null;
    return pageList().find((p) => p.route === key || p.key === key) || null;
  }

  /* The same page gate the app uses: a real registered route, an allowed screen
     role, and the role list for the person. Ask Reno, the menu, tours and the
     worker gate all call this one function. */
  function pageCanOpen(route, roleArg, stateArg) {
    const routeKey = pageRouteOf(route);
    if (!routeKey) return false;
    const s2 = stateArg || (typeof get === "function" ? get() : null);
    const role = String(roleArg || (s2 && s2.role) || "");
    if (!role) return false;
    if (typeof ROUTES !== "undefined" && (!ROUTES || !ROUTES[routeKey])) return false;
    const page = pageEntry(routeKey);
    if (!page) return false;
    if (typeof screenAllowed === "function" && s2 && !screenAllowed(routeKey, s2)) return false;
    if (page.ownerOnly) {
      if (typeof isAdminAccount === "function") {
        if (!isAdminAccount(s2)) return false;
      } else if (role !== "admin") return false;
    }
    if (page.adminOnly && role !== "admin") return false;
    if (!Array.isArray(page.roles)) return true;
    return page.roles.includes(role);
  }

  /* Pages a role may open, read from the same list and role gate as the app. */
