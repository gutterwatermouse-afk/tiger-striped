  // files/js/ui.js
  var runsList = (rows, opts = {}) => `<div class="receipt">${rows.map((x) => {
    const editable = opts.editable && x.key;
    const lf = editable ? `<span class="run-field"><input class="run-input" id="run-${esc(x.key)}" type="number" min="0" step="1" inputmode="numeric" value="${Math.round(Number(x.lf) || 0)}"${opts.wo ? ` data-wo="${esc(opts.wo)}"` : ""} aria-label="${esc(x.label)} in feet"> <span class="tiny dim">LF</span></span>` : x.lf ? `${numFmt(x.lf)} LF` : "\u2014";
    return `<div class="kv"><span class="k">${esc(x.label)} \xB7 ${esc(x.material)}<div class="tiny dim">${esc(x.rule)}</div></span><span class="v num">${lf} \u2192 ${numFmt(x.qty)} ${esc(x.unit)}</span></div>`;
  }).join("")}</div>`;
  /* The small copper TS mark used beside the menu, on the welcome and account
     screens, so every part of the app leads with the same monogram. */
  /* A standing note on the sign-in screens after someone has signed out here.
     It clears as soon as the account is signed in again. */
  var SIGNED_OUT_NOTE_KEY = "tsf-signed-out-note-v1";
  var signedOutNoteRemember = (who, why) => {
    try {
      localStorage.setItem(SIGNED_OUT_NOTE_KEY, JSON.stringify({ at: (/* @__PURE__ */ new Date()).toISOString(), who: String(who || "").trim(), why: String(why || "").trim() }));
    } catch (err) {
    }
  };
  var signedOutNoteForget = () => {
    try {
      localStorage.removeItem(SIGNED_OUT_NOTE_KEY);
    } catch (err) {
    }
  };
  var signedOutNotice = () => {
    let note = null;
    try {
      note = JSON.parse(localStorage.getItem(SIGNED_OUT_NOTE_KEY) || "null");
    } catch (err) {
      return "";
    }
    if (!note || !note.at) return "";
    const who = String(note.who || "").trim();
    const why = String(note.why || "").trim();
    return `<div class="note signed-out-note mb14" role="status" style="border-left:3px solid var(--tiger)">
      ${icon("logout")} <div><b>You are signed out${who ? ` of ${esc(who)}` : ""}.</b>
      ${why ? `${esc(why)} ` : ""}Your company records are safe on the server. Sign in again to pick up where you left off.</div>
    </div>`;
  };
  var tsMonogram = (size = "") => `<span class="brand-monogram${size === "lg" ? " brand-monogram-lg" : ""}" role="img" aria-label="Tiger Striped"><span aria-hidden="true">TS</span></span>`;
  /* The big crest: the copper TS in front of a ghosted tiger. The monogram is the
     mark, so the name is not printed underneath it. Used at the top of the
     welcome, trade portal and auction screens. */
  var tsCrest = (size = "md") => `<div class="ts-crest ts-crest-${size}">
  <img class="ts-crest-img" src="./icons/ts-crest.webp?v=ts3" alt="Tiger Striped" width="702" height="737" decoding="async" loading="lazy">
  <div class="ts-crest-word"><em>Alberta \xB7 sixteen trades</em></div>
</div>`;
  /* The sign-in banner: the copper TS in front of the ghost tiger on a shingle
     roof, with the tagline below it. Stands in for the small brand row on the
     sign-in screen. */
  var signinHero = () => `<div class="signin-hero">
  <img class="signin-hero-img" src="./icons/tiger-striped-signin.webp?v=ts4" alt="Tiger Striped" width="1200" height="648" decoding="async" loading="lazy">
  <div class="ts-crest-word"><em>Become a trades partner and bid</em></div>
</div>`;
  /* One picture per trade portal: a different tiger and trade scene behind the
     same TS mark, shown across the top of that trade's portal. */
  var TRADE_ART = {
    roofing: "roofing", rhino: "siding", honeybadger: "stone", solar: "solar",
    hvac: "hvac", electrical: "electrical", plumbing: "plumbing", steam: "steam",
    carpentry: "carpentry", drywall: "drywall", welding: "welding", windows: "windows",
    eavestrough: "eavestrough", painting: "painting", insulation: "insulation",
    concrete: "concrete",
  };
  /* The portal screens that are not a single trade but still deserve their own
     picture across the top: quoting, the books, partners and the customer side. */
  var PORTAL_ART = {
    "quote-portal": "portal-quote",
    "accounting-portal": "portal-accounting",
    partners: "portal-partners",
    "customer-welcome": "portal-welcome",
    "customer-auctions": "portal-auctions",
    "customer-contractor": "page-customer-contractor",
    "customer-estimates": "portal-estimates",
    "customer-progress": "portal-progress",
    "customer-documents": "page-customer-documents",
    "customer-contracts": "portal-contracts",
    "customer-inside": "page-customer-inside",
    "customer-help": "page-customer-help",
    "customer-stats": "page-customer-stats",
    "customer-disputes": "portal-disputes",
    "customer-sales": "page-customer-sales",
    "customer-3d": "portal-3d",
    quote: "page-quote",
  };
  /* The everyday work screens get a shorter banner, so the page itself still
     leads the eye. */
  var WORK_ART = {
    today: "page-today",
    inbox: "page-inbox",
    money: "page-money",
    monitor: "page-monitor",
    "work-orders": "page-work-orders",
    tradesbook: "page-tradesbook",
    messenger: "page-messenger",
  };
  /* tb911: the rest of the screens get a top photo like the sixteen trade
     portals. Pages with their own hero picture (market) or the big crest are
     handled outside this map; everything else falls back to the office photo. */
  var MORE_ART = {
    accounting: "page-accounting", payroll: "page-payroll", books: "page-books",
    receipts: "page-receipts", "escrow-register": "page-escrow-register", escrow: "page-escrow-register",
    "partner-receipts": "page-partner-receipts", "partner-money": "page-partner-money",
    "purchase-orders": "page-purchase-orders", "supplier-prices": "page-supplier-prices",
    ballpark: "page-ballpark", calculator: "page-calculator", pricing: "page-pricing",
    subscriptions: "page-subscriptions", "market-ledger": "page-market-ledger",
    "insurance-portal": "page-insurance-portal", insurance: "page-insurance-portal",
    booking: "page-booking", "saved-work-orders": "page-saved-work-orders", reno: "page-reno",
    crew: "page-crew", checkin: "page-checkin", "on-site": "page-on-site", job: "page-job",
    "job-chat": "page-job-chat", "jobs-in-progress": "page-jobs-in-progress", schedule: "page-schedule",
    dispatch: "page-dispatch", map: "page-map", "health-safety": "page-health-safety",
    incident: "page-incident", "tool-delivery": "page-tool-delivery",
    "roofing-documents": "page-roofing-documents",
    "sales-den": "page-sales", "sales-customers": "page-sales-customers",
    "sales-leaderboard": "page-sales-leaderboard", "make-the-sale": "page-make-the-sale",
    "customer-tickets": "page-customer-tickets", "customer-timeline": "page-customer-timeline",
    reviews: "page-reviews", "xp-leaderboard": "page-xp-leaderboard", olympics: "page-olympics",
    morning: "page-morning", "owner-dashboard": "page-owner-dashboard", insights: "page-finance",
    "whats-new": "page-whats-new", disputes: "page-disputes",
    contractors: "page-contractors", "contractor-applications": "page-contractor-applications",
    "contractor-apply": "page-contractor-apply", "driver-apply": "page-driver-apply",
    "main-partner": "page-partner", premium: "page-premium", advertising: "page-advertising", support: "page-support",
    "tiger-store": "page-store", "tiger-store-track": "page-tiger-store-track", "office-store": "page-office",
    "gift-card": "page-gift-card", catalogue: "page-catalogue", assets: "page-assets",
    "material-buyback": "page-material-buyback",
    roof3d: "page-tech", "data-tools": "page-data-tools", simulation: "page-simulation",
    "custom-fields": "page-custom-fields", "api-access": "page-api-access", cloud: "page-cloud",
    security: "page-security", audit: "page-audit", errors: "page-errors", status: "page-status",
    scan: "page-scan", location: "page-location", vendors: "page-dpa", trust: "page-security", questionnaire: "page-dpa", jobber: "page-jobber",
    "email-settings": "page-email-settings", setup: "page-setup", onboarding: "page-setup", help: "page-setup", roles: "page-roles", team: "page-team",
    "admin-edit": "page-admin-edit", approvals: "page-approvals", usage: "page-usage",
    privacy: "page-privacy", dpa: "page-dpa", erasure: "page-erasure", codes: "page-codes",
  };
  var pageArt = (nav) => {
    const slug = TRADE_ART[nav] || PORTAL_ART[nav] || WORK_ART[nav];
    if (!slug) return "";
    const short = Boolean(WORK_ART[nav]);
    return `<div class="trade-art${short ? " trade-art-app" : ""}"><img class="trade-art-img" src="./icons/${slug}.webp?v=pa18" alt="" width="1200" height="648" decoding="async" loading="lazy"></div>`;
  };
  var pageArtFallback = (nav) => {
    if (!nav || nav === "market" || nav === "tigers-pawn") return "";
    const slug = MORE_ART[nav];
    if (!slug) return "";
    return `<div class="trade-art"><img class="trade-art-img" src="./icons/${slug}.webp?v=pa18" alt="" width="1200" height="648" decoding="async" loading="lazy"></div>`;
  };
  /* A slim strip of the trade's picture across the top of an auction card, so a
     feed of jobs reads at a glance. */
  var cardArt = (trade) => {
    const slug = TRADE_ART[trade || "roofing"] || TRADE_ART.roofing;
    return `<div class="card-art"><img src="./icons/card-${slug}.webp?v=card9" alt="" width="900" height="272" loading="lazy" decoding="async"></div>`;
  };
  var installAppRow = () => `<div class="auth-install-row">
  <div><b>Use Tiger Striped like an app</b><div class="tiny dim">Home-screen icon, full screen and your jobs on hand.</div></div>
  <button class="btn ghost sm" type="button" data-action="install-app">${icon("download")}Install app</button>
</div>`;
  var trialBanner = () => {
    const partnerFee = typeof SUB_PER_SEAT === "number" ? SUB_PER_SEAT : 400;
    const salesFee = typeof SALES_SEAT === "number" ? SALES_SEAT : 400;
    const partnerTwo = typeof PARTNER_TWO_SEAT_FEE === "number" ? PARTNER_TWO_SEAT_FEE : 800;
    const partnerPackage = typeof PARTNER_PACKAGE_FEE === "number" ? PARTNER_PACKAGE_FEE : 2500;
    const salesTwo = typeof SALES_TWO_SEAT_FEE === "number" ? SALES_TWO_SEAT_FEE : 800;
    const salesPackage = typeof SALES_PACKAGE_FEE === "number" ? SALES_PACKAGE_FEE : 2500;
    return `<div class="card mb14" style="border-color:rgba(226,149,63,.42);background:linear-gradient(135deg,rgba(226,149,63,.14),rgba(226,149,63,.03))">
  <div class="between wrap" style="gap:12px">
    <div class="flex gap10" style="align-items:center">
      <span class="avatar tiger" style="flex:none">${icon("star")}</span>
      <div><div style="font-weight:680;font-size:17.4px">First 2 weeks free</div><div class="small muted">New partners and sales associates pay no fees for their first 14 days. After that, partner crew seats are 1 seat ${money(partnerFee)} a month (up to 4 workers), 2 seats ${money(partnerTwo)} (up to 8 workers), or the 3+ seat package at ${money(partnerPackage)} (12+ workers). Sales seats are 1 salesman ${money(salesFee)}, 2 salesmen ${money(salesTwo)}, and 3+ salesmen ${money(salesPackage)} a month as 3 seats. All plus 5% GST.</div></div>
    </div>
    <span class="badge tiger" style="white-space:nowrap">14 days free</span>
  </div>
</div>`;
  };
  var POST_SIGNUP_INSTALL_KEY = "tsf-post-signup-install";
  var markPostSignupInstall = () => {
    try {
      sessionStorage.setItem(POST_SIGNUP_INSTALL_KEY, "1");
    } catch {
    }
  };
  var consumePostSignupInstall = () => {
    try {
      const pending = sessionStorage.getItem(POST_SIGNUP_INSTALL_KEY) === "1";
      sessionStorage.removeItem(POST_SIGNUP_INSTALL_KEY);
      return pending;
    } catch {
      return false;
    }
  };
  var P = {
    home: '<path d="M3 10.6 12 3l9 7.6"/><path d="M5.4 9.4V21h13.2V9.4"/><path d="M9.6 21v-6h4.8v6"/>',
    wallet: '<rect x="3" y="5.5" width="18" height="14.5" rx="3.2"/><path d="M3 10.2h18"/><circle cx="17.2" cy="15.4" r="1.25"/>',
    activity: '<path d="M3 12.5h3.6L9 5.5l4.2 13L15.8 12H21"/>',
    transfer: '<path d="M3.6 8.4h13.2l-3.1-3.1"/><path d="M20.4 15.6H7.2l3.1 3.1"/>',
    bill: '<path d="M6 3h12v18l-3-1.8-3 1.8-3-1.8L6 21z"/><path d="M9.2 7.6h5.6M9.2 11.4h5.6M9.2 15.2h3.4"/>',
    send: '<path d="M21.5 2.5 10.8 13.2"/><path d="M21.5 2.5 15 21.5l-4.2-8.3-8.3-4.2z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>',
    "arrow-left": '<path d="M19 12H5"/><path d="m11 18-6-6 6-6"/>',
    phone: '<path d="M6.5 3.5h3l1.5 4-2 1.4a12.2 12.2 0 0 0 5.1 5.1l1.4-2 4 1.5v3a2 2 0 0 1-2.2 2A16.8 16.8 0 0 1 4.5 5.7a2 2 0 0 1 2-2.2z"/>',
    card: '<rect x="2.6" y="5" width="18.8" height="14" rx="3"/><path d="M2.6 10h18.8"/><path d="M6.4 14.8h3.2"/>',
    target: '<circle cx="12" cy="12" r="8.2"/><circle cx="12" cy="12" r="3.4"/><path d="M12 1.8v2.4M12 19.8v2.4M1.8 12h2.4M19.8 12h2.4"/>',
    file: '<path d="M14 3H7.4A2.4 2.4 0 0 0 5 5.4v13.2A2.4 2.4 0 0 0 7.4 21h9.2a2.4 2.4 0 0 0 2.4-2.4V8z"/><path d="M14 3v5h5"/><path d="M8.6 13h6.8M8.6 16.4h4.6"/>',
    pin: '<path d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11z"/><circle cx="12" cy="10" r="2.6"/>',
    roof: '<path d="M2 12 12 4l10 8"/><path d="M5 12v8.4h14V12"/><path d="M9.4 20.4v-5h5.2v5"/><path d="M8.4 8.6h2.2"/>',
    hammer: '<path d="M13.6 3.4 21 10.8l-2.8 2.8-7.4-7.4z"/><path d="M11 6.6 3.6 14l3.4 3.4 7.4-7.4"/><path d="M6.4 17.6 3.2 20.8"/>',
    gavel: '<path d="M3.4 21h9.2"/><path d="M6 16.6 12.8 9.8"/><path d="M9.4 4.4 16.2 11.2"/><path d="M14 2.8l3.4 3.4-2.4 2.4-3.4-3.4z"/><path d="M12.6 16.6l2.4-2.4"/>',
    chat: '<path d="M21 11.8a8.2 8.2 0 0 1-11.9 7.3L3.4 21l1.9-5.5A8.2 8.2 0 1 1 21 11.8z"/><path d="M8.6 11.8h.01M12 11.8h.01M15.4 11.8h.01"/>',
    shield: '<path d="M12 3.2 20 6v6c0 4.8-3.4 7.9-8 9-4.6-1.1-8-4.2-8-9V6z"/><path d="M8.8 12.2l2.2 2.2 4.2-4.4"/>',
    chart: '<path d="M4 20V10M9.4 20V4M14.8 20v-7.2M20.2 20V7.4"/><path d="M2 20h20"/>',
    bell: '<path d="M18.2 9.4a6.2 6.2 0 1 0-12.4 0c0 5.6-2.2 7-2.2 7h16.8s-2.2-1.4-2.2-7"/><path d="M10.2 20.4a2.1 2.1 0 0 0 3.6 0"/>',
    "bell-off": '<path d="M18.2 9.4a6.2 6.2 0 1 0-12.4 0c0 5.6-2.2 7-2.2 7h16.8s-2.2-1.4-2.2-7"/><path d="M10.2 20.4a2.1 2.1 0 0 0 3.6 0"/><path d="m3.6 3.6 16.8 16.8"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20.2 20.2 16 16"/>',
    user: '<circle cx="12" cy="8.2" r="3.7"/><path d="M4.8 21a7.2 7.2 0 0 1 14.4 0"/>',
    users: '<circle cx="9" cy="8.4" r="3.2"/><path d="M2.8 20a6.2 6.2 0 0 1 12.4 0"/><path d="M16.2 5.6a3.2 3.2 0 0 1 0 5.6M17.4 14.2A5 5 0 0 1 21.4 19"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M4 20h4l10.6-10.6a2.1 2.1 0 0 0-3-3L5 17z"/><path d="M13.4 5.4l5.2 5.2"/><path d="M4 20l4.2-1"/>',
    minus: '<path d="M5 12h14"/>',
    check: '<path d="M4 12.6 9.2 18 20 6.4"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    lock: '<rect x="4.2" y="10" width="15.6" height="11" rx="2.6"/><path d="M8.2 10V7.4a3.8 3.8 0 0 1 7.6 0V10"/>',
    bolt: '<path d="M13.4 2 4.6 13.6h5.8L9 22l8.8-11.6h-5.8z"/>',
    sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.6v2.6M12 18.8v2.6M2.6 12h2.6M18.8 12h2.6M5.4 5.4l1.8 1.8M16.8 16.8l1.8 1.8M18.6 5.4l-1.8 1.8M7.2 16.8l-1.8 1.8"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10.4h18"/>',
    clock: '<circle cx="12" cy="12" r="8.6"/><path d="M12 7.2V12l3.4 2"/>',
    "wifi-off": '<path d="M3 8.6a15.2 15.2 0 0 1 18 0M6 12.2a10.2 10.2 0 0 1 12 0M8.8 15.7a5.2 5.2 0 0 1 6.4 0"/><circle cx="12" cy="19" r="1"/><path d="m3.2 3.2 17.6 17.6"/>',
    alert: '<path d="M12 3 2.4 21h19.2z"/><path d="M12 9v5.2M12 17.4v.4"/>',
    logout: '<path d="M14.6 4H6.4A2.4 2.4 0 0 0 4 6.4v11.2A2.4 2.4 0 0 0 6.4 20h8.2"/><path d="M16.4 8.2 20.2 12l-3.8 3.8M9.6 12h10.4"/>',
    download: '<path d="M12 3v12"/><path d="m7.4 10.6 4.6 4.6 4.6-4.6"/><path d="M4 20h16"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    star: '<path d="m12 3.2 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.8l6.2-.9z"/>',
    settings: '<circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 1.56V21a2 2 0 1 1-4 0v-.06A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.56-1H3a2 2 0 1 1 0-4h.06A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6 1.7 1.7 0 0 0 10 3.04V3a2 2 0 1 1 4 0v.06A1.7 1.7 0 0 0 15 4.6a1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9c.13.62.66 1.06 1.29 1.06H21a2 2 0 1 1 0 4h-.06a1.7 1.7 0 0 0-1.56 1z"/>',
    eye: '<path d="M2.2 12S5.6 5.8 12 5.8 21.8 12 21.8 12 18.4 18.2 12 18.2 2.2 12 2.2 12z"/><circle cx="12" cy="12" r="3"/>',
    "eye-off": '<path d="M17.9 17.9A10.7 10.7 0 0 1 12 19.8C5.6 19.8 2.2 12 2.2 12a19.6 19.6 0 0 1 5.4-6.2M9.9 5.9A9.7 9.7 0 0 1 12 5.6c6.4 0 9.8 6.4 9.8 6.4a19.5 19.5 0 0 1-2.6 3.7M14.1 14.1a3 3 0 0 1-4.2-4.2"/><path d="M3 3l18 18"/>',
    camera: '<path d="M4.6 8.4h2.9l1.5-2.5h6l1.5 2.5h2.9a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4.6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z"/><circle cx="12" cy="14.2" r="3.4"/>',
    mic: '<rect x="9" y="2.8" width="6" height="11.6" rx="3"/><path d="M5.4 11.6a6.6 6.6 0 0 0 13.2 0M12 18.2V21M8.4 21h7.2"/>',
    inbox: '<path d="M3.4 13.6 4.8 5.4A2 2 0 0 1 6.8 3.8h10.4a2 2 0 0 1 2 1.6l1.4 8.2"/><path d="M3.4 13.6h4.4l1.2 2.6h6l1.2-2.6h4.4v4.8a2 2 0 0 1-2 2H5.4a2 2 0 0 1-2-2z"/>',
    broom: '<path d="M13.8 3.2 9.4 10.4"/><path d="M5.2 21c1.1-3.3 3.1-5.5 5.9-6.6l2.9 1.5c-.6 3-2.6 5-5.4 6.2z"/><path d="M9.4 10.4l2.9 1.5"/>',
    flame: '<path d="M12 2.6s4.6 3.5 4.6 8a4.6 4.6 0 0 1-9.2 0c0-1.6.7-2.9 1.6-4 .2 1.7 1 2.6 1.9 3 .5-2.3 1.1-4.6 1.1-7z"/><path d="M6.4 13.6A7.6 7.6 0 0 0 12 21.4a7.6 7.6 0 0 0 5.6-7.8"/>',
    spark: '<path d="M12 3.4l1.9 4.7 4.7 1.9-4.7 1.9L12 16.6l-1.9-4.7L5.4 10l4.7-1.9z"/><path d="M18.6 15.4l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
    cloud: '<path d="M7 18.4h10.2a4 4 0 0 0 .5-8 6.1 6.1 0 0 0-11.7 1.5A3.4 3.4 0 0 0 7 18.4z"/>',
    archive: '<rect x="3" y="4" width="18" height="4.4" rx="1.4"/><path d="M4.8 8.4V19a1.6 1.6 0 0 0 1.6 1.6h11.2a1.6 1.6 0 0 0 1.6-1.6V8.4"/><path d="M9.6 12.6h4.8"/>',
    truck: '<path d="M2.6 6.6h11.2v9.6H2.6z"/><path d="M13.8 9.4h4.1l3.5 3.4v3.4h-7.6z"/><circle cx="6.8" cy="17.6" r="1.9"/><circle cx="17.2" cy="17.6" r="1.9"/><path d="M13.8 12.6h7.4"/>'
  };
  var modeCard = () => `<div class="card mb18" id="app-mode">
  <div class="card-head"><h3>${icon("user")}How the app runs</h3><div class="right">${badge("100% manual", "tiger")}</div></div>
  <div class="small muted">Nothing happens on its own. No bids, no crew reports, no reviews, no auctions awarded, no invoices raised, no emails and no ticket steps unless a person does them. The app will sit exactly where you leave it.</div>
  <div class="tiny dim mt8">Applies to every portal \u2014 customer, contractor, sales associate and admin.</div>
</div>`;
  function icon(name, cls = "ic") {
    return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || P.activity}</svg>`;
  }
  var tradePortalNav = (current, counts = {}) => {
    const items = [
      { id: "roofing", label: "Roofing", href: "#/roofing", icon: "roof" },
      { id: "rhino", label: "Siding", href: "#/rhino", icon: "home" },
      { id: "honeybadger", label: "Stone", href: "#/honeybadger", icon: "hammer" },
      { id: "solar", label: "Solar", href: "#/solar", icon: "sun" },
      { id: "hvac", label: "HVAC", href: "#/hvac", icon: "bolt" },
      { id: "electrical", label: "Electrical", href: "#/electrical", icon: "bolt" },
      { id: "plumbing", label: "Plumbing", href: "#/plumbing", icon: "activity" },
      { id: "steam", label: "Steamfitting", href: "#/steam", icon: "settings" },
      { id: "carpentry", label: "Carpentry", href: "#/carpentry", icon: "hammer" },
      { id: "drywall", label: "Drywall", href: "#/drywall", icon: "card" },
      { id: "welding", label: "Welding", href: "#/welding", icon: "target" },
      { id: "windows", label: "Windows", href: "#/windows", icon: "home" },
      { id: "eavestrough", label: "Eavestrough", href: "#/eavestrough", icon: "roof" },
      { id: "painting", label: "Painting", href: "#/painting", icon: "card" },
      { id: "insulation", label: "Insulation", href: "#/insulation", icon: "bolt" },
      { id: "concrete", label: "Concrete", href: "#/concrete", icon: "hammer" }
    ];
    return `<div class="portal-switch">
    <span class="portal-switch-label">Trade portals</span>
    ${items.map((x) => `<a class="portal-chip${x.id === current ? " on" : ""}" href="${x.href}"${x.id === current ? ' aria-current="page"' : ""}>${icon(x.icon)}<span>${x.label}</span>${counts[x.id] === void 0 ? "" : `<span class="num">${Number(counts[x.id]) || 0}</span>`}</a>`).join("")}
  </div>`;
  };
  function badge(text, tone = "muted") {
    return `<span class="badge ${tone}">${esc(text)}</span>`;
  }
  /* A clear switch for a jobsite with no cell or data signal. It works on this
     phone only: everything stays in the saved copy and syncs when service is back. */
  var noServiceCardHtml = () => {
    if (typeof get !== "function") return "";
    const s2 = get();
    if (!canNoService(s2?.role)) return "";
    const on = noServiceOn();
    const back = typeof navigator !== "undefined" && navigator.onLine;
    return `<div class="card mb18 no-service-card" id="no-service-card">
      <div class="card-head"><h3>${icon("wifi-off")}No service at this jobsite?</h3><div class="right">${on ? badge("No service mode on", "warn") : badge("Off", "muted")}</div></div>
      <div class="small muted">${on ? `No service mode is on. Check in, add photos and notes as usual. Everything is saved on this phone. ${back ? "Cell or Wi-Fi is back now." : "When cell or Wi-Fi is back,"} Tap <b>Sync now</b> to send it to the office.` : `If this jobsite has no cell or data signal, turn on No service mode before you start. Check-in, photos, notes and logs save on this phone, then go to the office when you tap Sync now.`}</div>
      <div class="btn-row mt10">
        ${on ? `<button class="btn primary sm" type="button" data-action="no-service-sync">${icon("check")}Sync now</button>` : `<button class="btn primary sm" type="button" data-action="no-service-toggle">${icon("wifi-off")}Turn on No service mode</button>`}
        <span class="tiny dim" style="align-self:center">This switch is for this phone only. Open the job here once before you leave Wi-Fi or cell service.</span>
      </div>
    </div>`;
  };
  function stars(rating2) {
    const r = Number(rating2) || 0;
    let out = "";
    for (let i = 1; i <= 5; i++) {
      out += i <= Math.round(r) ? "\u2605" : '<span class="off">\u2605</span>';
    }
    return `<span class="stars" aria-label="${r} out of 5">${out}</span>`;
  }
  function rating(ratingValue) {
    return `<span class="rating">${stars(ratingValue)}<b class="num">${Number(ratingValue).toFixed(1)}</b></span>`;
  }
  function bar(value, max = 100, tone = "", large = false) {
    const w = Math.max(0, Math.min(100, Number(value) / Math.max(1, Number(max)) * 100));
    return `<div class="bar ${tone} ${large ? "lg" : ""}"><span style="width:${w.toFixed(1)}%"></span></div>`;
  }
  function chart(series, { tone = "", height = 104 } = {}) {
    if (!series || !series.length) return emptyState("No data yet", "Activity will appear here once there is something to show.");
    const max = Math.max(1, ...series.map((s2) => Number(s2.value) || 0));
    const cols = series.map(
      (s2) => `<div class="col" style="height:${Math.max(3, (Number(s2.value) || 0) / max * 100).toFixed(1)}%" title="${esc(s2.title || `${s2.label}: ${s2.value}`)}"></div>`
    ).join("");
    return `<div class="chart ${tone}" style="height:${height}px">${cols}</div><div class="chart-x"><span>${esc(series[0]?.label || "")}</span><span>${esc(series[series.length - 1]?.label || "")}</span></div>`;
  }
  function stat({ k, v, s: s2 = "", tone = "" }) {
    return `<div class="stat ${tone}"><div class="k">${esc(k)}</div><div class="v num">${v}</div>${s2 ? `<div class="s">${s2}</div>` : ""}</div>`;
  }
  function buttonChoices({ id, options: options2 = [], attrs = "", required = false, label = "", value = "" } = {}) {
    const rows = options2.map((o) => typeof o === "string" ? { value: o, label: o } : o);
    if (!rows.length) return "";
    const current = rows.some((o) => String(o.value) === String(value)) ? String(value) : String((rows.find((o) => o.selected) || rows[0]).value);
    const select = `<select id="${esc(id)}" class="choice-native" tabindex="-1" aria-hidden="true" ${required ? "required" : ""} ${attrs}>${rows.map((o) => `<option value="${esc(o.value)}" ${String(o.value) === current ? "selected" : ""}>${esc(o.label)}</option>`).join("")}</select>`;
    return `<div class="choice-select" data-choice-select>${select}
    <div class="choice-buttons" role="group" aria-label="${esc(label || id)}">${rows.map((o) => `<button type="button" class="choice-btn${String(o.value) === current ? " active" : ""}" data-choice-value="${esc(o.value)}">${esc(o.label)}</button>`).join("")}</div>
  </div>`;
  }
  var syncChoiceButtons = (root) => {
    const select = root && root.querySelector("select");
    if (!select) return;
    root.querySelectorAll("[data-choice-value]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-choice-value") === String(select.value));
    });
  };
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-choice-value]");
    if (!btn) return;
    const root = btn.closest("[data-choice-select]");
    const select = root && root.querySelector("select");
    if (!root || !select) return;
    e.preventDefault();
    const next = btn.getAttribute("data-choice-value");
    if (select.value === next) return;
    const strip = root.querySelector(".choice-buttons");
    const stripTop = strip ? strip.scrollTop : 0;
    const pageY = window.scrollY;
    select.value = next;
    syncChoiceButtons(root);
    select.dispatchEvent(new Event("change", { bubbles: true }));
    requestAnimationFrame(() => {
      if (Math.abs(window.scrollY - pageY) > 2) window.scrollTo({ top: pageY, behavior: "auto" });
      const fresh = document.getElementById(select.id)?.closest("[data-choice-select]")?.querySelector(".choice-buttons");
      if (fresh && stripTop) fresh.scrollTop = stripTop;
    });
  });
  document.addEventListener("change", (e) => {
    const root = e.target && e.target.closest ? e.target.closest("[data-choice-select]") : null;
    if (root) syncChoiceButtons(root);
  });
  document.addEventListener("click", (e) => {
    const btn = e.target && e.target.closest ? e.target.closest("[data-pw-toggle]") : null;
    if (!btn) return;
    e.preventDefault();
    const wrap = btn.closest(".pw-wrap");
    const input = wrap && wrap.querySelector("input");
    if (!input) return;
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    btn.setAttribute("aria-pressed", show ? "true" : "false");
    btn.setAttribute("aria-label", show ? "Hide password" : "See password");
    btn.innerHTML = `${icon(show ? "eye-off" : "eye")}<span>${show ? "Hide password" : "See password"}</span>`;
    try { input.focus({ preventScroll: true }); } catch { input.focus(); }
  });
  function field({ label, id, type = "text", value = "", placeholder = "", options: options2 = [], hint = "", min, max, step: step2, rows = 3, required = true, attrs = "", buttons = false, className = "" }) {
    const req = required ? "required" : "";
    let control;
    if (type === "select") {
      control = buttons ? buttonChoices({ id, options: options2, attrs, required, label, value }) : `<select id="${id}" ${req} ${attrs}>${options2.map((o) => typeof o === "string" ? `<option value="${esc(o)}">${esc(o)}</option>` : `<option value="${esc(o.value)}" ${o.selected || (value !== "" && String(o.value) === String(value)) ? "selected" : ""}>${esc(o.label)}</option>`).join("")}</select>`;
    } else if (type === "textarea") {
      control = `<textarea id="${id}" rows="${rows}" placeholder="${esc(placeholder)}" ${req} ${attrs}>${esc(value)}</textarea>`;
    } else {
      control = `<input id="${id}" type="${type}" value="${esc(value)}" placeholder="${esc(placeholder)}" ${min != null ? `min="${min}"` : ""} ${max != null ? `max="${max}"` : ""} ${step2 != null ? `step="${step2}"` : ""} ${req} ${attrs}>`;
    }
    if (type === "password") control = `<span class="pw-wrap">${control}<button type="button" class="pw-toggle" data-pw-toggle aria-label="See password" aria-pressed="false">${icon("eye")}<span>See password</span></button></span>`;
    return `<label class="field${className ? ` ${esc(className)}` : ""}" for="${id}"><span>${esc(label)}</span>${control}${hint ? `<em>${esc(hint)}</em>` : ""}</label>`;
  }
  /* One empty state for the whole app: a quiet icon, the reason, and the one
     useful way out. Existing callers can keep passing just a title and a line. */
  function emptyState(title, sub = "", opts = {}) {
    const button = opts.action
      ? `<button class="btn sm subtle mt12" type="button" data-action="${esc(opts.action)}">${esc(opts.label || "Get started")}</button>`
      : opts.href
        ? `<a class="btn sm subtle mt12" href="${esc(opts.href)}">${esc(opts.label || "Open")}</a>`
        : "";
    return `<div class="empty">
      <span class="empty-ico">${icon(opts.icon || "inbox")}</span>
      <b>${esc(title)}</b>${sub ? `<span class="empty-sub">${esc(sub)}</span>` : ""}${button}
    </div>`;
  }
  /* Errors say what happened, that the work is safe, and what to do next. */
  function errorState(title = "That didn\u2019t work", sub = "Nothing was changed. Try again.", opts = {}) {
    const buttons = [
      opts.action ? `<button class="btn sm primary" type="button" data-action="${esc(opts.action)}">${esc(opts.label || "Try again")}</button>` : "",
      opts.href ? `<a class="btn sm ghost" href="${esc(opts.href)}">${esc(opts.hrefLabel || "Go back")}</a>` : ""
    ].filter(Boolean).join("");
    return `<div class="state-card state-error" role="alert">
      <span class="empty-ico">${icon(opts.icon || "alert")}</span>
      <b>${esc(title)}</b>
      <span class="state-sub">${esc(sub)}</span>
      ${buttons ? `<div class="btn-row">${buttons}</div>` : ""}
    </div>`;
  }
  /* ---- form field errors ------------------------------------------------
     The browser still checks every field; this paints the result under the
     field, in the app's own voice, instead of a bubble that vanishes and looks
     nothing like the page. One message per field, cleared the moment the value
     is fixed, and the first bad field is brought into view on a submit. */
  var invalidPaintedAt = 0;
  function fieldErrorNode(control) {
    const holder = control && control.closest ? control.closest(".field") : null;
    if (!holder) return null;
    let node = holder.querySelector(".field-error");
    if (!node) {
      node = document.createElement("span");
      node.className = "field-error";
      node.setAttribute("role", "alert");
      holder.appendChild(node);
    }
    return node;
  }
  function fieldLabel(control) {
    const holder = control && control.closest ? control.closest(".field") : null;
    const label = holder ? holder.firstElementChild : null;
    if (!label || label.tagName !== "SPAN" || label.classList.contains("field-error")) return "";
    return String(label.textContent || "").replace(/\s*\*$/, "").trim();
  }
  function fieldMessage(control) {
    const v = control.validity || {};
    const name = fieldLabel(control) || "This field";
    if (v.valueMissing) return control.tagName === "SELECT" ? `Choose ${name.toLowerCase()}.` : `${name} is needed.`;
    if (v.typeMismatch) {
      if (control.type === "email") return "That does not look like an email address.";
      if (control.type === "url") return "That does not look like a web address.";
      return "Check the format of this field.";
    }
    if (v.patternMismatch) return control.title || "That does not match the format this field needs.";
    if (v.tooShort) return `Use at least ${control.minLength} characters.`;
    if (v.tooLong) return `Use ${control.maxLength} characters or fewer.`;
    if (v.rangeUnderflow) return "That is below the smallest value allowed.";
    if (v.rangeOverflow) return "That is above the largest value allowed.";
    if (v.stepMismatch) return "That is not one of the allowed steps.";
    if (v.badInput) return "That is not a number this field can read.";
    return control.validationMessage || "Check this field.";
  }
  function markField(control, message) {
    const node = fieldErrorNode(control);
    const holder = control.closest ? control.closest(".field") : null;
    if (holder) holder.classList.add("invalid");
    control.setAttribute("aria-invalid", "true");
    if (node) node.textContent = message || fieldMessage(control);
  }
  function clearField(control) {
    const holder = control.closest ? control.closest(".field") : null;
    if (holder) {
      holder.classList.remove("invalid");
      const node = holder.querySelector(".field-error");
      if (node) node.remove();
    }
    control.removeAttribute("aria-invalid");
  }
  document.addEventListener("invalid", (event) => {
    const control = event.target;
    if (!control || !control.closest || !control.closest("form")) return;
    /* Suppresses the browser's own tooltip: the message is drawn under the field. */
    event.preventDefault();
    markField(control);
    const now = Date.now();
    const first = now - invalidPaintedAt > 80;
    invalidPaintedAt = now;
    if (!first) return;
    try {
      control.focus({ preventScroll: true });
    } catch (err) {
      control.focus();
    }
    requestAnimationFrame(() => {
      if (!control.isConnected) return;
      if (document.activeElement !== control) {
        try {
          control.focus({ preventScroll: true });
        } catch (err) {
        }
      }
      try {
        control.scrollIntoView({ block: "nearest", inline: "nearest" });
      } catch (err) {
      }
    });
  }, true);
  ["input", "change"].forEach((type) => {
    document.addEventListener(type, (event) => {
      const control = event.target;
      if (!control || !control.closest || !control.closest(".field.invalid")) return;
      if (!control.validity || control.validity.valid) clearField(control);
    }, true);
  });
  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (!form || !form.querySelectorAll) return;
    form.querySelectorAll("[aria-invalid='true']").forEach((control) => clearField(control));
  }, true);
  var fieldBusy = () => {
    const el = document.activeElement;
    return Boolean(el && /^(SELECT|INPUT|TEXTAREA)$/.test(el.tagName));
  };
  /* Phones expose a tiny vibration motor through the browser. It is optional:
     desktop browsers and iPhones simply do not have it, so every call is
     guarded and nothing depends on the pattern actually running. */
  var hapticsSupported = () => typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
  var hapticsOn = (s2 = null) => {
    if (!hapticsSupported()) return false;
    const state = s2 || (typeof get === "function" ? get() : null);
    return state?.preferences?.haptics !== false;
  };
  /* Three strengths for that motor: a short tick, the everyday buzz, or a firmer
     one for a noisy site. The setting scales every pattern rather than switching
     it, so a warning is still longer than a tap at any strength. A success has
     its own longer pattern, so a yes is felt before the toast is read. */
  var HAPTIC_LEVELS = { light: 0.55, standard: 1, strong: 1.75 };
  var hapticStrength = (s2 = null) => {
    const state = s2 || (typeof get === "function" ? get() : null);
    const value = String(state?.preferences?.hapticStrength || "");
    return HAPTIC_LEVELS[value] ? value : "standard";
  };
  /* A success is tied to the action that earned it. The screen can redraw and
     ask for the same success again, but the phone should feel it only once.
     runHandler marks the start of every new action. */
  var hapticAction = 0;
  var successHapticAction = -1;
  var beginHapticAction = () => {
    hapticAction += 1;
  };
  var haptic = (pattern = "tap") => {
    if (!hapticsOn()) return false;
    if (pattern === "success") {
      if (successHapticAction === hapticAction) return false;
      successHapticAction = hapticAction;
    }
    const patterns = { tap: [16], soft: [8], ok: [14, 28, 14], success: [12, 30, 12, 30, 26], warn: [18, 45, 18], bad: [30, 40, 30, 40, 30] };
    const value = Array.isArray(pattern) ? pattern : patterns[pattern] || patterns.tap;
    const setting = HAPTIC_LEVELS[hapticStrength()];
    /* A warning is a safety signal: at the light setting it is never quieter
       than standard, so it is still noticed on a loud site. */
    const scale = pattern === "warn" || pattern === "bad" ? Math.max(1, setting) : setting;
    const shaped = value.map((ms) => Math.max(1, Math.round(Number(ms) * scale)));
    try {
      return navigator.vibrate(shaped);
    } catch {
      return false;
    }
  };
  function toast(title, sub = "", tone = "ok") {
    if (tone === "bad") haptic("bad");
    else if (tone === "warn") haptic("warn");
    const root = document.getElementById("toasts");
    if (!root) return;
    const show2 = () => {
      const current = document.getElementById("toasts");
      if (!current) return;
      const el = document.createElement("div");
      el.className = `toast ${tone}`;
      el.setAttribute("role", tone === "warn" || tone === "bad" ? "alert" : "status");
      el.setAttribute("aria-live", tone === "warn" || tone === "bad" ? "assertive" : "polite");
      el.innerHTML = `<div><span class="tt">${esc(title)}</span>${sub ? `<span class="ts">${esc(sub)}</span>` : ""}</div>`;
      current.appendChild(el);
      setTimeout(() => {
        el.style.transition = "opacity .25s ease, transform .25s ease";
        el.style.opacity = "0";
        el.style.transform = "translateY(6px)";
        setTimeout(() => el.remove(), 260);
      }, 4400);
    };
    if (fieldBusy()) setTimeout(show2, 1200);
    else show2();
  }
  function toastProgress(title, sub = "") {
    const noop = { update() {
    }, done() {
    } };
    if (typeof document === "undefined") return noop;
    const root = document.getElementById("toasts");
    if (!root) return noop;
    const el = document.createElement("div");
    el.className = "toast info progress-toast";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    el.innerHTML = `<div><span class="tt">${esc(title)}</span><span class="ts"></span><span class="progress-track"><i></i></span></div>`;
    root.appendChild(el);
    const line2 = el.querySelector(".ts");
    const setText = (text) => {
      if (line2) line2.textContent = text || "";
    };
    setText(sub);
    return {
      update(nextTitle, nextSub) {
        if (!el.isConnected) return;
        const heading2 = el.querySelector(".tt");
        if (heading2 && nextTitle) heading2.textContent = nextTitle;
        if (nextSub != null) setText(nextSub);
      },
      done() {
        el.style.transition = "opacity .2s ease, transform .2s ease";
        el.style.opacity = "0";
        el.style.transform = "translateY(6px)";
        setTimeout(() => el.remove(), 220);
      }
    };
  }
  function toastUndo(title, onUndo, sub = "") {
    const root = document.getElementById("toasts");
    if (!root) return;
    const el = document.createElement("div");
    el.className = "toast ok undo-toast";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    el.innerHTML = `<div><span class="tt">${esc(title)}</span>${sub ? `<span class="ts">${esc(sub)}</span>` : ""}</div><button type="button" class="undo-btn">Undo</button>`;
    root.appendChild(el);
    let done = false;
    const close = () => {
      if (done) return;
      done = true;
      el.style.transition = "opacity .2s ease, transform .2s ease";
      el.style.opacity = "0";
      el.style.transform = "translateY(6px)";
      setTimeout(() => el.remove(), 220);
    };
    el.querySelector(".undo-btn").addEventListener("click", () => {
      if (done) return;
      close();
      onUndo();
    });
    setTimeout(close, 7e3);
  }
  var modalScrollLock = null;
  var lockModalScroll = () => {
    if (modalScrollLock) return;
    const scrollbar = Math.max(0, window.innerWidth - document.documentElement.clientWidth);
    modalScrollLock = { paddingRight: document.body.style.paddingRight };
    document.body.dataset.modalPad = document.body.style.paddingRight || "";
    document.body.classList.add("modal-open");
    if (scrollbar > 0) document.body.style.paddingRight = `${scrollbar}px`;
  };
  var unlockModalScroll = () => {
    const previous = modalScrollLock && typeof modalScrollLock.paddingRight === "string" ? modalScrollLock.paddingRight : document.body.dataset.modalPad || "";
    document.body.classList.remove("modal-open");
    document.body.style.paddingRight = previous;
    modalScrollLock = null;
    if (document.body.dataset.modalPad) delete document.body.dataset.modalPad;
  };
  function syncPageScrollLock() {
    const root = document.getElementById("modal-root");
    const open = Boolean(root && root.querySelector(".modal"));
    if (!open) unlockModalScroll();
  }
  function openModal({ title, subtitle = "", body = "", submitLabel = "Confirm", action = "", danger = false, wide = false, hideCancel = false }) {
    const root = document.getElementById("modal-root");
    lockModalScroll();
    root.innerHTML = `<div class="modal-backdrop">
    <div class="modal ${wide ? "wide" : ""}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="modal-head">
        <div><h3>${esc(title)}</h3>${subtitle ? `<p class="muted small">${esc(subtitle)}</p>` : ""}</div>
        <button class="icon-btn" type="button" data-modal-close aria-label="Close">${icon("x")}</button>
      </div>
      <form data-action="${esc(action)}" data-modal-form>
        <div class="modal-body">${body}</div>
        <div class="modal-foot">
          ${hideCancel ? "" : '<button type="button" class="btn ghost" data-modal-close>Cancel</button>'}
          ${action ? `<button type="submit" class="btn ${danger ? "danger" : "primary"}">${esc(submitLabel)}</button>` : ""}
        </div>
      </form>
    </div>
  </div>`;
    root.querySelector(".modal-backdrop").addEventListener("click", (e) => {
      if (e.target.classList.contains("modal-backdrop") || e.target.closest("[data-modal-close]")) closeModal();
    });
    root.querySelector(".modal").addEventListener("focusin", (e) => {
      if (!e.target.matches("select,input,textarea")) return;
      requestAnimationFrame(() => {
        const r = e.target.getBoundingClientRect();
        if (r.top < 0 || r.bottom > window.innerHeight) e.target.scrollIntoView({ block: "nearest", inline: "nearest" });
      });
    });
    const first3 = root.querySelector('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]),textarea') || root.querySelector("select");
    const coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    const farDown = first3 && first3.getBoundingClientRect().top > window.innerHeight * 0.66;
    if (first3 && !farDown && !(first3.tagName === "SELECT" && coarse)) {
      setTimeout(() => {
        /* If the user (or a fast fill) already moved focus to another field in
           this dialog, do not pull focus back to the first field. */
        const active = document.activeElement;
        if (active && active !== first3 && root.contains(active) && active.matches("select,input,textarea")) return;
        try {
          first3.focus({ preventScroll: true });
        } catch {
          first3.focus();
        }
        const dialog = root.querySelector(".modal");
        if (dialog) dialog.scrollTop = 0;
      }, 40);
    }
  }
  function closeModal() {
    const root = document.getElementById("modal-root");
    if (root) root.innerHTML = "";
    unlockModalScroll();
  }
  function download(name, text, type = "text/plain") {
    const blob = new Blob([text], { type: `${type};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  function downloadDataUrl(name, dataUrl) {
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  var val = (id) => String(document.getElementById(id)?.value ?? "").trim();
  var numVal = (id) => Number(document.getElementById(id)?.value ?? 0) || 0;
  var checked = (id) => Boolean(document.getElementById(id)?.checked);
  function kv(k, v) {
    return `<div class="kv"><span class="k">${esc(k)}</span><span class="v">${v}</span></div>`;
  }
  var phoneDeck = (items = [], hint = "Swipe for the next one", hintTail = "tap a card to select") => {
    const cards = items.filter(Boolean);
    if (!cards.length) return "";
    return `<div class="phone-deck">
    <div class="deck-rail">
      ${cards.map((it) => {
      const tag = it.action || it.attrs ? "button" : "a";
      const attrs = tag === "button" ? `type="button"${it.action ? ` data-action="${it.action}"` : ""}${it.action && it.id ? ` data-id="${it.id}"` : ""}${it.attrs ? ` ${it.attrs}` : ""}` : `href="${it.href || "#"}"`;
      return `<${tag} class="deck-card${it.compact ? " deck-compact" : ""}" data-deck-card ${attrs}>
        ${it.image ? `<div class="deck-photo"><img src="${it.image}" alt="" loading="lazy" decoding="async"></div>` : ""}
        <div class="deck-in">
          ${it.tags ? `<div class="deck-tags">${it.tags}</div>` : ""}
          <div class="deck-addr">${it.title || ""}</div>
          ${it.sub ? `<div class="deck-city">${it.sub}</div>` : ""}
          <div class="deck-price">
            <div>${it.value ? `<div class="v">${it.value}</div>` : ""}${it.valueKey ? `<div class="k">${it.valueKey}</div>` : ""}</div>
            ${it.meta ? `<div style="text-align:right"><div class="k">${it.metaKey || ""}</div><div style="font-size:13px;font-weight:650">${it.meta}</div></div>` : ""}
          </div>
          ${Array.isArray(it.lines) && it.lines.length ? `<div class="deck-lines">${it.lines.map(([k, v, cls]) => `<div class="deck-line${cls ? ` ${cls}` : ""}"><span class="k">${k}</span><span class="v">${v}</span></div>`).join("")}</div>` : ""}
          ${it.cta ? `<div class="deck-cta"><span class="btn primary">${it.cta}</span></div>` : ""}
        </div>
      </${tag}>`;
    }).join("")}
    </div>
    <div class="deck-hint">${hint}${hintTail ? ` \xB7 ${hintTail}` : ""}</div>
  </div>`;
  };
  var deckPick = (deck, card, scroll) => {
    if (!deck || !card) return;
    deck.querySelectorAll("[data-deck-card]").forEach((c) => c.classList.toggle("sel", c === card));
    deck.dataset.selected = card.dataset.id || "";
    if (scroll && card.scrollIntoView) {
      try {
        card.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
      } catch (e) {
      }
    }
  };
  var deckNearest = (rail) => {
    const deck = rail.closest(".phone-deck");
    if (!deck) return;
    const mid = rail.scrollLeft + rail.clientWidth / 2;
    let best = null;
    let dist = Infinity;
    rail.querySelectorAll("[data-deck-card]").forEach((c) => {
      const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid);
      if (d < dist) {
        dist = d;
        best = c;
      }
    });
    if (best) deckPick(deck, best);
  };
  document.addEventListener("click", (e) => {
    const card = e.target.closest && e.target.closest("[data-deck-card]");
    if (!card) return;
    const deck = card.closest(".phone-deck");
    if (!deck) return;
    if (e.target.closest(".deck-cta")) return;
    if (card.classList.contains("sel")) return;
    /* A card that carries its own action (open a listing, a job, a quote) must
       answer the first press. Select it and let the press reach the action. */
    if (card.dataset.action) {
      deckPick(deck, card, false);
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    deckPick(deck, card, true);
  }, true);
  document.addEventListener("scroll", (e) => {
    const rail = e.target.closest && e.target.closest(".deck-rail");
    if (!rail) return;
    clearTimeout(rail._deckT);
    rail._deckT = setTimeout(() => deckNearest(rail), 90);
  }, true);


  /* ---- profile pictures: one square photo per person, kept with the workspace ---- */
  var PROFILE_PHOTO_MAX = 512;
  var photoStore = () => {
    const s2 = get();
    if (!s2.photos || typeof s2.photos !== "object") s2.photos = {};
    return s2.photos;
  };
  var photoKey = (name) => String(name || "").trim().toLowerCase();
  var photoFor = (name) => {
    const key = photoKey(name);
    return key ? photoStore()[key] || "" : "";
  };
  var setProfilePhoto = (name, dataUrl) => {
    const key = photoKey(name);
    if (!key) return false;
    const photos = photoStore();
    if (dataUrl) photos[key] = dataUrl;
    else delete photos[key];
    save();
    return true;
  };
  var photoInitials = (name) => String(name || "?").split(/\s+/).map((w) => w[0] || "").join("").slice(0, 2).toUpperCase();
  /* One shrink for every picture a phone sends. The long edge is 1800 pixels and
     the file is pushed under 540 KB by steps, so a 5 MB phone picture arrives
     small enough to upload on a weak signal and still opens sharp in a closeup. */
  var PHOTO_UPLOAD_MAX_EDGE = 1800;
  var PHOTO_UPLOAD_MAX_BYTES = 54e4;
  var photoBytesOf = (data) => Math.round(String(data || "").length * 0.75);
  var shrinkCanvasPhoto = (canvas, maxBytes = PHOTO_UPLOAD_MAX_BYTES) => {
    let quality = 0.82;
    let data = canvas.toDataURL("image/jpeg", quality);
    while (photoBytesOf(data) > maxBytes && quality > 0.42) {
      quality = Math.round((quality - 0.1) * 100) / 100;
      data = canvas.toDataURL("image/jpeg", quality);
    }
    let shrinkBy = 0.85;
    while (photoBytesOf(data) > maxBytes && shrinkBy > 0.3) {
      const small = document.createElement("canvas");
      small.width = Math.max(1, Math.round(canvas.width * shrinkBy));
      small.height = Math.max(1, Math.round(canvas.height * shrinkBy));
      const ctx = small.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(canvas, 0, 0, small.width, small.height);
      data = small.toDataURL("image/jpeg", Math.max(0.5, quality));
      shrinkBy *= 0.85;
    }
    return data;
  };
  var shrinkPhotoFile = (file, { maxEdge = PHOTO_UPLOAD_MAX_EDGE, maxBytes = PHOTO_UPLOAD_MAX_BYTES } = {}) =>
    new Promise((resolve) => {
      if (!file || !String(file.type || "").startsWith("image/")) return resolve("");
      const reader = new FileReader();
      reader.onerror = () => resolve("");
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => resolve("");
        img.onload = () => {
          try {
            const w = img.width || 1;
            const h = img.height || 1;
            const scale = Math.min(1, maxEdge / Math.max(w, h));
            const canvas = document.createElement("canvas");
            canvas.width = Math.max(1, Math.round(w * scale));
            canvas.height = Math.max(1, Math.round(h * scale));
            const ctx = canvas.getContext("2d");
            ctx.imageSmoothingQuality = "high";
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(shrinkCanvasPhoto(canvas, maxBytes));
          } catch (err) {
            resolve("");
          }
        };
        img.src = String(reader.result || "");
      };
      reader.readAsDataURL(file);
    });
  var readProfilePhoto = (file) => new Promise((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve("");
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve("");
      img.onload = () => {
        try {
          const w = img.width || 1;
          const h = img.height || 1;
          const side = Math.min(w, h);
          const size = Math.max(1, Math.min(PROFILE_PHOTO_MAX, side));
          const canvas = document.createElement("canvas");
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext("2d");
          ctx.imageSmoothingQuality = "high";
          ctx.drawImage(img, (w - side) / 2, (h - side) / 2, side, side, 0, 0, size, size);
          let data = canvas.toDataURL("image/jpeg", 0.86);
          if (data.length * 0.75 > 160000) data = canvas.toDataURL("image/jpeg", 0.72);
          resolve(data);
        } catch (err) {
          resolve("");
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
  /* Wherever a person's face belongs: the photo if they have one, their initials if not. */
  var photoPickerHtml = (name, role, { big = false, label = "Add your photo" } = {}) => {
    const src = photoFor(name);
    return `<div class="photo-picker">
    <span class="avatar ${esc(role || "sales")}${big ? " big" : ""}${src ? " has-photo" : ""}" aria-hidden="true">${src ? `<img src="${esc(src)}" alt="" loading="lazy" decoding="async">` : esc(photoInitials(name))}</span>
    <div class="photo-picker-acts">
      <label class="btn xs ghost photo-pick">${icon("camera")}${src ? "Change photo" : label}<input type="file" accept="image/*" hidden data-profile-photo="${esc(name)}"></label>
      ${src ? `<button type="button" class="btn xs subtle" data-profile-photo-clear="${esc(name)}">Remove</button>` : ""}
    </div>
  </div>`;
  };
  document.addEventListener("change", async (e) => {
    const input = e.target.closest("[data-profile-photo]");
    if (!input) return;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    const data = await readProfilePhoto(file);
    if (!data) return toast("Picture not added", "That file could not be read. Try a JPEG or a PNG.", "warn");
    setProfilePhoto(input.getAttribute("data-profile-photo"), data);
    toast("Photo saved", "Your face is on TradeSbook and on your card.", "ok");
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  }, true);
  document.addEventListener("click", (e) => {
    const clear = e.target.closest("[data-profile-photo-clear]");
    if (!clear) return;
    setProfilePhoto(clear.getAttribute("data-profile-photo-clear"), "");
    toast("Photo removed", "Back to your initials.", "info");
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  }, true);
  /* The same job appears in more than one portal. This strip links the copies
     together, and it only offers pages the current role may actually open. */
  var sameRecordLinks = (w, { skipJob = false, skipProgress = false, skipContracts = false, skipDocuments = false, bare = false } = {}) => {
    if (!w || !w.id) return "";
    const s2 = get();
    const id = esc(w.id);
    const jobId = esc(w.woId || w.id);
    const links = [];
    if (s2.role === "customer") {
      if (!skipProgress) links.push(["Job progress", `#/customer-progress/${jobId}`, "camera"]);
      if (!skipContracts) links.push(["Your contracts", `#/customer-contracts/${jobId}`, "file"]);
      if (!skipDocuments) links.push(["Your documents", `#/customer-documents/${jobId}`, "bill"]);
    } else if (s2.role === "contractor") {
      if (typeof jobIsMine === "function" && jobIsMine(w)) {
        if (!skipJob) links.push(["The job", `#/job/${id}`, "hammer"]);
        links.push(["Customer card", `#/contractor-customer/${id}`, "user"]);
        links.push(["Agreement", `#/contractor-agreement/${id}`, "file"]);
        links.push(["Your payments", "#/partner-money", "card"]);
      }
    } else if (s2.role === "sales" || s2.role === "admin") {
      if (!skipJob) links.push(["The job", `#/job/${id}`, "hammer"]);
      const quote = (s2.roofing.quotes || []).find((q) => q.workOrderId === w.id || q.id === w.quoteId);
      if (quote) links.push(["Customer quote", `#/quote-view/${esc(quote.id)}`, "file"]);
      links.push(["Customer contract", `#/customer-contracts/${id}`, "file"]);
      if (!skipProgress) links.push(["Customer progress", `#/customer-progress/${id}`, "camera"]);
      if (!skipDocuments) links.push(["Customer documents", `#/customer-documents/${id}`, "bill"]);
      if (w.auction?.winnerId || w.contractorContract) links.push(["Partner agreement", `#/contractor-agreement/${id}`, "file"]);
      links.push(["Documents & invoices", "#/roofing-documents", "bill"]);
      if (w.quoteId) links.push(["Quote portal", "#/quote-portal", "send"]);
    }
    if (!links.length) return "";
    const row = `<div class="btn-row">${links.map(([label, href, ic]) => `<a class="btn xs ghost" href="${href}">${icon(ic)}${esc(label)}</a>`).join("")}</div>`;
    if (bare) return row;
    return `<div class="card"><div class="card-head"><h3>${icon("file")}This job in the other portals</h3></div>${row}</div>`;
  };
