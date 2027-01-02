  // files/js/state.js
  var KEY = "tsf-viking-demo-v1";
  var SUB_PER_SEAT = 400;
  var SALES_SEAT = 400;
  var PARTNER_TWO_SEAT_FEE = 800;
  var PARTNER_PACKAGE_FEE = 2500;
  var SALES_TWO_SEAT_FEE = 800;
  var SALES_PACKAGE_FEE = 2500;
  var MAIN_PARTNER_FEE = 2500;
  var OUTSIDE_PARTNER_FEE = MAIN_PARTNER_FEE;
  var GST_RATE = 0.05;
  var MAIN_PARTNERS_PER_TRADE = 2;
  var OWNER_EMAIL = "gutterwatermouse@gmail.com";
  var OWNER_NAME = "Owner";
  /* The address the public sign-in page shows for the owner. It is an example,
     not the company's login, so opening the page never puts the owner's own
     inbox on screen. */
  /* The owner's own name, if they have put one in. Contracts, the books and the
     morning dashboard read this instead of a name that shipped with the app. */
  var ownerDisplayName = () => {
    const st = typeof get === "function" ? get() : null;
    const raw = String(st?.ownerName || st?.profile?.name || "").trim();
    if (!raw || /^owner$/i.test(raw) || /^company owner$/i.test(raw)) return "";
    return raw;
  };
  var ownerShort = () => ownerDisplayName() || "the owner";
  var ownerSigner = () => ownerDisplayName() || "Tiger Striped office";
  /* The company's CRA registration number is the owner's to supply. It prints on
     invoices and receipts only once it is set in Company details. */
  var companyGstNo = () => {
    const st = typeof get === "function" ? get() : null;
    return String(st?.profile?.gstNo || "").trim();
  };
  var ADMIN_EPOCH = "2026-11-16-owner-1";
  var SALES_TEAM = [];
  /* One seat rule for every screen, invoice and agreement: a partner crew of up
     to 4 workers is 1 seat at $400; up to 8 workers is 2 seats at $800; a crew
     over 8 sits on the 3+ seat package at $2,500, built for 12+ workers. */
  var partnerSeatPlanFor = (c) => {
    const workers = Math.max(0, Math.round(Number(c && c.crew) || 0));
    if (workers <= 4) return { workers, seats: 1, fee: SUB_PER_SEAT, tier: "1 seat", range: "up to 4 workers" };
    if (workers <= 8) return { workers, seats: 2, fee: PARTNER_TWO_SEAT_FEE, tier: "2 seats", range: "up to 8 workers" };
    return { workers, seats: 3, fee: PARTNER_PACKAGE_FEE, tier: "3+ seats", range: "12+ workers" };
  };
  var seatCountForContractor = (c) => partnerSeatPlanFor(c).seats;
  var partnerSubscriptionFee = (c) => partnerSeatPlanFor(c).fee;
  var partnerSeatPlanText = (c) => {
    const p = partnerSeatPlanFor(c);
    return `${p.tier} \xB7 ${p.range} \xB7 $${numFmt(p.fee)}/mo`;
  };
  /* Sales follow the same ladder by head count: 1 salesman = 1 seat at $400;
     2 salesmen = 2 seats at $800; 3+ salesmen = 3 seats at $2,500. */
  var salesTeamPlanFor = (count) => {
    const n = Math.max(0, Math.round(Number(count) || 0));
    if (n <= 0) return { count: 0, seats: 0, fee: 0, tier: "No seats", range: "no salesmen" };
    if (n === 1) return { count: 1, seats: 1, fee: SALES_SEAT, tier: "1 seat", range: "1 salesman" };
    if (n === 2) return { count: 2, seats: 2, fee: SALES_TWO_SEAT_FEE, tier: "2 seats", range: "2 salesmen" };
    return { count: n, seats: 3, fee: SALES_PACKAGE_FEE, tier: "3+ seats", range: "3+ salesmen" };
  };
  var seatCountForSales = (count) => salesTeamPlanFor(count).seats;
  var salesSubscriptionFee = (count) => salesTeamPlanFor(count).fee;
  var salesSeatPlanText = (count) => {
    const p = salesTeamPlanFor(count);
    return `${p.tier} \xB7 ${p.range} \xB7 $${numFmt(p.fee)}/mo`;
  };
  var mainPartnerActive = (c) => Boolean(c?.mainPartner?.active);
  var partnerMonthlyFee = (c) => mainPartnerActive(c) ? MAIN_PARTNER_FEE : partnerSubscriptionFee(c);
  var monthKey = (d = /* @__PURE__ */ new Date()) => isoDate(d).slice(0, 7);
  var seatMonthLabel = (d = /* @__PURE__ */ new Date()) => d.toLocaleString("en-CA", { month: "long", timeZone: "America/Edmonton" });
  var seatIsPaid = (c) => Boolean(c) && String(c.seatPaidMonth || "") === monthKey();
  var FREE_TRIAL_DAYS = 14;
  /* Annual billing: pay for this many months and get 12. */
  var ANNUAL_BILLING_MONTHS = 10;
  var ZERO_STATE_EPOCH = "2026-11-21-zero-4";
  var trialEndsAt = (account) => {
    const start = account?.trialStartedAt || account?.joined || account?.created;
    if (!start) return null;
    const t = new Date(start).getTime();
    if (!Number.isFinite(t)) return null;
    return new Date(t + FREE_TRIAL_DAYS * 864e5).toISOString();
  };
  var trialActive = (account) => {
    const end = trialEndsAt(account);
    return Boolean(end && Date.now() < new Date(end).getTime());
  };
  var DEFAULT_BID_FEE = 8.5;
  var BID_FEE_EPOCH = "8.50-1";
  var BID_FEE_TIERS = [
    { id: "standard", label: "Standard bid", minutes: 0, fee: 8.5 }
  ];
  var BUNDLES_PER_SQUARE = 3;
  var squaresFor = (bundles) => Math.max(1, Math.round((Number(bundles) || 0) / BUNDLES_PER_SQUARE));
  var PITCH_BASE = 4;
  var PITCH_RATE_STEP = 0.04;
  var pitchMultiplier = (pitch) => 1 + Math.max(0, clamp(Math.round(Number(pitch) || 6), 2, 12) - PITCH_BASE) * PITCH_RATE_STEP;
  var pitchPremiumPct = (pitch) => Math.round((pitchMultiplier(pitch) - 1) * 100);
  var effectiveRate = (rate, pitch) => round2((Number(rate) || 0) * pitchMultiplier(pitch));
  var pitchEstimate = (bundles, rate, pitch) => round2(squaresFor(bundles) * (Number(rate) || 0) * pitchMultiplier(pitch));
  /* Updated 2026 Alberta market pricing. Benchmark: Calgary typical 2026
     architectural shingle roof, $14,936 for a 20-square roof at 6/12
     (QuoteSaver, Sep 2026). Each city or town is adjusted from that benchmark
     for local labour and travel. rate is the base price
     per square at 4/12 before the pitch premium; avg, low and high are the
     resulting typical 20-square house prices at 6/12. */
  var ALBERTA_ROOF_PRICES = [
    { city: "Airdrie", rate: 598, avg: 12917, low: 11109, high: 14725, note: "Calgary metro" },
    { city: "Athabasca", rate: 617, avg: 13327, low: 11461, high: 15193, note: "Northeast Alberta" },
    { city: "Banff", rate: 720, avg: 15552, low: 13375, high: 17729, note: "Rocky Mountain foothills" },
    { city: "Barrhead", rate: 604, avg: 13046, low: 11220, high: 14872, note: "North-central Alberta" },
    { city: "Bashaw", rate: 547, avg: 11815, low: 10161, high: 13469, note: "Central Alberta" },
    { city: "Bassano", rate: 547, avg: 11815, low: 10161, high: 13469, note: "Southern Alberta" },
    { city: "Beaumont", rate: 598, avg: 12917, low: 11109, high: 14725, note: "Edmonton metro" },
    { city: "Beaverlodge", rate: 624, avg: 13478, low: 11591, high: 15365, note: "Peace Country" },
    { city: "Bentley", rate: 559, avg: 12074, low: 10384, high: 13764, note: "Central Alberta" },
    { city: "Black Diamond", rate: 585, avg: 12636, low: 10867, high: 14405, note: "Calgary metro" },
    { city: "Blackfalds", rate: 579, avg: 12506, low: 10755, high: 14257, note: "Central Alberta" },
    { city: "Bon Accord", rate: 585, avg: 12636, low: 10867, high: 14405, note: "Edmonton metro" },
    { city: "Bonnyville", rate: 617, avg: 13327, low: 11461, high: 15193, note: "Northeast Alberta" },
    { city: "Bow Island", rate: 527, avg: 11383, low: 9789, high: 12977, note: "Southern Alberta" },
    { city: "Bowden", rate: 566, avg: 12226, low: 10514, high: 13938, note: "Central Alberta" },
    { city: "Brooks", rate: 553, avg: 11945, low: 10273, high: 13617, note: "Southern Alberta" },
    { city: "Bruderheim", rate: 585, avg: 12636, low: 10867, high: 14405, note: "Edmonton metro" },
    { city: "Calgary", rate: 643, avg: 13889, low: 11945, high: 15833, note: "Hail belt \xB7 Class 4 common" },
    { city: "Calmar", rate: 585, avg: 12636, low: 10867, high: 14405, note: "Edmonton metro" },
    { city: "Camrose", rate: 566, avg: 12226, low: 10514, high: 13938, note: "Central Alberta" },
    { city: "Canmore", rate: 695, avg: 15012, low: 12910, high: 17114, note: "Rocky Mountain foothills" },
    { city: "Cardston", rate: 527, avg: 11383, low: 9789, high: 12977, note: "Southern Alberta" },
    { city: "Carmangay", rate: 553, avg: 11945, low: 10273, high: 13617, note: "Southern Alberta" },
    { city: "Carstairs", rate: 598, avg: 12917, low: 11109, high: 14725, note: "Calgary metro" },
    { city: "Castor", rate: 534, avg: 11534, low: 9919, high: 13149, note: "Central Alberta" },
    { city: "Chestermere", rate: 604, avg: 13046, low: 11220, high: 14872, note: "Calgary metro" },
    { city: "Claresholm", rate: 547, avg: 11815, low: 10161, high: 13469, note: "Southern Alberta" },
    { city: "Coaldale", rate: 553, avg: 11945, low: 10273, high: 13617, note: "Southern Alberta" },
    { city: "Coalhurst", rate: 553, avg: 11945, low: 10273, high: 13617, note: "Southern Alberta" },
    { city: "Cochrane", rate: 611, avg: 13198, low: 11350, high: 15046, note: "Calgary metro" },
    { city: "Cold Lake", rate: 630, avg: 13608, low: 11703, high: 15513, note: "Northeast Alberta" },
    { city: "Consort", rate: 527, avg: 11383, low: 9789, high: 12977, note: "Central Alberta" },
    { city: "Coronation", rate: 527, avg: 11383, low: 9789, high: 12977, note: "Central Alberta" },
    { city: "Crossfield", rate: 604, avg: 13046, low: 11220, high: 14872, note: "Calgary metro" },
    { city: "Crowsnest Pass", rate: 553, avg: 11945, low: 10273, high: 13617, note: "Southern Alberta" },
    { city: "Daysland", rate: 547, avg: 11815, low: 10161, high: 13469, note: "Central Alberta" },
    { city: "Delburne", rate: 559, avg: 12074, low: 10384, high: 13764, note: "Central Alberta" },
    { city: "Devon", rate: 598, avg: 12917, low: 11109, high: 14725, note: "Edmonton metro" },
    { city: "Diamond Valley", rate: 585, avg: 12636, low: 10867, high: 14405, note: "Calgary metro" },
    { city: "Didsbury", rate: 572, avg: 12355, low: 10625, high: 14085, note: "Calgary metro" },
    { city: "Drayton Valley", rate: 579, avg: 12506, low: 10755, high: 14257, note: "Rocky Mountain foothills" },
    { city: "Drumheller", rate: 553, avg: 11945, low: 10273, high: 13617, note: "Southern Alberta" },
    { city: "Eckville", rate: 553, avg: 11945, low: 10273, high: 13617, note: "Central Alberta" },
    { city: "Edmonton", rate: 618, avg: 13349, low: 11480, high: 15218, note: "Lower labour than Calgary" },
    { city: "Edson", rate: 592, avg: 12787, low: 10997, high: 14577, note: "Rocky Mountain foothills" },
    { city: "Elk Point", rate: 598, avg: 12917, low: 11109, high: 14725, note: "Northeast Alberta" },
    { city: "Fairview", rate: 630, avg: 13608, low: 11703, high: 15513, note: "Peace Country" },
    { city: "Falher", rate: 624, avg: 13478, low: 11591, high: 15365, note: "Peace Country" },
    { city: "Fort Macleod", rate: 540, avg: 11664, low: 10031, high: 13297, note: "Southern Alberta" },
    { city: "Fort McMurray", rate: 637, avg: 13759, low: 11833, high: 15685, note: "Oil sands region" },
    { city: "Fort Saskatchewan", rate: 604, avg: 13046, low: 11220, high: 14872, note: "Edmonton metro" },
    { city: "Fox Creek", rate: 630, avg: 13608, low: 11703, high: 15513, note: "Rocky Mountain foothills" },
    { city: "Gibbons", rate: 585, avg: 12636, low: 10867, high: 14405, note: "Edmonton metro" },
    { city: "Grande Cache", rate: 604, avg: 13046, low: 11220, high: 14872, note: "Rocky Mountain foothills" },
    { city: "Grande Prairie", rate: 630, avg: 13608, low: 11703, high: 15513, note: "Peace Country" },
    { city: "Grimshaw", rate: 637, avg: 13759, low: 11833, high: 15685, note: "Peace Country" },
    { city: "Hanna", rate: 540, avg: 11664, low: 10031, high: 13297, note: "Southern Alberta" },
    { city: "Hardisty", rate: 540, avg: 11664, low: 10031, high: 13297, note: "Central Alberta" },
    { city: "High Level", rate: 669, avg: 14450, low: 12427, high: 16473, note: "Peace Country" },
    { city: "High Prairie", rate: 630, avg: 13608, low: 11703, high: 15513, note: "Peace Country" },
    { city: "High River", rate: 604, avg: 13046, low: 11220, high: 14872, note: "Calgary metro" },
    { city: "Hinton", rate: 598, avg: 12917, low: 11109, high: 14725, note: "Rocky Mountain foothills" },
    { city: "Innisfail", rate: 566, avg: 12226, low: 10514, high: 13938, note: "Central Alberta" },
    { city: "Irricana", rate: 585, avg: 12636, low: 10867, high: 14405, note: "Calgary metro" },
    { city: "Jasper", rate: 720, avg: 15552, low: 13375, high: 17729, note: "Rocky Mountain foothills" },
    { city: "Killam", rate: 540, avg: 11664, low: 10031, high: 13297, note: "Central Alberta" },
    { city: "Lac La Biche", rate: 630, avg: 13608, low: 11703, high: 15513, note: "Northeast Alberta" },
    { city: "Lacombe", rate: 572, avg: 12355, low: 10625, high: 14085, note: "Central Alberta" },
    { city: "Lamont", rate: 572, avg: 12355, low: 10625, high: 14085, note: "Edmonton metro" },
    { city: "Leduc", rate: 598, avg: 12917, low: 11109, high: 14725, note: "Edmonton metro" },
    { city: "Legal", rate: 585, avg: 12636, low: 10867, high: 14405, note: "Edmonton metro" },
    { city: "Lethbridge", rate: 559, avg: 12074, low: 10384, high: 13764, note: "Southern Alberta" },
    { city: "Lloydminster", rate: 617, avg: 13327, low: 11461, high: 15193, note: "Northeast Alberta" },
    { city: "Magrath", rate: 527, avg: 11383, low: 9789, high: 12977, note: "Southern Alberta" },
    { city: "Manning", rate: 630, avg: 13608, low: 11703, high: 15513, note: "Peace Country" },
    { city: "Mayerthorpe", rate: 585, avg: 12636, low: 10867, high: 14405, note: "Rocky Mountain foothills" },
    { city: "McLennan", rate: 617, avg: 13327, low: 11461, high: 15193, note: "Peace Country" },
    { city: "Medicine Hat", rate: 553, avg: 11945, low: 10273, high: 13617, note: "Southern Alberta" },
    { city: "Milk River", rate: 521, avg: 11254, low: 9678, high: 12830, note: "Southern Alberta" },
    { city: "Millet", rate: 585, avg: 12636, low: 10867, high: 14405, note: "Edmonton metro" },
    { city: "Morinville", rate: 592, avg: 12787, low: 10997, high: 14577, note: "Edmonton metro" },
    { city: "Mundare", rate: 592, avg: 12787, low: 10997, high: 14577, note: "East-central Alberta" },
    { city: "Nanton", rate: 559, avg: 12074, low: 10384, high: 13764, note: "Southern Alberta" },
    { city: "Nobleford", rate: 547, avg: 11815, low: 10161, high: 13469, note: "Southern Alberta" },
    { city: "Okotoks", rate: 604, avg: 13046, low: 11220, high: 14872, note: "Calgary metro" },
    { city: "Olds", rate: 572, avg: 12355, low: 10625, high: 14085, note: "Calgary metro" },
    { city: "Onoway", rate: 572, avg: 12355, low: 10625, high: 14085, note: "Edmonton metro" },
    { city: "Oyen", rate: 527, avg: 11383, low: 9789, high: 12977, note: "Southern Alberta" },
    { city: "Peace River", rate: 643, avg: 13889, low: 11945, high: 15833, note: "Peace Country" },
    { city: "Penhold", rate: 572, avg: 12355, low: 10625, high: 14085, note: "Central Alberta" },
    { city: "Picture Butte", rate: 547, avg: 11815, low: 10161, high: 13469, note: "Southern Alberta" },
    { city: "Pincher Creek", rate: 540, avg: 11664, low: 10031, high: 13297, note: "Southern Alberta" },
    { city: "Ponoka", rate: 559, avg: 12074, low: 10384, high: 13764, note: "Central Alberta" },
    { city: "Provost", rate: 547, avg: 11815, low: 10161, high: 13469, note: "Central Alberta" },
    { city: "Rainbow Lake", rate: 675, avg: 14580, low: 12539, high: 16621, note: "Peace Country" },
    { city: "Raymond", rate: 527, avg: 11383, low: 9789, high: 12977, note: "Southern Alberta" },
    { city: "Red Deer", rate: 579, avg: 12506, low: 10755, high: 14257, note: "Central Alberta" },
    { city: "Redcliff", rate: 553, avg: 11945, low: 10273, high: 13617, note: "Southern Alberta" },
    { city: "Redwater", rate: 579, avg: 12506, low: 10755, high: 14257, note: "Edmonton metro" },
    { city: "Rimbey", rate: 559, avg: 12074, low: 10384, high: 13764, note: "Central Alberta" },
    { city: "Rocky Mountain House", rate: 572, avg: 12355, low: 10625, high: 14085, note: "Rocky Mountain foothills" },
    { city: "Sedgewick", rate: 540, avg: 11664, low: 10031, high: 13297, note: "Central Alberta" },
    { city: "Sexsmith", rate: 630, avg: 13608, low: 11703, high: 15513, note: "Peace Country" },
    { city: "Sherwood Park", rate: 604, avg: 13046, low: 11220, high: 14872, note: "Edmonton metro" },
    { city: "Slave Lake", rate: 630, avg: 13608, low: 11703, high: 15513, note: "Northeast Alberta" },
    { city: "Smoky Lake", rate: 598, avg: 12917, low: 11109, high: 14725, note: "Northeast Alberta" },
    { city: "Spirit River", rate: 624, avg: 13478, low: 11591, high: 15365, note: "Peace Country" },
    { city: "Spruce Grove", rate: 598, avg: 12917, low: 11109, high: 14725, note: "Edmonton metro" },
    { city: "St. Albert", rate: 604, avg: 13046, low: 11220, high: 14872, note: "Edmonton metro" },
    { city: "St. Paul", rate: 604, avg: 13046, low: 11220, high: 14872, note: "Northeast Alberta" },
    { city: "Stavely", rate: 553, avg: 11945, low: 10273, high: 13617, note: "Southern Alberta" },
    { city: "Stettler", rate: 553, avg: 11945, low: 10273, high: 13617, note: "Central Alberta" },
    { city: "Stony Plain", rate: 592, avg: 12787, low: 10997, high: 14577, note: "Edmonton metro" },
    { city: "Strathmore", rate: 604, avg: 13046, low: 11220, high: 14872, note: "Calgary metro" },
    { city: "Sundre", rate: 566, avg: 12226, low: 10514, high: 13938, note: "Central Alberta" },
    { city: "Swan Hills", rate: 598, avg: 12917, low: 11109, high: 14725, note: "Rocky Mountain foothills" },
    { city: "Sylvan Lake", rate: 572, avg: 12355, low: 10625, high: 14085, note: "Central Alberta" },
    { city: "Taber", rate: 540, avg: 11664, low: 10031, high: 13297, note: "Southern Alberta" },
    { city: "Thorsby", rate: 579, avg: 12506, low: 10755, high: 14257, note: "Edmonton metro" },
    { city: "Three Hills", rate: 553, avg: 11945, low: 10273, high: 13617, note: "Central Alberta" },
    { city: "Tofield", rate: 585, avg: 12636, low: 10867, high: 14405, note: "Northeast Alberta" },
    { city: "Trochu", rate: 553, avg: 11945, low: 10273, high: 13617, note: "Central Alberta" },
    { city: "Turner Valley", rate: 585, avg: 12636, low: 10867, high: 14405, note: "Calgary metro" },
    { city: "Two Hills", rate: 592, avg: 12787, low: 10997, high: 14577, note: "Northeast Alberta" },
    { city: "Valleyview", rate: 617, avg: 13327, low: 11461, high: 15193, note: "Rocky Mountain foothills" },
    { city: "Vauxhall", rate: 521, avg: 11254, low: 9678, high: 12830, note: "Southern Alberta" },
    { city: "Vegreville", rate: 592, avg: 12787, low: 10997, high: 14577, note: "East-central Alberta" },
    { city: "Vermilion", rate: 604, avg: 13046, low: 11220, high: 14872, note: "Northeast Alberta" },
    { city: "Viking", rate: 592, avg: 12787, low: 10997, high: 14577, note: "Northeast Alberta" },
    { city: "Vulcan", rate: 553, avg: 11945, low: 10273, high: 13617, note: "Southern Alberta" },
    { city: "Wabamun", rate: 579, avg: 12506, low: 10755, high: 14257, note: "Edmonton metro" },
    { city: "Wainwright", rate: 611, avg: 13198, low: 11350, high: 15046, note: "Northeast Alberta" },
    { city: "Warburg", rate: 572, avg: 12355, low: 10625, high: 14085, note: "Edmonton metro" },
    { city: "Wembley", rate: 630, avg: 13608, low: 11703, high: 15513, note: "Peace Country" },
    { city: "Westlock", rate: 604, avg: 13046, low: 11220, high: 14872, note: "North-central Alberta" },
    { city: "Wetaskiwin", rate: 572, avg: 12355, low: 10625, high: 14085, note: "Central Alberta" },
    { city: "Whitecourt", rate: 604, avg: 13046, low: 11220, high: 14872, note: "Rocky Mountain foothills" },
    { city: "Willingdon", rate: 592, avg: 12787, low: 10997, high: 14577, note: "Northeast Alberta" },
    { city: "Willow Valley", rate: 630, avg: 13608, low: 11703, high: 15513, note: "Peace Country" },
    { city: "Wimborne", rate: 559, avg: 12074, low: 10384, high: 13764, note: "Central Alberta" },
    { city: "Winfield", rate: 566, avg: 12226, low: 10514, high: 13938, note: "Central Alberta" },
    { city: "Woking", rate: 624, avg: 13478, low: 11591, high: 15365, note: "Peace Country" }
  ];
  var ARCH_RATE_MIN = Math.min(...ALBERTA_ROOF_PRICES.map((r) => r.rate));
  var ARCH_RATE_MAX = Math.max(...ALBERTA_ROOF_PRICES.map((r) => r.rate));
  var ALBERTA_PLACES = [
    ["Airdrie", 51.29, -114.01, "city"],
    ["Beaumont", 53.35, -113.42, "city"],
    ["Brooks", 50.56, -111.9, "city"],
    ["Calgary", 51.05, -114.07, "city"],
    ["Camrose", 53.02, -112.83, "city"],
    ["Chestermere", 51.05, -113.82, "city"],
    ["Cold Lake", 54.46, -110.18, "city"],
    ["Edmonton", 53.55, -113.49, "city"],
    ["Fort McMurray", 56.73, -111.38, "city"],
    ["Fort Saskatchewan", 53.71, -113.21, "city"],
    ["Grande Prairie", 55.17, -118.8, "city"],
    ["Lacombe", 52.47, -113.74, "city"],
    ["Leduc", 53.26, -113.55, "city"],
    ["Lethbridge", 49.69, -112.84, "city"],
    ["Lloydminster", 53.28, -110, "city"],
    ["Medicine Hat", 50.04, -110.68, "city"],
    ["Red Deer", 52.27, -113.81, "city"],
    ["Spruce Grove", 53.55, -113.9, "city"],
    ["St. Albert", 53.63, -113.63, "city"],
    ["Wetaskiwin", 52.97, -113.38, "city"],
    ["Athabasca", 54.72, -113.29, "town"],
    ["Banff", 51.18, -115.57, "town"],
    ["Barrhead", 54.12, -114.4, "town"],
    ["Bashaw", 52.58, -112.97, "town"],
    ["Bassano", 50.79, -112.47, "town"],
    ["Black Diamond", 50.7, -114.24, "town"],
    ["Blackfalds", 52.38, -113.79, "town"],
    ["Bonnyville", 54.27, -110.74, "town"],
    ["Bow Island", 49.87, -111.37, "town"],
    ["Bruderheim", 53.8, -112.93, "town"],
    ["Canmore", 51.09, -115.36, "town"],
    ["Cardston", 49.2, -113.3, "town"],
    ["Carstairs", 51.53, -114.1, "town"],
    ["Castor", 52.22, -111.9, "town"],
    ["Claresholm", 50.02, -113.58, "town"],
    ["Coaldale", 49.72, -112.62, "town"],
    ["Cochrane", 51.19, -114.47, "town"],
    ["Consort", 52.01, -110.77, "town"],
    ["Coronation", 52.1, -111.45, "town"],
    ["Crossfield", 51.43, -114.03, "town"],
    ["Crowsnest Pass", 49.62, -114.43, "town"],
    ["Daysland", 52.87, -112.27, "town"],
    ["Devon", 53.36, -113.73, "town"],
    ["Didsbury", 51.66, -114.13, "town"],
    ["Drayton Valley", 53.22, -114.98, "town"],
    ["Drumheller", 51.46, -112.71, "town"],
    ["Eckville", 52.36, -114.36, "town"],
    ["Edson", 53.58, -116.44, "town"],
    ["Elk Point", 53.9, -110.9, "town"],
    ["Fairview", 56.07, -118.39, "town"],
    ["Fort Macleod", 49.72, -113.4, "town"],
    ["Fox Creek", 54.4, -116.8, "town"],
    ["Gibbons", 53.83, -113.32, "town"],
    ["Grande Cache", 53.89, -119.12, "town"],
    ["Grimshaw", 56.19, -117.61, "town"],
    ["Hanna", 51.64, -111.93, "town"],
    ["Hardisty", 52.68, -111.3, "town"],
    ["High Level", 58.52, -117.14, "town"],
    ["High Prairie", 55.43, -116.49, "town"],
    ["High River", 50.58, -113.87, "town"],
    ["Hinton", 53.41, -117.56, "town"],
    ["Innisfail", 52.03, -113.95, "town"],
    ["Jasper", 52.87, -118.08, "town"],
    ["Killam", 52.79, -111.85, "town"],
    ["Lamont", 53.76, -112.78, "town"],
    ["Legal", 54, -113.59, "town"],
    ["Magrath", 49.42, -112.87, "town"],
    ["Manning", 56.92, -117.63, "town"],
    ["Mayerthorpe", 53.95, -115.14, "town"],
    ["Milk River", 49.15, -112.09, "town"],
    ["Morinville", 53.8, -113.65, "town"],
    ["Mundare", 53.59, -112.34, "town"],
    ["Nanton", 50.35, -113.77, "town"],
    ["Okotoks", 50.73, -113.98, "town"],
    ["Olds", 51.79, -114.11, "town"],
    ["Onoway", 53.7, -114.2, "town"],
    ["Oyen", 51.35, -110.47, "town"],
    ["Peace River", 56.23, -117.29, "town"],
    ["Penhold", 52.13, -113.87, "town"],
    ["Picture Butte", 49.88, -112.78, "town"],
    ["Pincher Creek", 49.49, -113.95, "town"],
    ["Ponoka", 52.68, -113.58, "town"],
    ["Provost", 52.35, -110.26, "town"],
    ["Raymond", 49.46, -112.66, "town"],
    ["Redcliff", 50.08, -110.79, "town"],
    ["Redwater", 53.95, -113.11, "town"],
    ["Rimbey", 52.64, -114.24, "town"],
    ["Rocky Mountain House", 52.38, -114.92, "town"],
    ["Sedgewick", 52.77, -111.7, "town"],
    ["Slave Lake", 55.28, -114.77, "town"],
    ["Smoky Lake", 54.12, -112.47, "town"],
    ["St. Paul", 53.99, -111.3, "town"],
    ["Stettler", 52.32, -112.71, "town"],
    ["Stony Plain", 53.53, -114, "town"],
    ["Strathmore", 51.04, -113.4, "town"],
    ["Sundre", 51.8, -114.64, "town"],
    ["Swan Hills", 54.71, -115.4, "town"],
    ["Sylvan Lake", 52.31, -114.09, "town"],
    ["Taber", 49.79, -112.14, "town"],
    ["Three Hills", 51.7, -113.27, "town"],
    ["Tofield", 53.37, -112.67, "town"],
    ["Trochu", 51.83, -113.23, "town"],
    ["Two Hills", 53.71, -111.75, "town"],
    ["Valleyview", 55.07, -117.28, "town"],
    ["Vegreville", 53.5, -112.05, "town"],
    ["Vermilion", 53.35, -110.85, "town"],
    ["Viking", 53.1, -111.78, "town"],
    ["Vulcan", 50.4, -113.26, "town"],
    ["Wainwright", 52.83, -110.86, "town"],
    ["Westlock", 54.15, -113.86, "town"],
    ["Whitecourt", 54.14, -115.68, "town"]
  ].map(([name, lat, lon, kind]) => ({ name, lat, lon, kind }));
  /* The rest of Alberta's towns and smaller cities, offered in the city box so any of them
     can be typed. The box itself takes any name, so nothing is limited to this list. */
  var ALBERTA_MORE_PLACES = ["Athabasca", "Barrhead", "Bashaw", "Bassano", "Beaverlodge", "Bentley", "Black Diamond", "Blackfalds", "Bon Accord", "Bonnyville", "Bow Island", "Bowden", "Bruderheim", "Calmar", "Cardston", "Carmangay", "Carstairs", "Castor", "Chestermere", "Claresholm", "Coaldale", "Coalhurst", "Cochrane", "Consort", "Coronation", "Crossfield", "Daysland", "Delburne", "Devon", "Diamond Valley", "Didsbury", "Drayton Valley", "Drumheller", "Eckville", "Edson", "Elk Point", "Fairview", "Falher", "Fort Macleod", "Fox Creek", "Gibbons", "Grande Cache", "Grimshaw", "Hanna", "Hardisty", "High Level", "High Prairie", "High River", "Hinton", "Innisfail", "Irricana", "Killam", "Lac La Biche", "Lamont", "Legal", "Magrath", "Manning", "Mayerthorpe", "McLennan", "Milk River", "Millet", "Morinville", "Nanton", "Nobleford", "Rainbow Lake", "Sexsmith", "Sherwood Park", "Spirit River", "Stavely", "Thorsby", "Turner Valley", "Vauxhall", "Wembley", "Wetaskiwin", "Willow Valley", "Wabamun", "Warburg", "Westlock", "Wetaskiwin", "Whitecourt", "Willingdon", "Wimborne", "Winfield", "Woking"];
  var ALBERTA_CITY_NAMES = [...new Set(ALBERTA_PLACES.map((p) => p.name).concat(ALBERTA_MORE_PLACES))].sort((a, b) => a.localeCompare(b));
  var TYPICAL_ROOF_SQUARES = 20;
  var ALBERTA_PITCHES = [4, 6, 8, 10, 12];
  /* A town with no rate card is still priced, off the Calgary baseline. That is a fallback
     rather than a local rate, so every place the number appears can say so. */
  var ROOF_CITY_ALIASES = { "wood buffalo": "Fort McMurray" };
  var normalizeRoofCity = (city) => String(city || "").trim().replace(/\./g, "").replace(/\s+/g, " ").toLowerCase();
  var cityRateInfo = (city) => {
    const name = String(city || "").trim();
    const key = normalizeRoofCity(name);
    const lookup = normalizeRoofCity(ROOF_CITY_ALIASES[key] || name);
    const row = ALBERTA_ROOF_PRICES.find((c) => normalizeRoofCity(c.city) === lookup);
    const fallbackRow = ALBERTA_ROOF_PRICES.find((c) => c.city === "Calgary") || ALBERTA_ROOF_PRICES[0];
    return row ? { name, city: row.city, row, fallback: false } : { name: name || "Alberta", city: fallbackRow.city, row: fallbackRow, fallback: true };
  };
  var cityRateFlagText = (city) => {
    const info = cityRateInfo(city);
    return info.fallback ? `No rate card for ${info.name} yet \u2014 priced off the ${info.city} baseline, not a local rate` : "";
  };
  var cityRateFlagHtml = (city) => {
    const text = cityRateFlagText(city);
    return text ? `<div class="city-flag"><span class="badge warn">Provincial average</span><span>${esc(text)}</span></div>` : "";
  };
  var cityPriceRow = (city) => cityRateInfo(city).row;
  var cityBaseRate = (city) => cityPriceRow(city).rate;
  /* Starting rate per square after a satellite measure. Medicine Hat starts at
     $500 and Calgary at $600 for architectural shingles; every other place uses
     its rate card. Other roof finishes still scale by their finish factor. */
  var ROOF_SATELLITE_START_RATES = { "calgary": 600, "medicine hat": 500 };
  var roofSatelliteStartRate = (city, finishId = "charcoal") => {
    const info = cityRateInfo(city);
    const key = normalizeRoofCity(info.city);
    const base = Object.prototype.hasOwnProperty.call(ROOF_SATELLITE_START_RATES, key) ? ROOF_SATELLITE_START_RATES[key] : cityBaseRate(city);
    const factor = typeof roofFinishRateFactor === "function" ? Number(roofFinishRateFactor(finishId)) || 1 : 1;
    return round2(base * factor);
  };
  var cityPitchPrice = (city, pitch) => round2(TYPICAL_ROOF_SQUARES * cityBaseRate(city) * pitchMultiplier(pitch));
  var shareSeed = (value) => {
    let h = 2166136261;
    for (const ch of String(value)) {
      h ^= ch.charCodeAt(0);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };
  var materialSharePct = (soldPrice, bundles, trade = "roofing") => {
    const sold = Math.round(Number(soldPrice) || 0);
    const b = Math.max(1, Math.round(Number(bundles) || 1));
    if (trade === "plumbing") return 40 + shareSeed(`${sold}|${b}`) % 7;
    if (trade === "steam") return 48 + shareSeed(`${sold}|${b}`) % 7;
    if (trade === "carpentry") return 40 + shareSeed(`${sold}|${b}`) % 7;
    if (trade === "drywall") return 24 + shareSeed(`${sold}|${b}`) % 7;
    if (trade === "welding") return 30 + shareSeed(`${sold}|${b}`) % 8;
    return 50 + shareSeed(`${sold}|${b}`) % 16;
  };
  var TIGER_PCT = { roofing: 0.128, trade: 0.128 };
  var SALES_COMMISSION_PCT = 0.08;
  var PROCUREMENT_FEE_PCT = 0.03;
  var procurementPct = (s2 = get()) => {
    const raw2 = Number(s2?.roofing?.procurementPct);
    if (!Number.isFinite(raw2) || raw2 < 0 || raw2 > 0.25) return PROCUREMENT_FEE_PCT;
    return raw2;
  };
  var procurementFeeFor = (materials, pct3 = PROCUREMENT_FEE_PCT) => round2((Number(materials) || 0) * (Number(pct3) || 0));
  var OFFICE_FEE = 71.1;
  var quoteFeesFor = (materialsTotal, s2 = get()) => {
    const procurement = procurementFeeFor(materialsTotal, procurementPct(s2));
    const office = round2(OFFICE_FEE);
    return { procurement, office, fees: round2(procurement + office) };
  };
  var tigerPctFor = (trade) => trade && trade !== "roofing" ? TIGER_PCT.trade : TIGER_PCT.roofing;
  var AUCTION_UPLIFT = { roofing: 0.14, siding: 0.15, stone: 0.15, solar: 0.15, hvac: 0.15, electrical: 0.15, plumbing: 0.15, steam: 0.15, carpentry: 0.15, drywall: 0.15, welding: 0.15 };
  var AUCTION_START_CUT = 0.085;
  var auctionStartPrice = (average2, trade = "roofing") => round2((Number(average2) || 0) * (1 + (AUCTION_UPLIFT[trade] || 0.15)) * (1 - AUCTION_START_CUT));
  var AUCTION_FLOOR_SPREAD = { min: 11, max: 15 };
  var auctionSpread = (seed2 = "") => {
    const str = String(seed2);
    let h = 2166136261;
    for (let i = 0; i < str.length; i += 1) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const cents = Math.abs(h) % 401;
    return round2(AUCTION_FLOOR_SPREAD.min + cents / 100);
  };
  var auctionReservePrice = (average2, trade = "roofing", seed2 = "") => {
    const avg = Number(average2) || 0;
    const start = auctionStartPrice(avg, trade);
    const spreadFloor = round2(start - auctionSpread(seed2 || Math.round(avg * 100)));
    return round2(Math.max(0.01, spreadFloor));
  };
  var jobEconomics = (soldPrice, bundles, trade = "roofing") => {
    const sold = round2(Number(soldPrice) || 0);
    const b = Math.max(1, Math.round(Number(bundles) || 1));
    const matPct = materialSharePct(sold, b, trade);
    const tigerPct = tigerPctFor(trade);
    const tiger = round2(sold * tigerPct);
    const sales = round2(sold * SALES_COMMISSION_PCT);
    const materials = round2(sold * matPct / 100);
    const waste = round2(materials * 0.05);
    const labor = round2(sold - tiger - sales - materials - waste);
    const rawPerBundle = round2(labor / b);
    const perBundle = Math.max(1, Math.round(rawPerBundle));
    const reservePerBundle = auctionReservePrice(perBundle, trade);
    return { sold, bundles: b, matPct, tigerPct, tiger, sales, materials, waste, labor, rawPerBundle, perBundle, reservePerBundle };
  };
  var takeoffKey = (w) => {
    const bits = [
      Math.round(Number(w?.roof?.areaSqft || w?.areaSqft) || 0),
      String(w?.roof?.type || w?.roofType || ""),
      Math.round(Number(w?.roof?.pitch ?? w?.pitch) || 6),
      String(w?.product || "")
    ];
    if (w?.trade && w.trade !== "roofing") bits.push(String(w.style || ""));
    return bits.join("|");
  };
  var lockJobCounts = (w) => {
    if (!w) return w;
    w.counts = {
      on: takeoffKey(w),
      bundles: Math.max(1, Number(w.bundles) || 1),
      matQty: { ...w.matQty || {} }
    };
    return w.counts;
  };
  var lockJobBundles = (w) => {
    if (!w) return w;
    const key = takeoffKey(w);
    const base = w.counts && w.counts.on === key ? w.counts : {};
    w.counts = { ...base, on: key, bundles: Math.max(1, Number(w.bundles) || 1) };
    return w.counts;
  };
  var applyTakeoff = (w) => {
    if (!w) return w;
    if (w.trade && w.trade !== "roofing") return w;
    if (w.auction && w.auction.manualPricing) return w;
    const oldBundles = Math.max(1, Number(w.bundles) || 1);
    if (w.counts && w.counts.on !== takeoffKey(w)) delete w.counts;
    const held = w.counts && w.counts.on === takeoffKey(w) ? w.counts : null;
    const typedBundles = held && Number(held.bundles) > 0 ? Math.max(1, Math.round(Number(held.bundles))) : 0;
    const t = takeoff(w, typedBundles || null);
    w.roof = t.roof;
    w.bundles = t.bundles;
    w.squares = t.squares;
    w.areaSqft = Math.round(t.areaSqft);
    w.wastePct = Math.round(t.waste * 100);
    w.matQty = held && held.matQty ? { ...t.matQty, ...held.matQty } : t.matQty;
    const agreed = Number(w.contract?.total || w.contract?.price || 0) > 0 && (w.contract?.signedAt || w.quoteAcceptedAt) ? round2(Number(w.contract.total || w.contract.price)) : 0;
    const quoted = (w.quoteTyped || w.estimateId) && Number(w.estimate) > 0 ? round2(Number(w.estimate)) : 0;
    w.estimate = agreed || quoted || (w.quoteAcceptedAt ? round2(Number(w.estimate) || 0) : pitchEstimate(w.bundles, cityBaseRate(w.city || "Calgary"), w.pitch || 6));
    const econ = jobEconomics(w.estimate, w.bundles);
    const a = w.auction;
    if (!a) return w;
    const priorList = Number(a.listedPerBundle) || 0;
    const listed = auctionStartPrice(econ.perBundle);
    a.pricingUnit = "bundle";
    a.listedPerBundle = listed;
    a.reservePerBundle = auctionReservePrice(econ.perBundle, "roofing", w.id);
    const floor = round2(Math.max(Number(a.reservePerBundle) || 0, 0.01));
    const scale = priorList > 0 ? listed / priorList : 1;
    (a.bids || []).forEach((b) => {
      const raw2 = Number(b.perBundle) || (Number(b.amount) || 0) / oldBundles || listed;
      const pb = round2(Math.min(listed, Math.max(floor, raw2 * scale)));
      b.perBundle = pb;
      b.amount = round2(pb * w.bundles);
    });
    delete a.listedPrice;
    delete a.reserve;
    return w;
  };
  var CAPABILITIES = {
    admin: { money: true, payouts: true, refunds: true, exports: true, imports: true, deletes: true, pricing: true, team: true },
    sales: { money: true, payouts: false, refunds: false, exports: false, imports: true, deletes: false, pricing: true, team: false },
    contractor: { money: false, payouts: false, refunds: false, exports: false, imports: false, deletes: false, pricing: false, team: false },
    worker: { money: false, payouts: false, refunds: false, exports: false, imports: false, deletes: false, pricing: false, team: false },
    customer: { money: false, payouts: false, refunds: false, exports: false, imports: false, deletes: false, pricing: false, team: false }
  };
  var can = (capability) => Boolean(CAPABILITIES[get().role]?.[capability]);
  /* A screen role is a named list of screens on the office record. The base role
     still decides what the person can do; the list decides what they can open. */
  var SCREEN_ALWAYS = ["welcome", "privacy", "support"];
  var screenRoles = (s2 = get()) => (s2 && s2.permissions && typeof s2.permissions.roles === "object" && s2.permissions.roles) || {};
  var screenRole = (s2 = get()) => {
    const name = String(s2 && s2.roleName || "");
    const held = name ? screenRoles(s2)[name] : null;
    return held && Array.isArray(held.screens) ? held : null;
  };
  /* No screen role means the whole of the fixed role, as before. */
  var screenAllowed = (route, s2 = get()) => {
    const held = screenRole(s2);
    if (!held) return true;
    return held.screens.includes(route) || SCREEN_ALWAYS.includes(route);
  };
  var PERSONAS = {
    sales: { name: "Sales associate", email: "", label: "Sales associate", tone: "viking" },
    contractor: { name: "Partner", email: "", label: "Partner", tone: "viking", contractorId: "" },
    worker: { name: "Crew member", email: "", label: "Crew member", tone: "viking", contractorId: "" },
    admin: { name: "Administrator", email: "", label: "Administrator", tone: "tiger" },
    customer: { name: "Customer", email: "", label: "Customer", tone: "tiger" }
  };
  var stamp = (days, hour = 10, minute = 0) => {
    const d = /* @__PURE__ */ new Date();
    d.setDate(d.getDate() - days);
    d.setHours(hour, minute, 0, 0);
    const cutoff = Date.now() - 6e4;
    if (d.getTime() > cutoff) {
      d.setDate(d.getDate() - 1);
      if (d.getTime() > cutoff) d.setTime(cutoff);
    }
    return d.toISOString();
  };
  var C_FIRST = ["Liam", "Noah", "Ethan", "Lucas", "Mason", "Logan", "Jack", "Owen", "Ryan", "Caleb", "Miguel", "Andre", "Tyler", "Curtis", "Devon", "Marcus", "Sean", "Dustin", "Grant", "Wes", "Ivan", "Pavel", "Raj", "Aman", "Jaspreet", "Harman", "Gurdeep", "Emeka", "Chidi", "Tunde", "Kyle", "Derek", "Nathan", "Cole", "Shane", "Blake", "Trevor", "Joel", "Adam", "Nigel", "Rashid", "Karim", "Diego", "Mateo", "Sven", "Bruno", "Hugo", "Elias", "Tobias", "Ravi"];
  var C_LAST = ["Santos", "Bouchard", "MacLean", "Okafor", "Nguyen", "Fraser", "Kowalski", "Dubois", "Fitzgerald", "Mensah", "Petrov", "Singh", "Dhaliwal", "Gill", "Lavoie", "Cormier", "Tremblay", "Reyes", "Haddad", "Ali", "Brennan", "Callahan", "Doyle", "Ellis", "Fontaine", "Gagnon", "Hughes", "Ivanov", "Jensen", "Keller", "Landry", "Moreau", "Novak", "Olsen", "Pereira", "Quinn", "Rossi", "Sullivan", "Thompson", "Uddin", "Vasquez", "Whitfield", "Yilmaz", "Zimmerman", "Bianchi", "Costa", "Dupont", "Eriksen", "Fischer", "Gomes"];
  var COMPANY_PRE = ["Northline", "Ironclad", "Summit", "True North", "Cedar & Slate", "Blue Ridge", "Copper Creek", "Stonebridge", "Apex", "Redtail", "Highpoint", "Maple Crest", "Granite", "Frontier", "Silverline", "Harbour", "Northwind", "Crown", "Ridgeline", "Titan", "Everest", "Beacon", "Anchor", "Pioneer", "Summit Ridge"];
  var COMPANY_SUF = ["Roofing", "Roofing Co.", "Roofworks", "Exteriors", "Roofing & Sheet Metal", "Contracting"];
  var CITIES = ["Calgary", "Edmonton", "Red Deer", "Lethbridge", "Fort McMurray", "Grande Prairie", "Medicine Hat", "Airdrie", "St. Albert", "Spruce Grove"];
  var WEATHER_CITIES = ["Calgary", "Edmonton", "Red Deer", "Lethbridge", "Fort McMurray", "Grande Prairie", "Medicine Hat", "Airdrie", "St. Albert", "Spruce Grove"];
  var SHINGLES = [
    { brand: "BP", line: "Mystique 42", cls: 3 },
    { brand: "BP", line: "Vangard 42 IR", cls: 4 },
    { brand: "IKO", line: "Dynasty", cls: 3 },
    { brand: "IKO", line: "Nordic", cls: 4 },
    { brand: "GAF", line: "Timberline HDZ", cls: 3 },
    { brand: "GAF", line: "Timberline UHDZ", cls: 4 },
    { brand: "Owens Corning", line: "Duration", cls: 3 },
    { brand: "Owens Corning", line: "Duration STORM", cls: 4 },
    { brand: "Malarkey", line: "Highlander", cls: 3 },
    { brand: "Malarkey", line: "Vista AR", cls: 4 }
  ];
  var shingleLabel = (x) => `${x.brand} \xB7 ${x.line} \xB7 Class ${x.cls}`;
  var SHINGLE_LABELS = SHINGLES.map(shingleLabel);
  var shingleClass = (label) => Number(/Class\s*(\d)/.exec(String(label || ""))?.[1] || 3);
  var PRODUCTS = SHINGLE_LABELS;
  var bankTransactions = () => {
    const raw2 = [
      ["Starbucks #4482", "Dining", -6.85, "debit", "posted", 0, 0, 9],
      ["Tiger Striped \u2014 Direct deposit", "Income", 682.4, "deposit", "posted", 0, 1, 8],
      ["Amazon.ca", "Shopping", -84.19, "credit", "posted", 0, 2, 21],
      ["ENMAX", "Utilities", -142.66, "bill", "posted", 0, 3, 7],
      ["Loblaws", "Groceries", -196.32, "debit", "posted", 1, 4, 18],
      ["Shell", "Transport", -92, "credit", "pending", 1, 5, 12],
      ["Interac e-Transfer to Mike R.", "Transfer", -150, "etransfer", "posted", 2, 6, 16],
      ["Netflix", "Subscriptions", -22.99, "credit", "posted", 2, 7, 6],
      ["Petro-Canada", "Transport", -76.4, "debit", "pending", 2, 8, 11],
      ["techglobal-digital", "Card security", -412.88, "credit", "declined", 2, 9, 3],
      ["Mobile cheque deposit", "Income", 640, "deposit", "hold", 3, 10, 14],
      ["Metro", "Groceries", -88.12, "debit", "posted", 3, 11, 17],
      ["Home Depot", "Home", -318.45, "credit", "posted", 4, 12, 15],
      ["Transfer to Savings", "Transfer", -500, "transfer", "posted", 4, 13, 10],
      ["Rogers Wireless", "Utilities", -98.5, "credit", "posted", 5, 14, 9],
      ["Tim Hortons", "Dining", -4.1, "debit", "posted", 5, 15, 7],
      ["TSF Auto Loan payment", "Loan", -312.45, "payment", "posted", 6, 16, 8],
      ["GST/HST refund", "Income", 412.88, "deposit", "posted", 6, 17, 13],
      ["Canadian Tire", "Shopping", -67.3, "credit", "posted", 7, 18, 16],
      ["Best Buy online", "Shopping", -1299, "credit", "declined", 7, 19, 20],
      ["Interest earned", "Interest", 0.62, "interest", "posted", 8, 20, 6],
      ["Transfer from Chequing", "Transfer", 500, "transfer", "posted", 8, 21, 10],
      ["Costco", "Groceries", -243.77, "credit", "posted", 9, 22, 17],
      ["Interac e-Transfer fee", "Fees", -1.5, "fee", "posted", 10, 23, 9],
      ["Uber", "Transport", -28.4, "credit", "posted", 11, 24, 22],
      ["The Keg", "Dining", -142.9, "credit", "posted", 12, 25, 19],
      ["Payroll \u2014 Tiger Striped", "Income", 2410.55, "deposit", "posted", 13, 26, 8],
      ["Air Canada", "Travel", -486.2, "credit", "posted", 14, 27, 15],
      ["Interest earned", "Interest", 12.4, "interest", "posted", 15, 28, 6],
      ["Transfer to TFSA", "Transfer", -400, "transfer", "posted", 16, 29, 9],
      ["Monthly account fee \u2014 Everyday Chequing", "Fees", -9, "fee", "posted", 9, 8, 5],
      ["Monthly account fee \u2014 High-Interest Savings", "Fees", -9, "fee", "posted", 9, 8, 6]
    ];
    return raw2.map(([merchant, category, amount, channel, status2, days, hour, minute], i) => {
      const accountId = category === "Interest" && i === 20 ? "acc-savings" : channel === "credit" ? "acc-credit" : i === 21 ? "acc-savings" : i === 28 ? "acc-invest" : i === raw2.length - 1 ? "acc-savings" : "acc-chequing";
      return {
        id: merchant.startsWith("Monthly account fee") ? merchant.includes("Savings") ? "TX-FEE-SAV" : "TX-FEE-CHQ" : `TX-${(18420 + i * 7).toString()}`,
        accountId,
        cardId: channel === "credit" ? "card-credit" : channel === "debit" ? "card-debit" : null,
        merchant,
        category,
        amount: round2(amount),
        channel,
        status: status2,
        at: stamp(days, hour, minute),
        note: status2 === "hold" ? "Cheque captured by mobile deposit. Funds released after review." : status2 === "declined" ? channel === "credit" ? "Authorization declined before posting \u2014 no funds moved." : "Declined by issuer." : status2 === "pending" ? "Authorised at the terminal. Final amount may change when it posts." : "",
        authCode: `A${String(90210 + i * 13)}`
      };
    });
  };
  var seedContractors = () => {
    const rnd2 = mulberry32(778213);
    return Array.from({ length: 50 }, (_, i) => {
      const name = `${C_FIRST[i % C_FIRST.length]} ${C_LAST[(i * 7 + 3) % C_LAST.length]}`;
      const company3 = `${COMPANY_PRE[i % COMPANY_PRE.length]} ${COMPANY_SUF[i % COMPANY_SUF.length]}`;
      const emailSlug = company3.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 28) || `crew${i + 1}`;
      const crew = 3 + Math.floor(rnd2() * 19);
      const rating2 = i === 0 ? 5 : i === 1 ? 4.9 : i === 2 ? 4.9 : round2(3.6 + rnd2() * 1.4);
      const perDay = Array.from({ length: 14 }, () => Math.floor(12 + rnd2() * 84));
      return {
        id: `C-${String(i + 1).padStart(2, "0")}`,
        name,
        company: company3,
        email: `office@${emailSlug}.ca`,
        phone: `(403) 555-${String(1e3 + i * 37).slice(-4)}`,
        city: CITIES[i % CITIES.length],
        crew,
        rating: Math.min(5, rating2),
        reviews: 18 + Math.floor(rnd2() * 460),
        jobsDone: 34 + Math.floor(rnd2() * 410),
        bundlesDay: perDay[13],
        bundlesWeek: perDay.slice(7).reduce((a, b) => a + b, 0),
        bundlesMonth: perDay.reduce((a, b) => a + b, 0) * 2,
        revenueMonth: Math.round(26e3 + rnd2() * 19e4),
        onTime: Math.round(88 + rnd2() * 12),
        safety: rnd2() > 0.15 ? "A" : "B",
        bidFeesPaid: Math.floor(rnd2() * 46) * DEFAULT_BID_FEE,
        last4: String(1e3 + Math.floor(rnd2() * 8999)),
        accountType: "TSF Free Business Chequing",
        subscription: i % 17 === 5 ? "past due" : "active",
        joined: addDays(todayISO(), -(90 + Math.floor(rnd2() * 600))),
        perDay
      };
    });
  };
  var seedSales = () => {
    const rnd2 = mulberry32(991234);
    return Array.from({ length: 50 }, (_, i) => {
      const name = `${C_FIRST[(i * 3 + 5) % C_FIRST.length]} ${C_LAST[(i * 11 + 9) % C_LAST.length]}`;
      return {
        id: `S-${String(i + 1).padStart(2, "0")}`,
        name,
        region: CITIES[i * 2 % CITIES.length],
        rating: i === 0 ? 5 : i === 1 ? 4.9 : round2(3.7 + rnd2() * 1.3),
        reviews: 12 + Math.floor(rnd2() * 240),
        dealsMonth: 3 + Math.floor(rnd2() * 26),
        revenueMonth: Math.round(48e3 + rnd2() * 31e4),
        bundlesSold: 210 + Math.floor(rnd2() * 2400),
        bidFeesPaid: 0,
        subscription: i % 21 === 7 ? "past due" : "active",
        last4: String(1e3 + Math.floor(rnd2() * 8999)),
        joined: addDays(todayISO(), -(60 + Math.floor(rnd2() * 700)))
      };
    });
  };
  var AUCTION_CONTRACTORS = seedContractors();
  var AUCTION_SEEDS = [
    { title: "Full tear-off & re-roof \u2014 2 storey", address: "148 Maple Ave", city: "Calgary", bundles: 128, estimate: 28400, product: PRODUCTS[0], customer: "A. Okafor", closedIn: 3, bids: 4, pitch: 6 },
    { title: "Storm damage replacement \u2014 detached", address: "22 Fairfield Cres", city: "Edmonton", bundles: 96, estimate: 21750, product: PRODUCTS[1], customer: "M. Haddad", closedIn: 1, bids: 6, pitch: 8 },
    { title: "Condo townhouse roof \u2014 phase 2", address: "905 Lakeshore Rd", city: "Lethbridge", bundles: 214, estimate: 51200, product: PRODUCTS[2], customer: "Stonegate Property Mgmt", closedIn: 5, bids: 2, pitch: 4 },
    { title: "Full re-roof \u2014 cottage", address: "71 Cedar Hollow", city: "Airdrie", bundles: 64, estimate: 19800, product: PRODUCTS[4], customer: "J. Whitfield", closedIn: 4, bids: 3, pitch: 10 },
    { title: "Partial replacement \u2014 rear slope", address: "330 Hunt Club Rd", city: "Fort McMurray", bundles: 47, estimate: 11400, product: PRODUCTS[3], customer: "R. Sullivan", closedIn: 2, bids: 1, pitch: 6 },
    { title: "New build \u2014 shingle package", address: "1180 Aspen Trail", city: "Red Deer", bundles: 176, estimate: 39800, product: PRODUCTS[0], customer: "Frontier Build Group", closedIn: -6, bids: 5, pitch: 8 },
    { title: "Insurance claim re-roof \u2014 bungalow", address: "48 Glen Erin Dr", city: "Calgary", bundles: 82, estimate: 18950, product: PRODUCTS[1], customer: "L. Petrov", closedIn: -14, bids: 3, pitch: 5 },
    { title: "Hail claim \u2014 full roof & vents", address: "16 Willowside Cres", city: "Okotoks", bundles: 88, estimate: 23800, product: PRODUCTS[5], customer: "B. Tremblay", closedIn: 2, bids: 2, pitch: 6 },
    { title: "Townhouse block \u2014 6 units", address: "204 Riverbend Dr", city: "Cochrane", bundles: 156, estimate: 36400, product: PRODUCTS[7], customer: "Riverbend Condo Corp", closedIn: 4, bids: 3, pitch: 4 },
    { title: "Cedar shake replacement \u2014 lakefront", address: "88 Lakeshore Dr", city: "Sylvan Lake", bundles: 72, estimate: 21600, product: PRODUCTS[8], customer: "D. Mackenzie", closedIn: 1, bids: 1, pitch: 8 },
    { title: "Commercial flat-to-pitch retrofit", address: "4501 50 Ave", city: "Camrose", bundles: 190, estimate: 44800, product: PRODUCTS[6], customer: "Camrose Storage Ltd", closedIn: 6, bids: 4, pitch: 4 },
    { title: "Storm repair \u2014 detached garage", address: "12 Prairie Rose Way", city: "Brooks", bundles: 38, estimate: 9800, product: PRODUCTS[9], customer: "K. Ademola", closedIn: 3, bids: 2, pitch: 5 },
    { title: "Two-storey re-roof \u2014 hail belt", address: "77 Poplar Dr", city: "Grande Prairie", bundles: 132, estimate: 33200, product: PRODUCTS[1], customer: "S. Cardinal", closedIn: 5, bids: 3, pitch: 8 },
    { title: "Bungalow tear-off \u2014 insurance", address: "19 Coulee Way", city: "Medicine Hat", bundles: 68, estimate: 17600, product: PRODUCTS[4], customer: "P. Wiebe", closedIn: 2, bids: 1, pitch: 6 },
    { title: "Duplex re-roof \u2014 both halves", address: "42 Grove Meadow Rd", city: "Spruce Grove", bundles: 104, estimate: 25600, product: PRODUCTS[2], customer: "Grove Holdings Inc", closedIn: 4, bids: 2, pitch: 6 },
    { title: "Cabin roof \u2014 steep pitch", address: "6 Beaver Bend", city: "Whitecourt", bundles: 56, estimate: 16800, product: PRODUCTS[3], customer: "T. Lavoie", closedIn: 3, bids: 2, pitch: 12 },
    { title: "Farmhouse re-roof \u2014 shop too", address: "2301 Township Rd 38", city: "Stettler", bundles: 118, estimate: 28600, product: PRODUCTS[0], customer: "H. Ostrowski", closedIn: 6, bids: 3, pitch: 6 }
  ];
  var buildWorkOrder = (b, i, id = `WO-${2418 - i * 3}`) => {
    const rnd2 = mulberry32(4e3 + i * 97);
    const squares = squaresFor(b.bundles);
    const rate = clamp(Math.round(b.estimate / squares), ARCH_RATE_MIN, ARCH_RATE_MAX);
    const estimate = squares * rate;
    const isOpen = b.closedIn > 0;
    const postedAt = isOpen ? new Date(Date.now() - (0.25 + Math.random() * 4.25) * 36e5).toISOString() : new Date(Date.now() - (26 + i * 9) * 36e5).toISOString();
    const endsAt = new Date(new Date(postedAt).getTime() + (5 + Math.random() * 5) * 36e5).toISOString();
    const listedPrice = round2(estimate * 0.96);
    const bids = Array.from({ length: b.bids }, (_, k) => {
      const c = AUCTION_CONTRACTORS[(i * 9 + k * 5 + 2) % 50];
      const amount = round2(estimate * (0.82 + rnd2() * 0.14));
      return {
        id: `BID-${i + 1}${k + 21}`,
        contractorId: c.id,
        amount,
        at: stamp(Math.max(0, Math.abs(b.closedIn) + 2 - k), 9 + k, 12 + k * 7),
        feePaid: DEFAULT_BID_FEE,
        status: isOpen ? "active" : k === 0 ? "won" : "lost"
      };
    });
    const winner = bids[0];
    return {
      id,
      title: b.title,
      address: b.address,
      city: b.city,
      postal: `T${2 + i % 4}${String.fromCharCode(65 + i)} ${1 + i}${String.fromCharCode(68 + i)}${2 + i}`,
      customer: b.customer,
      product: b.product,
      bundles: b.bundles,
      pitch: b.pitch || 6,
      estimate,
      createdAt: postedAt,
      createdBy: "Dana Whitfield",
      status: isOpen ? "open" : i === 5 ? "awarded" : "in progress",
      auction: {
        status: isOpen ? "open" : "closed",
        listedPrice,
        reserve: round2(estimate * 0.78),
        bidFee: DEFAULT_BID_FEE,
        hold: null,
        postedAt,
        endsAt,
        bids,
        winnerId: isOpen ? null : winner?.contractorId || null,
        awardedAt: isOpen ? null : addDays(todayISO(), b.closedIn)
      },
      installed: isOpen ? {} : { [daysAgo(3)]: Math.round(b.bundles * 0.38), [daysAgo(2)]: Math.round(b.bundles * 0.27), [daysAgo(1)]: Math.round(b.bundles * 0.15) },
      crewSize: isOpen ? 0 : 7,
      notes: isOpen ? "Auction open to rated contractors in good standing." : "Awarded and scheduled. Crew pay releases after the finished work is accepted."
    };
  };
  var seedWorkOrders = () => AUCTION_SEEDS.map((b, i) => applyTakeoff(buildWorkOrder(b, i)));
  var AUCTION_TARGET = 15;
  var topUpAuctions = (parsed) => {
    const wos = parsed?.roofing?.workOrders;
    if (!Array.isArray(wos)) return parsed;
    if (parsed.cleanSlate && !wos.length) return parsed;
    const open = wos.filter((w) => w.auction?.status === "open").length;
    const need = Math.max(0, AUCTION_TARGET - open);
    if (!need) return parsed;
    const extras = AUCTION_SEEDS.filter((b) => b.closedIn > 0).slice(5, 5 + need);
    extras.forEach((seed2, k) => {
      const id = `WO-${2430 + k}`;
      if (wos.some((w) => w.id === id)) return;
      wos.push(buildWorkOrder(seed2, 21 + k, id));
    });
    parsed.roofing.workOrders = wos;
    return parsed;
  };
  var refreshAuctionWindows = (parsed) => {
    (parsed?.roofing?.workOrders || []).forEach((w) => {
      if (w.auction?.status !== "open") return;
      const ends = w.auction.endsAt ? new Date(w.auction.endsAt).getTime() : 0;
      if (ends > Date.now()) return;
      if ((w.auction.bids || []).length) return;
      const posted = Date.now() - (0.5 + Math.random() * 3) * 36e5;
      w.auction.postedAt = new Date(posted).toISOString();
      w.auction.endsAt = new Date(posted + (4 + Math.random() * 6) * 36e5).toISOString();
    });
    return parsed;
  };
  var seedWeather = () => {
    const conds = [
      { label: "Light snow", icon: "\u{1F328}" },
      { label: "Cloudy", icon: "\u2601\uFE0F" },
      { label: "Partly cloudy", icon: "\u26C5" },
      { label: "Sunny", icon: "\u2600\uFE0F" },
      { label: "Rain showers", icon: "\u{1F327}" }
    ];
    const cities = {};
    WEATHER_CITIES.forEach((city, i) => {
      const rnd2 = mulberry32(3100 + i * 41);
      const base = -17 + Math.round(rnd2() * 13);
      const cond = conds[i % conds.length];
      const wind = 9 + Math.round(rnd2() * 34);
      const forecast = Array.from({ length: 7 }, (_, d) => {
        const c = conds[(i + d) % conds.length];
        return {
          day: ["Wed", "Thu", "Fri", "Sat", "Sun", "Mon", "Tue"][d],
          icon: c.icon,
          label: c.label,
          hi: base + Math.round(rnd2() * 5),
          lo: base - 5 - Math.round(rnd2() * 3),
          rain: Math.round(rnd2() * 70)
        };
      });
      cities[city] = {
        city,
        temp: base,
        condition: cond.label,
        icon: cond.icon,
        wind,
        feels: base - 3,
        rain: forecast[0].rain,
        workable: wind < 40 && forecast[0].rain < 60,
        forecast
      };
    });
    return cities;
  };
  var seedRoofingSeries = () => {
    const rnd2 = mulberry32(55123);
    const days = Array.from({ length: 30 }, (_, i) => addDays(todayISO(), -(29 - i)));
    const bundles = days.map((d) => ({ date: d, value: 320 + Math.floor(rnd2() * 1150) }));
    const sales = days.map((d, i) => ({ date: d, value: 2 + Math.floor(rnd2() * 8) + (i > 24 ? 2 : 0) }));
    const revenue = days.map((d, i) => ({ date: d, value: 34e3 + Math.floor(rnd2() * 16e4) }));
    return { bundles, sales, revenue };
  };
  var seedSubscriptionHistory = (mrr, baseSeats = 0) => {
    const seats = Math.max(1, Number(baseSeats) || 0);
    const months = [];
    const now = /* @__PURE__ */ new Date();
    for (let i = 8; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const factor = 0.62 + (8 - i) * 0.048;
      months.push({
        month: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
        label: d.toLocaleString("en-CA", { month: "short" }),
        value: Math.round(mrr * factor),
        seats: Math.max(1, Math.round(seats * factor))
      });
    }
    return months;
  };
  function makeState() {
    const tx = bankTransactions();
    const contractors = seedContractors();
    const salesStaff = seedSales();
    const workOrders2 = seedWorkOrders();
    const workerSeats = contractors.reduce((n4, c) => n4 + seatCountForContractor(c), 0);
    const salesSeats = seatCountForSales(salesStaff.length);
    const mrr = round2(contractors.reduce((n4, c) => n4 + partnerMonthlyFee(c), 0) + salesSubscriptionFee(salesStaff.length));
    const accounts2 = [
      {
        id: "acc-chequing",
        type: "chequing",
        name: "Everyday Chequing",
        short: "Chequing",
        number: "4821",
        transit: "00152 / 004",
        ledger: 5094.35,
        holds: [{ id: "HLD-1", label: "Mobile cheque hold", amount: 640, until: addDays(todayISO(), 2) }],
        interest: "0.05%",
        fees: "Monthly fee \u2014 $9.00",
        opened: "2019-04-12",
        isPrimary: true
      },
      {
        id: "acc-savings",
        type: "savings",
        name: "High-Interest Savings",
        short: "Savings",
        number: "11207",
        transit: "00152 / 004",
        ledger: 18240.1,
        holds: [],
        interest: "3.90%",
        fees: "Monthly fee \u2014 $9.00",
        opened: "2020-08-01",
        transferFee: 0,
        freeTransfers: 2
      },
      {
        id: "acc-term",
        type: "term",
        name: "12-Month Term Deposit",
        short: "Term deposit",
        number: "77140",
        ledger: 25e3,
        holds: [],
        interest: "4.15%",
        fees: "No monthly fee",
        opened: "2026-01-30",
        maturity: "2027-01-30",
        principal: 25e3
      },
      {
        id: "acc-loan",
        type: "loan",
        name: "TSF Auto Loan",
        short: "Auto loan",
        number: "55312",
        ledger: -8420,
        owing: true,
        holds: [],
        rate: "7.90%",
        payment: 312.45,
        nextPayment: addDays(todayISO(), 6),
        original: 24e3,
        term: "48 months",
        remaining: 28
      },
      {
        id: "acc-invest",
        type: "invest",
        name: "TSF Invest \u2014 Balanced",
        short: "Investments",
        number: "90442",
        ledger: 42180.66,
        holdingsValue: 42180.66,
        cash: 1240.18,
        bookCost: 36400,
        ytd: 8.2,
        holds: [],
        fees: "0.45% MER"
      },
      {
        id: "acc-credit",
        type: "credit",
        name: "Tiger Charge Platinum",
        short: "Credit card",
        number: "9077",
        ledger: -1264.32,
        owing: true,
        holds: [],
        creditLimit: 7500,
        dueDate: addDays(todayISO(), 17),
        minPayment: 35,
        apr: "19.99%"
      }
    ];
    const pendingByAccount = {};
    tx.filter((t) => t.status === "pending").forEach((t) => {
      pendingByAccount[t.accountId] = (pendingByAccount[t.accountId] || 0) + t.amount;
    });
    accounts2.forEach((a) => {
      const holds = (a.holds || []).reduce((s2, h) => s2 + h.amount, 0);
      a.available = round2(a.ledger - holds + (pendingByAccount[a.id] || 0));
    });
    const cards = [
      {
        id: "card-debit",
        kind: "debit",
        name: "Tiger Striped Debit",
        network: "Visa Debit",
        last4: "4821",
        exp: "09/29",
        status: "active",
        pinSet: true,
        accountId: "acc-chequing",
        limits: { dailySpend: 1500, atm: 800, contactless: 250, online: 2e3 },
        wallet: { apple: "eligible", google: "provisioned" },
        travel: [],
        replacement: null,
        fraudControls: { geoLock: true, online: true, contactless: true, atm: true, blockedMerchants: [] },
        issuedAt: "2025-09-14",
        frozenAt: null,
        frozenReason: ""
      },
      {
        id: "card-credit",
        kind: "credit",
        name: "Tiger Charge Platinum",
        network: "Mastercard",
        last4: "9077",
        exp: "02/28",
        status: "active",
        pinSet: true,
        accountId: "acc-credit",
        creditLimit: 7500,
        balance: 1264.32,
        pendingAuth: 92,
        dueDate: addDays(todayISO(), 17),
        minPayment: 35,
        apr: "19.99%",
        limits: { dailySpend: 3e3, atm: 1e3, contactless: 300, online: 3e3 },
        wallet: { apple: "provisioned", google: "eligible" },
        travel: [],
        replacement: null,
        fraudControls: { geoLock: true, online: true, contactless: true, atm: true, blockedMerchants: ["techglobal-digital"] },
        issuedAt: "2024-02-08",
        frozenAt: null,
        frozenReason: ""
      },
      {
        id: "card-new",
        kind: "credit",
        name: "Tiger Charge Rewards",
        network: "Mastercard",
        last4: "6614",
        exp: "09/30",
        status: "inactive",
        pinSet: false,
        accountId: "acc-credit",
        creditLimit: 4e3,
        balance: 0,
        pendingAuth: 0,
        dueDate: addDays(todayISO(), 24),
        minPayment: 0,
        apr: "21.99%",
        limits: { dailySpend: 1200, atm: 500, contactless: 250, online: 1500 },
        wallet: { apple: "eligible", google: "eligible" },
        travel: [],
        replacement: null,
        fraudControls: { geoLock: true, online: true, contactless: true, atm: true, blockedMerchants: [] },
        issuedAt: daysAgo(4),
        frozenAt: null,
        frozenReason: "",
        requiresActivation: true
      },
      {
        id: "card-old",
        kind: "debit",
        name: "Tiger Striped Debit",
        network: "Visa Debit",
        last4: "2210",
        exp: "04/26",
        status: "closed",
        pinSet: false,
        accountId: "acc-chequing",
        limits: { dailySpend: 0, atm: 0, contactless: 0, online: 0 },
        wallet: {},
        travel: [],
        replacement: null,
        fraudControls: {},
        issuedAt: "2022-03-30",
        closedAt: daysAgo(48),
        closedReason: "Replaced \u2014 reported damaged in wallet",
        frozenAt: null,
        frozenReason: ""
      }
    ];
    const authLog = [
      { id: "AUTH-88241", at: stamp(0, 8, 12), merchant: "Starbucks #4482", cardId: "card-debit", amount: 6.85, decision: "approved", code: "00", score: 4, note: "Chip & PIN \xB7 contactless disabled at terminal" },
      { id: "AUTH-88230", at: stamp(1, 12, 6), merchant: "Petro-Canada", cardId: "card-debit", amount: 76.4, decision: "approved", code: "00", score: 11, note: "Pay-at-pump pre-authorisation \xB7 final amount pending", pendingSettlement: true },
      { id: "AUTH-88190", at: stamp(2, 3, 41), merchant: "techglobal-digital", cardId: "card-credit", amount: 412.88, decision: "declined", code: "57", score: 94, note: "Blocked by fraud controls \u2014 merchant on watch list. Suspected fraud, not a credit decline." },
      { id: "AUTH-88201", at: stamp(7, 20, 18), merchant: "Best Buy online", cardId: "card-credit", amount: 1299, decision: "declined", code: "61", score: 38, note: "Exceeds available credit \u2014 ordinary decline, no fraud indicators." },
      { id: "AUTH-88220", at: stamp(4, 16, 32), merchant: "Home Depot", cardId: "card-credit", amount: 318.45, decision: "approved", code: "00", score: 8, note: "Card present \xB7 posted next business day" },
      { id: "AUTH-88236", at: stamp(2, 9, 5), merchant: "Amazon.ca", cardId: "card-credit", amount: 84.19, decision: "approved", code: "00", score: 12, note: "Card-not-present \xB7 3-D Secure passed" }
    ];
    const cases = [
      {
        id: "TSF-2026-004182",
        kind: "Dispute",
        topic: "Duplicate charge \u2014 Amazon.ca",
        status: "Under review",
        priority: "High",
        openedAt: stamp(2, 10, 15),
        expected: addDays(todayISO(), 3),
        sla: "3 business days",
        owner: "Card Services \u2014 Maya T.",
        messages: [
          { from: "agent", at: stamp(2, 10, 15), body: "We opened a dispute for the duplicate $84.19 charge. Provisional credit may be applied within 2 business days while we work with the merchant." },
          { from: "customer", at: stamp(2, 11, 2), body: "Thanks \u2014 the second charge was not authorised by me." },
          { from: "agent", at: stamp(1, 9, 30), body: "Noted and attached to the case file. No action needed from you right now." }
        ],
        records: ["Dispute form", "Transaction record", "Merchant correspondence log"]
      },
      {
        id: "TSF-2026-004219",
        kind: "Payment trace",
        topic: "Interac e-Transfer not received",
        status: "Investigating",
        priority: "Normal",
        openedAt: stamp(1, 14, 22),
        expected: addDays(todayISO(), 1),
        sla: "1 business day",
        owner: "Payments Ops \u2014 Devon K.",
        messages: [
          { from: "customer", at: stamp(1, 14, 22), body: "Sent $150 to Mike R. yesterday. He says it has not arrived." },
          { from: "agent", at: stamp(1, 15, 5), body: "We can see the transfer left your account and is waiting on the recipient side. A trace has been placed with the network." }
        ],
        records: ["Transfer confirmation", "Trace reference", "Network acknowledgement"]
      },
      {
        id: "TSF-2026-004255",
        kind: "Servicing",
        topic: "Mailing address update",
        status: "Resolved",
        priority: "Low",
        openedAt: stamp(9, 9, 2),
        expected: stamp(8, 9, 0),
        sla: "2 business days",
        owner: "Client Care \u2014 Priya R.",
        messages: [
          { from: "customer", at: stamp(9, 9, 2), body: "Please update my mailing address." },
          { from: "agent", at: stamp(8, 10, 40), body: "Address updated and a confirmation letter was issued to your inbox." }
        ],
        records: ["Address change confirmation"]
      }
    ];
    return {
      version: 15,
      seededAt: (/* @__PURE__ */ new Date()).toISOString(),
      toolDelivery: { applications: [], requests: [], documents: [], counters: {}, driverViewId: "" },
      role: "sales",
      customerSession: null,
      store: { funds: 145e4, city: "Calgary", owned: [] },
      saleRoom: null,
      saleHistory: [],
      appMode: "manual",
      /* No customer accounts are seeded: a homeowner creates their own account. */
      customers: [],
      /* Portal logins for people hired through Work with us. Created at the moment an
         administrator presses Hired, with the password the applicant chose. */
      staffAccounts: [],
      /* The server-backed account behind this browser, when one is signed in.
         Applications and sessions live in D1, so this follows the person. */
      remote: null,
      auth: {
        onboarded: false,
        email: "dana.whitfield@tigerstriped.ca",
        identityVerified: false,
        disclosures: false,
        credentials: false,
        twoFA: true,
        linked: false,
        signedOut: false,
        lastLogin: null,
        method: ""
      },
      profile: {
        name: "Dana Whitfield",
        email: "dana.whitfield@tigerstriped.ca",
        phone: "\u2022\u2022\u2022 \u2022\u2022\u2022 4471",
        address: "88 Stonegate Ave, Calgary, AB",
        since: "2019",
        language: "English (Canada)"
      },
      preferences: { largeText: false, highContrast: false, reduceMotion: false, copperShine: true, paperless: true, alertsPush: true, growl: true },
      accounts: accounts2,
      transactions: tx,
      cards,
      authLog,
      externalAccounts: [
        { id: "EXT-1", bank: "EQ Bank", label: "EQ Bank Savings", last4: "3391", transit: "\u2014", verified: true, added: daysAgo(120) },
        { id: "EXT-2", bank: "TD Canada Trust", label: "TD Chequing", last4: "7742", transit: "10252", verified: false, added: daysAgo(2), pendingMicroDeposit: true }
      ],
      contacts: [
        { id: "P-1", name: "Mike Reyes", handle: "mike.reyes@gmail.com", type: "email", autodeposit: true },
        { id: "P-2", name: "Sandra Pham", handle: "416-555-0182", type: "phone", autodeposit: false },
        { id: "P-3", name: "Tiger Striped \u2014 Payroll", handle: "payroll@tigerstriped.ca", type: "email", autodeposit: true }
      ],
      payees: [
        { id: "PAY-1", name: "ENMAX", account: "\u2022\u2022\u2022\u2022 88213", category: "Utilities", lastPaid: daysAgo(31), amount: 142.66 },
        { id: "PAY-2", name: "Rogers Wireless", account: "\u2022\u2022\u2022\u2022 44019", category: "Utilities", lastPaid: daysAgo(27), amount: 98.5 },
        { id: "PAY-3", name: "City of Calgary \u2014 Property Tax", account: "ROLL 0912 447", category: "Municipal", lastPaid: daysAgo(60), amount: 486 },
        { id: "PAY-4", name: "Canada Life Insurance", account: "\u2022\u2022\u2022\u2022 7188", category: "Insurance", lastPaid: daysAgo(19), amount: 74.2 }
      ],
      scheduled: [
        { id: "SCH-1", kind: "bill", to: "ENMAX", fromAccountId: "acc-chequing", amount: 142.66, frequency: "Monthly", next: addDays(todayISO(), 9), status: "active" },
        { id: "SCH-2", kind: "bill", to: "Rogers Wireless", fromAccountId: "acc-chequing", amount: 98.5, frequency: "Monthly", next: addDays(todayISO(), 4), status: "active" },
        { id: "SCH-3", kind: "transfer", to: "High-Interest Savings", fromAccountId: "acc-chequing", amount: 150, frequency: "Weekly", next: addDays(todayISO(), 2), status: "active" },
        { id: "SCH-4", kind: "payment", to: "TSF Auto Loan", fromAccountId: "acc-chequing", amount: 312.45, frequency: "Monthly", next: addDays(todayISO(), 6), status: "active" }
      ],
      goals: [
        { id: "G-1", name: "Emergency fund", target: 1e4, saved: 6240, auto: 150, cadence: "Weekly", accountId: "acc-savings", icon: "shield" },
        { id: "G-2", name: "New roof fund", target: 6e3, saved: 1850, auto: 0, cadence: "Manual", accountId: "acc-savings", icon: "roof" },
        { id: "G-3", name: "Winter tires", target: 1200, saved: 1200, auto: 0, cadence: "Complete", accountId: "acc-savings", icon: "check" }
      ],
      budgets: [
        { id: "B-1", category: "Groceries", limit: 650, spent: 528.21 },
        { id: "B-2", category: "Dining", limit: 220, spent: 189.22 },
        { id: "B-3", category: "Transport", limit: 300, spent: 196.8 },
        { id: "B-4", category: "Shopping", limit: 250, spent: 151.49 },
        { id: "B-5", category: "Utilities", limit: 260, spent: 241.16 }
      ],
      applications: [
        {
          id: "APP-2026-1182",
          product: "Credit limit increase \u2014 Tiger Charge Platinum",
          submitted: daysAgo(3),
          status: "In review",
          expected: addDays(todayISO(), 2),
          steps: [
            { t: "Application received", s: "Submitted with income verification", done: true },
            { t: "Identity & credit check", s: "Soft check completed", done: true },
            { t: "Underwriting review", s: "Assigned to a credit specialist", done: false, now: true },
            { t: "Decision & documents", s: "You will be notified in-app", done: false }
          ]
        },
        {
          id: "APP-2026-1155",
          product: "High-Interest Savings \u2014 joint",
          submitted: daysAgo(16),
          status: "Approved",
          expected: daysAgo(12),
          steps: [
            { t: "Application received", s: "Submitted online", done: true },
            { t: "Identity verification", s: "Verified with existing profile", done: true },
            { t: "Account opened", s: "Available in Accounts", done: true }
          ]
        },
        {
          id: "APP-2026-1190",
          product: "Home equity line of credit",
          submitted: daysAgo(1),
          status: "Documents needed",
          expected: addDays(todayISO(), 5),
          steps: [
            { t: "Application received", s: "Submitted online", done: true },
            { t: "Property appraisal", s: "Awaiting your consent form", done: false, now: true },
            { t: "Underwriting", s: "Not started", done: false }
          ]
        }
      ],
      cases,
      /* Screen roles: a named list of screens kept on the office record. A person
         can be given one from People & access, and it decides which screens they
         may open. The four fixed roles decide what they can do. */
      permissions: { roles: {}, people: {} },
      invoices: [],
      contractorApplications: [],
      documents: [
        { id: "DOC-1", name: "Chequing statement \u2014 October 2026", type: "Statement", account: "Everyday Chequing \u2022\u2022\u2022\u2022 4821", period: "Oct 1 \u2013 Oct 31, 2026", size: "184 KB" },
        { id: "DOC-2", name: "Savings statement \u2014 October 2026", type: "Statement", account: "High-Interest Savings \u2022\u2022\u2022\u2022 11207", period: "Oct 1 \u2013 Oct 31, 2026", size: "96 KB" },
        { id: "DOC-3", name: "Tiger Charge Platinum statement \u2014 October 2026", type: "Statement", account: "Mastercard \u2022\u2022\u2022\u2022 9077", period: "Oct 1 \u2013 Oct 31, 2026", size: "132 KB" },
        { id: "DOC-4", name: "T5 \u2014 Investment income 2025", type: "Tax slip", account: "TSF Invest \u2022\u2022\u2022\u2022 90442", period: "Tax year 2025", size: "58 KB" },
        { id: "DOC-5", name: "T5008 \u2014 Securities dispositions 2025", type: "Tax slip", account: "TSF Invest \u2022\u2022\u2022\u2022 90442", period: "Tax year 2025", size: "44 KB" },
        { id: "DOC-6", name: "Term deposit confirmation", type: "Confirmation", account: "Term deposit \u2022\u2022\u2022\u2022 77140", period: "Jan 30, 2026", size: "72 KB" },
        { id: "DOC-7", name: "Personal account agreement", type: "Agreement", account: "All personal accounts", period: "Effective Jun 1, 2026", size: "410 KB" },
        { id: "DOC-8", name: "Cardholder agreement \u2014 Tiger Charge Platinum", type: "Agreement", account: "Mastercard \u2022\u2022\u2022\u2022 9077", period: "Effective Feb 1, 2026", size: "268 KB" }
      ],
      alerts: [
        { id: "AL-1", tone: "warn", title: "Safety sign-off due", body: "1180 Aspen Trail has no safety sign-off for today yet. The crew cannot start until it is filed.", at: stamp(0, 7, 42), read: false, icon: "shield", link: "#/jobs-in-progress" },
        { id: "AL-2", tone: "tiger", title: "Auction closing", body: "WO-2418 \xB7 22 Fairfield Cres \xB7 96 bundles \u2014 bidding is open. The close is a random 5\u201310 hours after posting.", at: stamp(0, 9, 5), read: false, icon: "gavel", link: "#/job/WO-2418" },
        { id: "AL-3", tone: "ok", title: "Bid received", body: "Anchor Contracting bid on WO-2403 at the posted price minus the allowed band. Fees are held as platform revenue.", at: stamp(0, 11, 18), read: false, icon: "bolt", link: "#/auctions" },
        { id: "AL-4", tone: "info", title: "Progress report filed", body: "WO-2403 \xB7 1180 Aspen Trail \u2014 141 of 194 bundles installed. Photos and daily notes are on the job file.", at: stamp(1, 16, 40), read: true, icon: "check", link: "#/jobs-in-progress" },
        { id: "AL-5", tone: "ok", title: "Job awarded", body: "WO-2403 went to Anchor Contracting at $67.00 per bundle. Sold price stays hidden from other contractors.", at: stamp(6, 10, 12), read: true, icon: "gavel", link: "#/job/WO-2403" }
      ],
      audit: [
        { ref: "AUD-1041", at: stamp(0, 8, 44), actor: "System", action: "Safety sign-off alert raised", subject: "WO-2405", outcome: "Crew blocked until the daily sign-off is filed" },
        { ref: "AUD-1040", at: stamp(0, 8, 20), actor: "System", action: "Auction posted", subject: "WO-2418", outcome: "96 bundles \xB7 bids open from the posting price" },
        { ref: "AUD-1039", at: stamp(1, 16, 40), actor: "Marcus Hale", action: "Bundle count logged", subject: "WO-2403", outcome: "141 of 194 bundles installed \xB7 photos attached" },
        { ref: "AUD-1038", at: stamp(2, 10, 15), actor: "Dana Whitfield", action: "Work order created", subject: "WO-2419", outcome: "Priced, takeoff saved, materials reserved" },
        { ref: "AUD-1037", at: stamp(4, 14, 28), actor: "System", action: "Contractor subscription renewed", subject: "C-04", outcome: "Seat paid \xB7 bundle reports unlocked" },
        { ref: "AUD-1036", at: stamp(6, 9, 5), actor: "Priya Raman", action: "Auction awarded", subject: "WO-2403", outcome: "Anchor Contracting \xB7 $67.00 per bundle" }
      ],
      auditSeq: 1042,
      supportChat: [
        { from: "ai", at: stamp(0, 9, 12), body: "Hi \u2014 I'm Reno, the Tiger Striped assistant. Ask me about auctions, bids, bundle counts, materials, product quality, safety or pay." }
      ],
      roofing: {
        contractors,
        salesStaff,
        workOrders: workOrders2,
        estimates: [],
        quotes: [],
        weather: seedWeather(),
        weatherCity: "Calgary",
        weatherTowns: WEATHER_CITIES.slice(),
        liveWeather: {},
        geoCache: {},
        series: seedRoofingSeries(),
        bidFee: DEFAULT_BID_FEE,
        feeTiers: BID_FEE_TIERS.map((t) => ({ ...t })),
        workerSeats,
        salesSeats,
        outsideSeats: 0,
        subscriptions: {
          perSeat: SUB_PER_SEAT,
          perSalesSeat: SALES_SEAT,
          perMainPartner: MAIN_PARTNER_FEE,
          perOutsidePartner: OUTSIDE_PARTNER_FEE,
          mrr,
          arr: mrr * 12,
          activeContractors: contractors.filter((c) => c.subscription === "active").length,
          activeSales: salesStaff.filter((s2) => s2.subscription === "active").length,
          activeOutsidePartners: 0,
          history: seedSubscriptionHistory(mrr, workerSeats + salesSeats),
          invoices: contractors.slice(0, 12).map((c, i) => ({
            id: `INV-2026-${900 + i}`,
            contractorId: c.id,
            period: "Nov 2026",
            seats: seatCountForContractor(c),
            amount: partnerMonthlyFee(c),
            status: c.subscription === "past due" ? "past due" : "paid",
            issued: addDays(todayISO(), -11)
          })),
          lastBillingRun: null
        },
        watchlist: [],
        passed: [],
        /* Finished jobs with the customer receipt given, moved out of Jobs in progress
           by the office and kept here as the permanent file. */
        savedWorkOrders: [],
        dailyProgress: [],
        safetySignoffs: [],
        crewLog: [],
        crewStatsNotes: [],
        documents: [],
        quoteRequests: [],
        receipts: [],
        companyReviews: [],
        crewReviews: [],
        outsidePartnerReviews: [],
        schedule: { tasks: [], imports: [], settings: {} },
        roofStudio: { current: null, saved: [] }
      }
    };
  }
  var state = null;
  var MAX_STORAGE_BYTES = 100 * 1024 * 1024;
  var STORAGE_MB = Math.round(MAX_STORAGE_BYTES / 1048576);
  var IDB_NAME = "tsf-demo-store";
  var IDB_STORE = "kv";
  var IDB_KEY = "state";
  var MIRROR_LIMIT = 4 * 1024 * 1024;
  /* The phone keeps its copy in parts: the rest of the office, then the
     customers, jobs and invoices each in their own record. Opening reads and
     parses the rest first, and the big lists follow a moment later, so a phone
     with hundreds of staff is not left parsing every record before it draws. */
  var PART_KEYS = { customers: "part:customers", workOrders: "part:workOrders", invoices: "part:invoices", employees: "part:employees" };
  var partsLoaded = false;
  var partsPending = false;
  /* The company reset (blankCompanyData) must not run against empty lists.
     If the big lists have not arrived yet, it waits for them. */
  var resetPending = false;
  var idbReady = false;
  var idbBroken = false;
  function splitParts(s2) {
    const rest = { ...(s2 || {}) };
    const parts = {
      customers: Array.isArray(rest.customers) ? rest.customers : [],
      workOrders: Array.isArray(rest.roofing && rest.roofing.workOrders) ? rest.roofing.workOrders : [],
      invoices: Array.isArray(rest.invoices) ? rest.invoices : []
    };
    // One customer is one record, however many times a staff login or an
    // older save added them. The record with the first copy is kept.
    const seenEmails = /* @__PURE__ */ new Set();
    parts.customers = parts.customers.filter((c) => {
      const email = String((c && c.email) || "").toLowerCase();
      if (!email) return true;
      if (seenEmails.has(email)) return false;
      seenEmails.add(email);
      return true;
    });
    rest.customers = [];
    rest.invoices = [];
    rest.roofing = { ...(rest.roofing || {}), workOrders: [] };
    rest.payroll = { ...(rest.payroll || {}), employees: [] };
    return { rest, parts };
  }
  function carriesLists(s2) {
    return Boolean(Array.isArray(s2.customers) && s2.customers.length || Array.isArray(s2.roofing && s2.roofing.workOrders) && s2.roofing.workOrders.length || Array.isArray(s2.invoices) && s2.invoices.length || Array.isArray(s2.payroll && s2.payroll.employees) && s2.payroll.employees.length);
  }
  /* A phone reading only the rest of the office has no lists yet. The reset
     is held back until the parts are read, so it never seeds sample records
     on top of the real ones. */
  function applyCompanyReset(s2) {
    if (carriesLists(s2)) zeroCompanyState(s2);
    else resetPending = true;
  }
  async function loadParts(s2) {
    try {
      const [customers, workOrders, invoices, employees] = await Promise.all([idbGet(PART_KEYS.customers), idbGet(PART_KEYS.workOrders), idbGet(PART_KEYS.invoices), idbGet(PART_KEYS.employees)]);
      if (Array.isArray(customers)) s2.customers = customers;
      // Reading the office back must never show one customer twice, even if a
      // save in the past left two records with the same email.
      if (Array.isArray(s2.customers)) {
        const seen = /* @__PURE__ */ new Set();
        s2.customers = s2.customers.filter((c) => {
          const email = String((c && c.email) || "").toLowerCase();
          if (!email) return true;
          if (seen.has(email)) return false;
          seen.add(email);
          return true;
        });
      }
      if (Array.isArray(invoices)) s2.invoices = invoices;
      s2.roofing = { ...(s2.roofing || {}), workOrders: Array.isArray(workOrders) ? workOrders : [] };
      s2.payroll = { ...(s2.payroll || {}), employees: Array.isArray(employees) ? employees : [] };
      partsLoaded = true;
      partsPending = false;
      if (resetPending) {
        resetPending = false;
        zeroCompanyState(s2);
      }
      try {
        normalizeCustomers(s2);
      } catch (err) {
      }
      try {
        normalizeJobPlaces(s2);
      } catch (err) {
      }
      try {
        normalizeInstalledProgress(s2);
      } catch (err) {
      }
      try {
        normalizePayroll(s2);
      } catch (err) {
      }
      try {
        normalizeTakeoffs(s2);
      } catch (err) {
      }
      try {
        await seedTrialAccounts(s2);
      } catch (err) {
      }
      save();
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    } catch (err) {
      // The big lists could not be read back yet. They are not treated as
      // empty: nothing writes over them and nothing is sent to the server
      // until they are read, so a slow disk cannot lose the customers or jobs.
      partsPending = true;
      partsLoaded = false;
      setTimeout(() => {
        if (partsPending) loadParts(s2);
      }, 3000);
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    }
  }
  var dbPromise = null;
  var hydrated = false;
  var saveTimer = null;
  var cloudOn = false;
  var cloudTimer = null;
  var cloudInFlight = false;
  var cloudQueued = false;
  var lastCloud = "";
  var cloudRev = 0;
  /* The server revision this device last reconciled with the office copy. A
     save of its own moves cloudRev (the base for the next save), but that
     answer can sit over a newer revision that also holds someone else's
     change. Only a read of the office copy moves this marker, so the live
     refresh still sees another person's change after this device has saved. */
  var syncedRev = 0;
  var CLOUD_DELAY = 900;
  var openDb = () => {
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        if (typeof indexedDB === "undefined") {
          reject(new Error("IndexedDB unavailable"));
          return;
        }
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains(IDB_STORE)) req.result.createObjectStore(IDB_STORE);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
        req.onblocked = () => reject(new Error("IndexedDB is blocked by another tab"));
        setTimeout(() => reject(new Error("IndexedDB did not answer in time")), 1500);
      }).catch((err) => {
        dbPromise = null;
        throw err;
      });
    }
    return dbPromise;
  };
  var idbGet = async (key) => {
    const db = await openDb();
    return Promise.race([
      new Promise((resolve, reject) => {
        const req = db.transaction(IDB_STORE, "readonly").objectStore(IDB_STORE).get(key);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      }),
      new Promise((resolve) => setTimeout(() => resolve(null), 1200))
    ]);
  };
  var idbPut = async (key, value) => {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  };
  var idbClear = async () => {
    const db = await openDb();
    return new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).clear();
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  };
  function tidyPlaces() {
    normalizeJobPlaces(state);
    return state;
  }
  function retireBundleBonus(s2) {
    const r = s2 && s2.roofing;
    if (!r) return s2;
    if (!Number.isFinite(Number(r.lifetimeBundles))) {
      const awards = (r.bundleBonus && Array.isArray(r.bundleBonus.history) ? r.bundleBonus.history : []).slice().sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0));
      const last = awards[0];
      const base = Number(last && last.bundles) || 0;
      const since = String(last && last.at || "").slice(0, 10);
      const extra = since ? (r.series && Array.isArray(r.series.bundles) ? r.series.bundles : []).filter((x) => x.date > since).reduce((n4, x) => n4 + (Number(x.value) || 0), 0) : 0;
      const loggedBundles = (r.workOrders || []).reduce((n4, w) => {
        if (w.trade && w.trade !== "roofing") return n4;
        return n4 + Object.values(w.installed || {}).reduce((a, v) => a + (Number(v) || 0), 0);
      }, 0);
      r.lifetimeBundles = base + extra || loggedBundles;
    }
    delete r.bundleBonus;
    const text = (x) => [x && x.title, x && x.body, x && x.action, x && x.outcome, x && x.note].filter(Boolean).join(" ");
    const bundleReward = (x) => /\bbundles?\s+(?:bonus|milestone)\b/i.test(text(x)) || /\b(?:bonus|milestone)\b[^.]{0,40}\bbundles?\b/i.test(text(x)) || /\b(?:10,000|15,000|20,000)\b/i.test(text(x)) && /\bseat\b/i.test(text(x));
    if (Array.isArray(s2.alerts)) s2.alerts = s2.alerts.filter((a) => !bundleReward(a));
    if (Array.isArray(s2.audit)) s2.audit = s2.audit.filter((a) => !bundleReward(a));
    return s2;
  }
  async function hydrate() {
    if (hydrated) return state;
    /* The quick local copy is written at once; the larger store follows a
       moment later. Read the quick copy first, otherwise a reload in that
       moment brings back the older settings and the screen lags behind. */
    try {
      const mirror = localStorage.getItem(KEY);
      if (mirror) {
        const parsedMirror = JSON.parse(mirror);
        if (parsedMirror && [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].includes(parsedMirror.version)) {
          state = load();
          hydrated = true;
          if (carriesLists(state)) partsLoaded = true;
          else partsPending = true;
          await migrateLegacyPasswords(state);
          if (!partsPending) await seedTrialAccounts(state);
          save();
          if (partsPending) loadParts(state);
          return state;
        }
      }
    } catch (err) {
    }
    try {
      const saved = await idbGet(IDB_KEY);
      if (saved && [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].includes(saved.version)) {
        // The larger store answered, so the quick copy can be the small part.
        idbReady = true;
        normalizeInstalledProgress(saved);
        if (!["sales", "contractor", "admin", "customer", "worker"].includes(saved.role)) saved.role = "sales";
        const keptLinks = ["#/roofing", "#/map", "#/auctions", "#/job/", "#/jobs-in-progress", "#/work-orders", "#/subscriptions", "#/contractor-apply", "#/roofing-documents", "#/receipts", "#/support", "#/audit", "#/quote", "#/contract"];
        saved.alerts = (saved.alerts || []).filter((a) => !a.link || keptLinks.some((pre) => String(a.link).startsWith(pre)));
        saved.supportChat = (saved.supportChat || []).filter((m) => !/accounts, cards|banking/i.test(m.body || ""));
        saved.supportChat = saved.supportChat.map((m) => (typeof m.body === "string" && m.body.indexOf("I'm the Tiger Striped assistant") !== -1
          ? { ...m, body: m.body.replace("I'm the Tiger Striped assistant", "I'm Reno, the Tiger Striped assistant") }
          : m));
        if (!saved.supportChat.length) saved.supportChat = [{ from: "ai", at: (/* @__PURE__ */ new Date()).toISOString(), body: "Hi \u2014 I'm Reno, the Tiger Striped assistant. Ask me about auctions, bids, bundle counts, materials, product quality, safety or pay." }];
        if (saved.auth) saved.auth.email = saved.auth.email || "dana.whitfield@tigerstriped.ca";
        Object.assign(saved, scrubLegacyCopy(saved));
        normalizeCustomers(saved);
        normalizeShopNames(saved);
        normalizeOldCompanyNames(saved);
        normalizeReferrals(saved);
        try {
          normalizeJobPlaces(saved);
        } catch (err) {
          console.warn("Could not tidy saved addresses", err);
        }
        if (!saved.cleanSlate) blankCompanyData(saved);
        if (saved.version < 14) topUpAuctions(saved);
        normalizeRoofingLists(saved);
        normalizePayroll(saved);
        if (!saved.cleanSlate) normalizeTakeoffs(saved);
        saved.version = 15;
        refreshAuctionWindows(saved);
        try {
          normalizeWeather(saved);
        } catch {
        }
        try {
          normalizeSubscriptions(saved);
        } catch {
        }
        try {
          normalizeBidFees(saved);
        } catch {
        }
        normalizeTigerStore(saved);
        applyCompanyReset(saved);
        retireBundleBonus(saved);
        state = saved;
        hydrated = true;
        if (carriesLists(state)) partsLoaded = true;
        else partsPending = true;
        await migrateLegacyPasswords(state);
        if (!partsPending) await seedTrialAccounts(state);
        save();
        if (partsPending) loadParts(state);
        return state;
      }
    } catch (err) {
      console.warn("IndexedDB unavailable, using localStorage", err);
    }
    const s2 = load();
    /* No older copy exists, so the empty lists are complete and a new record
       (a customer sign-up, for one) must be written to the parts store. */
    partsLoaded = true;
    partsPending = false;
    hydrated = true;
    await migrateLegacyPasswords(s2);
    await seedTrialAccounts(s2);
    save();
    return s2;
  }
  var normalizeRoofPitch = (s2) => {
    (s2?.roofing?.workOrders || []).forEach((w) => {
      if (!isRoofJob(w)) return;
      const pitch = Number(w.pitch);
      w.pitch = Number.isFinite(pitch) ? Math.min(12, Math.max(2, Math.round(pitch * 10) / 10)) : 6;
    });
  };
  var normalizeMonthlyFees = (s2) => {
    if (!s2) return;
    s2.transactions = s2.transactions || [];
    const rows = [
      ["TX-FEE-CHQ", "acc-chequing", "Monthly account fee \u2014 Everyday Chequing", stamp(9, 8, 5)],
      ["TX-FEE-SAV", "acc-savings", "Monthly account fee \u2014 High-Interest Savings", stamp(9, 8, 6)]
    ];
    rows.forEach(([id, accountId, merchant, at]) => {
      if (s2.transactions.some((t) => t.id === id)) return;
      s2.transactions.push({ id, accountId, cardId: null, merchant, category: "Fees", amount: -9, channel: "fee", status: "posted", at, note: "Monthly account fee \xB7 $9.00", authCode: "AFEE09" });
    });
    s2.transactions.sort((a, b) => new Date(b.at) - new Date(a.at));
  };
  var normalizeSales = (s2) => {
    if (!s2) return;
    if (!Array.isArray(s2.saleHistory)) s2.saleHistory = [];
    if (!["manual", "auto"].includes(s2.appMode)) s2.appMode = "manual";
    if (s2.saleRoom && typeof s2.saleRoom !== "object") s2.saleRoom = null;
  };
  var normalizeToolDelivery = (s2) => {
    if (!s2) return;
    if (!s2.toolDelivery || typeof s2.toolDelivery !== "object") s2.toolDelivery = { applications: [], requests: [], documents: [], counters: {}, driverViewId: "" };
    const tl = s2.toolDelivery;
    if (!Array.isArray(tl.applications)) tl.applications = [];
    if (!Array.isArray(tl.requests)) tl.requests = [];
    if (!Array.isArray(tl.documents)) tl.documents = [];
    if (!tl.counters || typeof tl.counters !== "object") tl.counters = {};
    tl.driverViewId = String(tl.driverViewId || "");
  };
  var normalizeStore = (s2) => {
    if (!s2) return;
    normalizeToolDelivery(s2);
    s2.store = s2.store || {};
    if (!Number.isFinite(Number(s2.store.funds))) s2.store.funds = 145e4;
    if (!Array.isArray(s2.store.owned)) s2.store.owned = [];
    if (!s2.store.city) s2.store.city = "Calgary";
    normalizeTigerStore(s2);
    normalizeSeats(s2);
    normalizeForemanApps(s2);
    normalizeSalesApps(s2);
    normalizeSolarApps(s2);
    dropSampleApplications(s2);
    dropTrialStaff(s2);
  };
  /* Seeded trial partners are sample staff. They are dropped from a real
  company's staff list, and the seeding above never puts them back. */
  var dropTrialStaff = (s2) => {
    if (!s2 || s2.sampleMode || !Array.isArray(s2.staffAccounts)) return 0;
    const before = s2.staffAccounts.length;
    /* The ten demonstration logins are kept even in a real company; they are how
       the office tries a bid or a sales step without inventing a person. */
    s2.staffAccounts = s2.staffAccounts.filter((a) => !(a && a.trial === true && !a.testAccount));
    return before - s2.staffAccounts.length;
  };
  /* Example applicants belong to the sample company only. A real company's
  pipeline shows the people who actually applied. */
  var dropSampleApplications = (s2) => {
    if (!s2 || s2.sampleMode || !Array.isArray(s2.contractorApplications)) return 0;
    const before = s2.contractorApplications.length;
    s2.contractorApplications = s2.contractorApplications.filter((a) => !(a && a.seeded));
    return before - s2.contractorApplications.length;
  };
  var FOREMAN_SEED = [
    {
      id: "CA-2026-001",
      company: "Bow Valley Roofing",
      contact: "Curtis Halloran",
      city: "Cochrane",
      yearsForeman: 18,
      crew: 7,
      email: "curtis@bowvalleyroofing.ca",
      phone: "403 555 0184",
      submittedDays: 2,
      photos: ["bow-valley-hip-roof-1.jpg", "bow-valley-tear-off-2.jpg", "bow-valley-flashing-3.jpg", "bow-valley-complete-4.jpg"],
      reviews: ["Dana K., Sep 2026 \u2014 Curtis re-roofed our bungalow in two days and cleaned the yard better than he found it.", "Rob & Ellie M., Jul 2026 \u2014 Straight answers about the decking, no surprises on the invoice.", "Priya S., May 2026 \u2014 Third roof he has done for our family. Would not call anyone else."],
      reviewLink: "https://g.page/bow-valley-roofing",
      proof: "foreman-reference-letter-2019.pdf",
      meetingTime: "Next week \u2014 video call"
    },
    {
      id: "CA-2026-002",
      company: "Prairie Ridge Exteriors",
      contact: "Melissa Ducharme",
      city: "Red Deer",
      yearsForeman: 12,
      crew: 5,
      email: "melissa@prairieridge.ca",
      phone: "403 555 0233",
      submittedDays: 3,
      photos: ["prairie-ridge-gable-1.jpg", "prairie-ridge-underlay-2.jpg", "prairie-ridge-ridge-cap-3.jpg"],
      reviews: ["Grant T., Aug 2026 \u2014 Melissa kept us updated every day and the crew was polite and tidy.", "Alicia W., Jun 2026 \u2014 Caught a soft spot in the sheathing and showed me photos before fixing it.", "Harman B., Apr 2026 \u2014 Fair price, good work, came back to check the flashing after the first big rain."],
      reviewLink: "https://facebook.com/prairieridgeexteriors",
      proof: "red-deer-employment-record.pdf",
      meetingTime: "This week \u2014 video call"
    },
    {
      id: "CA-2026-003",
      company: "Summit Line Roofing",
      contact: "Devon MacIntyre",
      city: "Grande Prairie",
      yearsForeman: 22,
      crew: 11,
      email: "devon@summitlineroofing.ca",
      phone: "780 555 0177",
      submittedDays: 4,
      photos: ["summit-line-commercial-1.jpg", "summit-line-steep-slope-2.jpg", "summit-line-crew-3.jpg", "summit-line-membrane-4.jpg", "summit-line-finish-5.jpg"],
      reviews: ["Kyle R., Sep 2026 \u2014 Devon ran a 14-square job with a nine-man crew and still finished a day early.", "Sandra L., Jul 2026 \u2014 Handled a call-back in 48 hours, no argument, no charge.", "Mohammed A., Mar 2026 \u2014 Best organized site I have seen in Grande Prairie."],
      reviewLink: "https://g.page/summit-line-roofing",
      proof: "foreman-licence-and-letter.pdf",
      meetingTime: "In person \u2014 Calgary office"
    },
    {
      id: "CA-2026-004",
      company: "Lakeland Shingle & Slate",
      contact: "Trevor Nkemelu",
      city: "Cold Lake",
      yearsForeman: 15,
      crew: 6,
      email: "trevor@lakelandshingle.ca",
      phone: "780 555 0119",
      submittedDays: 5,
      photos: ["lakeland-slate-1.jpg", "lakeland-ice-dam-2.jpg", "lakeland-ventilation-3.jpg"],
      reviews: ["Nicole F., Aug 2026 \u2014 Trevor explained the ice damming problem properly and fixed the cause, not just the symptom.", "Derek P., May 2026 \u2014 Crew showed up at 7 sharp and the roof was watertight before the rain.", "Yvonne C., Feb 2026 \u2014 Straight shooter. Told me I did not need a full replacement yet."],
      reviewLink: "https://g.page/lakeland-shingle-slate",
      proof: "cold-lake-foreman-record.pdf",
      meetingTime: "Next week \u2014 video call"
    },
    {
      id: "CA-2026-005",
      company: "Foothills Metal & Shingle",
      contact: "Janelle Bouchard",
      city: "Okotoks",
      yearsForeman: 10,
      crew: 4,
      email: "janelle@foothillsmetal.ca",
      phone: "403 555 0266",
      submittedDays: 6,
      photos: ["foothills-metal-1.jpg", "foothills-seam-2.jpg", "foothills-snow-guard-3.jpg"],
      reviews: ["Craig H., Sep 2026 \u2014 Janelle was on site every day and the metal work is dead straight.", "Marlene D., Jun 2026 \u2014 Small crew but they worked clean and finished when she said they would.", "Theo V., Mar 2026 \u2014 She caught a venting issue the last roofer missed."],
      reviewLink: "https://facebook.com/foothillsmetalshingle",
      proof: "okotoks-foreman-letter.pdf",
      meetingTime: "This week \u2014 video call"
    }
  ];
  /* Tiger Striped Store: the catalogue and its mail orders. Existing items keep
     their edited prices, options and shelf state; a new workspace gets the
     seeded Tiger Striped items. */
  /* Watches used to be seeded in the thousands of dollars. Seed version 3 moves
     any watch still at its old seed price into the $200 to $2,000 range. A watch
     the office priced or edited by hand is left alone. */
  var tsOldWatchSeedPrices = {
    "ts-watch-steel-rose": 16900, "ts-watch-rose-gold": 27500, "ts-watch-two-tone": 17900,
    "ts-watch-rose-multi": 34500, "ts-watch-yellow-gold": 38500, "ts-watch-steel-multi": 18900,
    "ts-tiger-watch": 9500, "ts-watch-black-gold": 13500, "ts-watch-diamond-steel": 42500,
    "ts-watch-diamond-rose": 74500, "ts-watch-diamond-yellow": 112500
  };
  var normalizeTigerStore = (s2) => {
    if (!s2) return;
    const held = s2.tigerStore && typeof s2.tigerStore === "object" ? s2.tigerStore : {};
    const seed = typeof tigerStoreSeedItems === "function" ? tigerStoreSeedItems() : [];
    const seedPhotos = new Map(seed.map((item) => [String(item.id), item.photo || ""]));
    const seedById = new Map(seed.map((item) => [String(item.id), item]));
    const heldVersion = Math.max(1, Number(held.seedVersion) || 1);
    const hasHeldItems = Array.isArray(held.items) && held.items.length > 0;
    const items = hasHeldItems ? held.items.slice() : seed;
    /* New seed items join a saved shelf once. A saved shelf still on seed
       version 1 also picks up the seeded prices that were blank before. */
    if (hasHeldItems) {
      seed.forEach((seedItem) => {
        if (seedItem && seedItem.id && !items.some((it) => it && String(it.id) === String(seedItem.id))) items.push({ ...seedItem });
      });
    }
    s2.tigerStore = {
      items: items.filter((item) => item && item.id).map((item) => {
        const groups = item.sizeGroups && typeof item.sizeGroups === "object" ? item.sizeGroups : {};
        const clean = (list2) => (Array.isArray(list2) ? list2 : String(list2 || "").split(/[\n,]+/)).map((s) => String(s || "").trim()).filter(Boolean);
        const male = clean(groups.Male);
        const female = clean(groups.Female);
        const stockRaw = item.stock;
        const stockNum = stockRaw === null || stockRaw === undefined || stockRaw === "" ? null : Number(stockRaw);
        const stock = stockNum !== null && Number.isFinite(stockNum) && stockNum >= 0 && Math.round(stockNum) === stockNum ? stockNum : null;
        const savedPhoto = item.photo && typeof item.photo === "string" ? item.photo.slice(0, 1200000) : "";
        const seedPhoto = seedPhotos.get(String(item.id)) || "";
        const photo = savedPhoto || (item.photoRemoved !== true ? seedPhoto : "");
        const seedItem = seedById.get(String(item.id));
        const fillSeed = hasHeldItems && heldVersion < 2 && Boolean(seedItem);
        let price = typeof tigerStoreCash === "function" ? tigerStoreCash(item.price) : (Number(item.price) > 0 ? round2(Number(item.price)) : null);
        let xp = typeof tigerStoreXp === "function" ? tigerStoreXp(item.xp) : (Number(item.xp) > 0 ? Math.round(Number(item.xp)) : null);
        if (fillSeed && price === null) price = typeof tigerStoreCash === "function" ? tigerStoreCash(seedItem.price) : (Number(seedItem.price) > 0 ? round2(Number(seedItem.price)) : null);
        if (fillSeed && xp === null) xp = typeof tigerStoreXp === "function" ? tigerStoreXp(seedItem.xp) : (Number(seedItem.xp) > 0 ? Math.round(Number(seedItem.xp)) : null);
        const watchMigrate = heldVersion < 3 && Boolean(seedItem) && seedItem.category === "Watches" && tsOldWatchSeedPrices[String(item.id)] !== undefined && Number(item.price) === tsOldWatchSeedPrices[String(item.id)] && !item.updatedAt;
        if (watchMigrate) {
          price = typeof tigerStoreCash === "function" ? tigerStoreCash(seedItem.price) : round2(Number(seedItem.price));
          xp = typeof tigerStoreXp === "function" ? tigerStoreXp(seedItem.xp) : Math.round(Number(seedItem.xp));
        }
        const cleanSpecs = (raw) => (Array.isArray(raw) ? raw : String(raw || "").split(/\r?\n/)).map((line) => String(line || "").trim().slice(0, 140)).filter(Boolean).slice(0, 20);
        let specs = cleanSpecs(item.specs);
        if (!specs.length && seedItem && Array.isArray(seedItem.specs) && (watchMigrate || (!item.updatedAt && seedItem.category === "Watches"))) specs = seedItem.specs.slice();
        const photoOk = (raw) => {
          const s = String(raw || "").trim();
          if (!s) return "";
          return /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(s) || /^\/api\/photo\/[\w.-]+$/.test(s) || /^(\.\/|\/)photos\/store-[\w-]+\.(jpg|png|webp)$/i.test(s) ? s.slice(0, 1200000) : "";
        };
        const photos = (Array.isArray(item.photos) ? item.photos : []).map(photoOk).filter(Boolean).slice(0, 4);
        const description = watchMigrate && seedItem.description ? String(seedItem.description) : String(item.description || "");
        return {
          ...item,
          id: String(item.id),
          name: String(item.name || "Tiger Striped item"),
          category: TS_STORE_CATEGORIES.includes(item.category) ? item.category : (item.category || "Other"),
          description,
          specs,
          price,
          xp,
          stock,
          lowStockAt: (() => { const lvl = Number(item.lowStockAt); return Number.isFinite(lvl) && lvl >= 1 && lvl <= 999 && Math.round(lvl) === lvl ? lvl : 3; })(),
          photo,
          photos,
          sizeGroups: { Male: male.length ? male : ["One size"], Female: female.length ? female : ["One size"] },
          active: item.active !== false
        };
      }),
      orders: Array.isArray(held.orders) ? held.orders.filter(Boolean) : [],
      carts: (() => {
        const raw = held.carts && typeof held.carts === "object" && !Array.isArray(held.carts) ? held.carts : {};
        const out = {};
        Object.keys(raw).forEach((email) => {
          const rows = Array.isArray(raw[email]) ? raw[email] : [];
          const cleanRows = rows.filter((row) => row && row.itemId).map((row) => {
            const qtyNum = Math.round(Number(row.qty));
            return {
              itemId: String(row.itemId),
              gender: String(row.gender || "Male"),
              size: String(row.size || ""),
              pay: row.pay === "xp" ? "xp" : "cash",
              qty: Number.isFinite(qtyNum) && qtyNum > 0 ? Math.min(20, qtyNum) : 1
            };
          }).slice(0, 60);
          if (cleanRows.length) out[String(email)] = cleanRows;
        });
        return out;
      })(),
      savedAddresses: (() => {
        const raw = Array.isArray(held.savedAddresses) ? held.savedAddresses : [];
        const out = [];
        const seen = /* @__PURE__ */ new Set();
        raw.forEach((row, i) => {
          if (!row) return;
          const email = String(row.email || "").trim().toLowerCase();
          const name = String(row.name || "").trim().slice(0, 80);
          const street = String(row.street || "").trim().slice(0, 120);
          const city = String(row.city || "").trim().slice(0, 80);
          const province = String(row.province || "Alberta").trim().slice(0, 40);
          const postal = String(row.postal || "").trim().slice(0, 20);
          if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !street) return;
          const key = [email, name, street, city, province, postal].join("|").toLowerCase();
          if (seen.has(key)) return;
          seen.add(key);
          out.push({ id: String(row.id || `TSA-${i + 1}`), email, label: String(row.label || "").trim().slice(0, 40), name, street, city, province, postal, phone: String(row.phone || "").trim().slice(0, 40), at: typeof row.at === "string" ? row.at : "" });
        });
        return out.slice(-200);
      })(),
      lowStockEmailAt: typeof held.lowStockEmailAt === "string" ? held.lowStockEmailAt : "",
      lowStockEmailDay: /^\d{4}-\d{2}-\d{2}$/.test(String(held.lowStockEmailDay || "")) ? String(held.lowStockEmailDay) : "",
      lowStockEmailTo: String(held.lowStockEmailTo || ""),
      lowStockEmailId: String(held.lowStockEmailId || ""),
      lowStockEmailCount: Number(held.lowStockEmailCount) || 0,
      lowStockEmailError: String(held.lowStockEmailError || ""),
      restockEmailAt: typeof held.restockEmailAt === "string" ? held.restockEmailAt : "",
      restockEmailTo: String(held.restockEmailTo || ""),
      restockEmailCount: Number(held.restockEmailCount) || 0,
      restockEmailError: String(held.restockEmailError || ""),
      backInStock: (() => {
        const raw = Array.isArray(held.backInStock) ? held.backInStock : [];
        const seen = /* @__PURE__ */ new Set();
        const out = [];
        raw.forEach((row) => {
          if (!row || !row.itemId || !row.email) return;
          const email = String(row.email).trim().toLowerCase();
          const key = String(row.itemId) + "|" + email;
          if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || seen.has(key)) return;
          seen.add(key);
          out.push({
            itemId: String(row.itemId),
            email,
            name: String(row.name || "").slice(0, 80),
            role: String(row.role || "").slice(0, 20),
            at: typeof row.at === "string" ? row.at : "",
            lastError: String(row.lastError || ""),
            lastTryAt: typeof row.lastTryAt === "string" ? row.lastTryAt : ""
          });
        });
        return out.slice(-500);
      })(),
      lowStockSummaryAt: typeof held.lowStockSummaryAt === "string" ? held.lowStockSummaryAt : "",
      lowStockSummaryTo: String(held.lowStockSummaryTo || ""),
      lowStockSummaryCount: Number(held.lowStockSummaryCount) || 0,
      lowStockSummaryId: String(held.lowStockSummaryId || ""),
      lowStockSummaryError: String(held.lowStockSummaryError || ""),
      monthlyReportMonth: /^\d{4}-(0[1-9]|1[0-2])$/.test(String(held.monthlyReportMonth || "")) ? String(held.monthlyReportMonth) : "",
      monthlyReportAt: String(held.monthlyReportAt || ""),
      monthlyReportTo: String(held.monthlyReportTo || ""),
      monthlyReportId: String(held.monthlyReportId || ""),
      monthlyReportError: String(held.monthlyReportError || ""),
      monthlyReportOrders: Math.max(0, Math.round(Number(held.monthlyReportOrders) || 0)),
      monthlyReportCash: round2(Math.max(0, Number(held.monthlyReportCash) || 0)),
      monthlyReportReturns: Math.max(0, Math.round(Number(held.monthlyReportReturns) || 0)),
      monthlyReportRestock: Math.max(0, Math.round(Number(held.monthlyReportRestock) || 0)),
      discountCodes: (() => {
        const raw = Array.isArray(held.discountCodes) ? held.discountCodes : [];
        const seenCodes = /* @__PURE__ */ new Set();
        const out = [];
        raw.forEach((row, i) => {
          if (!row) return;
          const code = String(row.code || "").trim().toUpperCase().replace(/\s+/g, "");
          if (!/^[A-Z0-9][A-Z0-9_-]{1,19}$/.test(code) || seenCodes.has(code)) return;
          const kind = row.kind === "cash" ? "cash" : "percent";
          const num = Number(row.value);
          if (!Number.isFinite(num) || num <= 0) return;
          const value = kind === "percent" ? Math.min(100, Math.round(num)) : round2(Math.min(100000, num));
          if (value <= 0) return;
          seenCodes.add(code);
          out.push({
            id: String(row.id || `TSD-${i + 1}`),
            code,
            kind,
            value,
            active: row.active !== false,
            uses: Math.max(0, Math.round(Number(row.uses) || 0)),
            lastUsedAt: typeof row.lastUsedAt === "string" ? row.lastUsedAt : "",
            createdAt: typeof row.createdAt === "string" ? row.createdAt : "",
            updatedAt: typeof row.updatedAt === "string" ? row.updatedAt : ""
          });
        });
        return out.slice(-200);
      })(),
      cartCodes: (() => {
        const raw = held.cartCodes && typeof held.cartCodes === "object" && !Array.isArray(held.cartCodes) ? held.cartCodes : {};
        const out = {};
        Object.keys(raw).slice(0, 300).forEach((key) => {
          const code = String(raw[key] || "").trim().toUpperCase();
          if (/^[A-Z0-9][A-Z0-9_-]{1,19}$/.test(code)) out[String(key)] = code;
        });
        return out;
      })(),
      ads: (() => {
        const raw = Array.isArray(held.ads) ? held.ads : [];
        const allowedPages = ["store", "welcome", "partners", "auctions", "customer"];
        const fonts = ["Arial", "Georgia", "Trebuchet MS", "Impact", "Courier New", "Verdana"];
        const color = (v, fb) => /^#[0-9a-f]{6}$/i.test(String(v || "")) ? String(v).toLowerCase() : fb;
        const media = (v, kinds, max) => {
          const text = typeof v === "string" ? v : "";
          if (!text || text.length > max) return "";
          const dataRules = {
            image: /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/i,
            video: /^data:video\/(mp4|webm|ogg|quicktime);base64,[A-Za-z0-9+/=]+$/i,
            audio: /^data:audio\/(mpeg|mp3|wav|x-wav|ogg|mp4|m4a|x-m4a|aac|webm);base64,[A-Za-z0-9+/=]+$/i
          };
          if (kinds.some((kind) => dataRules[kind] && dataRules[kind].test(text))) return text;
          if (/^(\.\/)?photos\/[\w.-]+\.(jpg|jpeg|png|webp|gif|webm|mp4|ogv|ogg|mov|mp3|wav|m4a|aac)$/i.test(text)) return text;
          if (/^\/api\/photo\/p-[a-f0-9]{24}\.(jpg|jpeg|png|webp|gif|mp4|webm|ogv|ogg|mov|mp3|wav|m4a|aac)$/i.test(text)) return text;
          return "";
        };
        const counter = (v) => {
          const n = Math.trunc(Number(v));
          return Number.isFinite(n) && n > 0 ? Math.min(n, 1000000000) : 0;
        };
        const bucket = (b) => ({
          impressions: counter(b?.impressions ?? b?.views),
          clicks: counter(b?.clicks),
          ctaClicks: counter(b?.ctaClicks),
          videoPlays: counter(b?.videoPlays)
        });
        const metrics = (m) => {
          const out = {
            impressions: counter(m?.impressions ?? m?.views),
            clicks: counter(m?.clicks),
            ctaClicks: counter(m?.ctaClicks),
            videoPlays: counter(m?.videoPlays),
            byPage: {},
            byVariant: { A: bucket(m?.byVariant?.A), B: bucket(m?.byVariant?.B) },
            daily: {},
            updatedAt: typeof m?.updatedAt === "string" ? m.updatedAt.slice(0, 40) : ""
          };
          if (m?.byPage && typeof m.byPage === "object" && !Array.isArray(m.byPage)) {
            Object.keys(m.byPage).forEach((page) => {
              if (allowedPages.includes(page)) out.byPage[page] = bucket(m.byPage[page]);
            });
          }
          if (m?.daily && typeof m.daily === "object" && !Array.isArray(m.daily)) {
            Object.keys(m.daily).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort().slice(-60).forEach((d) => {
              out.daily[d] = bucket(m.daily[d]);
            });
          }
          return out;
        };
        return raw.filter((a) => a && a.id && a.contractorId).slice(-100).map((a) => {
          const pages = (Array.isArray(a.pages) ? a.pages : []).map(String).filter((v, i, arr) => allowedPages.includes(v) && arr.indexOf(v) === i).slice(0, 5);
          return {
            id: String(a.id),
            contractorId: String(a.contractorId),
            advertiserKind: a.advertiserKind === "customer" ? "customer" : "partner",
            business: String(a.business || "").slice(0, 120),
            advertiserEmail: String(a.advertiserEmail || "").slice(0, 120),
            headline: String(a.headline || "").slice(0, 120),
            text: String(a.text || "").slice(0, 800),
            cta: String(a.cta || "").slice(0, 60),
            font: fonts.includes(a.font) ? a.font : "Arial",
            bg: color(a.bg, "#fff4e6"),
            ink: color(a.ink, "#23150c"),
            accent: color(a.accent, "#ff6b1a"),
            image: media(a.image, ["image"], 2500000),
            imageName: String(a.imageName || "").slice(0, 120),
            video: media(a.video, ["video"], 8600000),
            videoName: String(a.videoName || "").slice(0, 120),
            videoPoster: media(a.videoPoster, ["image"], 2500000),
            videoPosterAt: Number.isFinite(Number(a.videoPosterAt)) && Number(a.videoPosterAt) >= 0 ? Math.min(300, Number(a.videoPosterAt)) : 0,
            audio: media(a.audio, ["audio"], 4200000),
            audioName: String(a.audioName || "").slice(0, 120),
            pages,
            active: a.active !== false,
            version: Math.max(1, Math.trunc(Number(a.version) || 1)),
            updatedBy: String(a.updatedBy || "").slice(0, 120),
            status: ["draft", "in review", "approved", "rejected"].includes(a.status) ? a.status : (a.active === false ? "approved" : "approved"),
            goal: {
              objective: String(a.goal?.objective || "More leads").slice(0, 60),
              offer: String(a.goal?.offer || "").slice(0, 160)
            },
            audience: {
              group: String(a.audience?.group || "Homeowners").slice(0, 60),
              area: String(a.audience?.area || "").slice(0, 120)
            },
            schedule: {
              startDate: /^\d{4}-\d{2}-\d{2}$/.test(String(a.schedule?.startDate || "")) ? String(a.schedule.startDate) : "",
              endDate: /^\d{4}-\d{2}-\d{2}$/.test(String(a.schedule?.endDate || "")) ? String(a.schedule.endDate) : "",
              quietStart: /^\d{2}:\d{2}$/.test(String(a.schedule?.quietStart || "")) ? String(a.schedule.quietStart) : "22:00",
              quietEnd: /^\d{2}:\d{2}$/.test(String(a.schedule?.quietEnd || "")) ? String(a.schedule.quietEnd) : "06:00"
            },
            formats: (Array.isArray(a.formats) ? a.formats : ["feed", "story", "short", "search", "banner", "email"]).map(String).filter((v, i, arr) => ["feed", "story", "short", "search", "banner", "email"].includes(v) && arr.indexOf(v) === i),
            submittedAt: typeof a.submittedAt === "string" ? a.submittedAt : "",
            approvedAt: typeof a.approvedAt === "string" ? a.approvedAt : "",
            approvedBy: String(a.approvedBy || "").slice(0, 120),
            rejectedAt: typeof a.rejectedAt === "string" ? a.rejectedAt : "",
            rejectionReason: String(a.rejectionReason || "").slice(0, 500),
            reviewComment: String(a.reviewComment || "").slice(0, 500),
            abTest: {
              enabled: a.abTest?.enabled === true,
              headlineB: String(a.abTest?.headlineB || "").slice(0, 120),
              imageB: media(a.abTest?.imageB, ["image"], 2500000),
              imageBName: String(a.abTest?.imageBName || "").slice(0, 120),
              videoB: media(a.abTest?.videoB, ["video"], 8600000),
              videoBName: String(a.abTest?.videoBName || "").slice(0, 120),
              videoPosterB: media(a.abTest?.videoPosterB, ["image"], 2500000),
              videoPosterBAt: Number.isFinite(Number(a.abTest?.videoPosterBAt)) && Number(a.abTest?.videoPosterBAt) >= 0 ? Math.min(300, Number(a.abTest?.videoPosterBAt)) : 0
            },
            history: (Array.isArray(a.history) ? a.history : []).slice(-10).map((h) => ({
              version: Math.max(1, Math.trunc(Number(h && h.version) || 1)),
              at: typeof h?.at === "string" ? h.at : "",
              by: String(h?.by || "").slice(0, 120),
              headline: String(h?.headline || "").slice(0, 120),
              pages: (Array.isArray(h?.pages) ? h.pages : []).map(String).filter((v, i, arr) => allowedPages.includes(v) && arr.indexOf(v) === i).slice(0, 5),
              status: ["Paused", "Draft", "In review", "Rejected", "Active"].includes(h?.status) ? h.status : "Active",
              snapshot: h?.snapshot && typeof h.snapshot === "object" ? {
                headline: String(h.snapshot.headline || "").slice(0, 120),
                text: String(h.snapshot.text || "").slice(0, 800),
                cta: String(h.snapshot.cta || "").slice(0, 60),
                font: fonts.includes(h.snapshot.font) ? h.snapshot.font : "Arial",
                bg: color(h.snapshot.bg, "#fff4e6"),
                ink: color(h.snapshot.ink, "#23150c"),
                accent: color(h.snapshot.accent, "#ff6b1a"),
                pages: (Array.isArray(h.snapshot.pages) ? h.snapshot.pages : []).map(String).filter((v, i, arr) => allowedPages.includes(v) && arr.indexOf(v) === i).slice(0, 5),
                goal: { objective: String(h.snapshot.goal?.objective || "").slice(0, 60), offer: String(h.snapshot.goal?.offer || "").slice(0, 160) },
                audience: { group: String(h.snapshot.audience?.group || "").slice(0, 60), area: String(h.snapshot.audience?.area || "").slice(0, 120) },
                schedule: {
                  startDate: /^\d{4}-\d{2}-\d{2}$/.test(String(h.snapshot.schedule?.startDate || "")) ? String(h.snapshot.schedule.startDate) : "",
                  endDate: /^\d{4}-\d{2}-\d{2}$/.test(String(h.snapshot.schedule?.endDate || "")) ? String(h.snapshot.schedule.endDate) : "",
                  quietStart: /^\d{2}:\d{2}$/.test(String(h.snapshot.schedule?.quietStart || "")) ? String(h.snapshot.schedule.quietStart) : "22:00",
                  quietEnd: /^\d{2}:\d{2}$/.test(String(h.snapshot.schedule?.quietEnd || "")) ? String(h.snapshot.schedule.quietEnd) : "06:00"
                },
                formats: (Array.isArray(h.snapshot.formats) ? h.snapshot.formats : []).map(String).filter((v, i, arr) => ["feed", "story", "short", "search", "banner", "email"].includes(v) && arr.indexOf(v) === i),
                abTest: { enabled: h.snapshot.abTest?.enabled === true, headlineB: String(h.snapshot.abTest?.headlineB || "").slice(0, 120) }
              } : null
            })),
            metrics: metrics(a.metrics),
            createdAt: typeof a.createdAt === "string" ? a.createdAt : "",
            updatedAt: typeof a.updatedAt === "string" ? a.updatedAt : "",
            expiresAt: typeof a.expiresAt === "string" ? a.expiresAt : ""
          };
        }).filter((a) => a.pages.length > 0);
      })(),
      adPayments: (() => {
        const raw = Array.isArray(held.adPayments) ? held.adPayments : [];
        return raw.filter((p) => p && p.id).slice(-200).map((p) => ({
          id: String(p.id),
          at: typeof p.at === "string" ? p.at : "",
          contractorId: String(p.contractorId || ""),
          business: String(p.business || "").slice(0, 120),
          amount: round2(Number(p.amount) || 0),
          monthly: round2(Number(p.monthly) || 0),
          gst: round2(Number(p.gst) || 0),
          method: String(p.method || "").slice(0, 30),
          periodDays: Number(p.periodDays) || 365,
          expiresAt: typeof p.expiresAt === "string" ? p.expiresAt : "",
          ...(p.processor ? { processor: String(p.processor).slice(0, 30) } : {}),
          ...(p.stripeSessionId ? { stripeSessionId: String(p.stripeSessionId).slice(0, 200) } : {}),
          ...(p.stripePaymentId ? { stripePaymentId: String(p.stripePaymentId).slice(0, 200) } : {})
        }));
      })(),
      giftCards: (() => {
        const raw = Array.isArray(held.giftCards) ? held.giftCards : [];
        const amounts = [10, 25, 35, 50, 100, 500, 1000];
        const mail = (v) => { const text = String(v || "").trim().toLowerCase(); return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(text) ? text.slice(0, 160) : ""; };
        const seen = new Set();
        const out = [];
        raw.forEach((g) => {
          if (!g || !g.id) return;
          const id = String(g.id).trim().toUpperCase();
          if (!/^TSG-[A-Z0-9-]{6,40}$/.test(id) || seen.has(id)) return;
          const amount = Number(g.amount);
          if (!amounts.includes(amount)) return;
          seen.add(id);
          const status = g.status === "claimed" ? "claimed" : "pending";
          out.push({
            id, amount, status,
            recipientEmail: mail(g.recipientEmail),
            buyerEmail: mail(g.buyerEmail),
            buyerName: String(g.buyerName || "").slice(0, 80),
            createdAt: typeof g.createdAt === "string" ? g.createdAt : "",
            updatedAt: typeof g.updatedAt === "string" ? g.updatedAt : "",
            paymentMethod: g.paymentMethod === "etransfer" ? "etransfer" : "card",
            paymentStatus: String(g.paymentStatus || "Paid").slice(0, 30),
            emailAt: typeof g.emailAt === "string" ? g.emailAt : "",
            emailId: String(g.emailId || "").slice(0, 120),
            emailError: String(g.emailError || "").slice(0, 120),
            claimedByEmail: status === "claimed" ? mail(g.claimedByEmail) : "",
            claimedAt: status === "claimed" && typeof g.claimedAt === "string" ? g.claimedAt : ""
          });
        });
        return out.slice(-1000);
      })(),
      credits: (() => {
        const raw = Array.isArray(held.credits) ? held.credits : [];
        const mail = (v) => { const text = String(v || "").trim().toLowerCase(); return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(text) ? text.slice(0, 160) : ""; };
        const byEmail = new Map();
        raw.forEach((r) => {
          if (!r) return;
          const email = mail(r.email);
          if (!email) return;
          const balance = round2(Math.max(0, Number(r.balance) || 0));
          const existing = byEmail.get(email);
          if (existing) {
            existing.balance = round2(existing.balance + balance);
            existing.totalAdded = round2(existing.totalAdded + Math.max(0, Number(r.totalAdded) || 0));
            existing.totalSpent = round2(existing.totalSpent + Math.max(0, Number(r.totalSpent) || 0));
            return;
          }
          byEmail.set(email, {
            id: String(r.id || uid("TSC")),
            email,
            name: String(r.name || "").slice(0, 80),
            balance,
            totalAdded: round2(Math.max(0, Number(r.totalAdded) || 0)),
            totalSpent: round2(Math.max(0, Number(r.totalSpent) || 0)),
            createdAt: typeof r.createdAt === "string" ? r.createdAt : "",
            updatedAt: typeof r.updatedAt === "string" ? r.updatedAt : ""
          });
        });
        return [...byEmail.values()].slice(-1000);
      })(),
      creditLedger: (() => {
        const raw = Array.isArray(held.creditLedger) ? held.creditLedger : [];
        return raw.filter((e) => e && e.id && e.email).slice(-1000).map((e) => ({
          id: String(e.id),
          at: typeof e.at === "string" ? e.at : "",
          email: String(e.email || "").trim().toLowerCase().slice(0, 160),
          kind: String(e.kind || "").slice(0, 30),
          amount: round2(Number(e.amount) || 0),
          balanceAfter: round2(Math.max(0, Number(e.balanceAfter) || 0)),
          giftCardId: String(e.giftCardId || "").slice(0, 60),
          orderId: String(e.orderId || "").slice(0, 60),
          note: String(e.note || "").slice(0, 200),
          by: String(e.by || "").slice(0, 120)
        }));
      })(),
      stockHistoryWeeks: [4, 8, 12].includes(Number(held.stockHistoryWeeks)) ? Number(held.stockHistoryWeeks) : 4,
      seedVersion: Math.max(3, heldVersion)
    };
    if (typeof premiumEnsure === "function") premiumEnsure(s2);
  };
  var normalizeForemanApps = (s2) => {
    const r = s2?.roofing;
    if (!r) return;
    if (!Array.isArray(s2.contractorApplications)) s2.contractorApplications = [];
    s2.contractorApplications.forEach((a) => {
      a.role = a.role || "contractor";
    });
    if (!s2.sampleMode) return;
    if (s2.contractorApplications.length) return;
    s2.contractorApplications = FOREMAN_SEED.map((seed2, i) => ({
      ...seed2,
      photos: seed2.photos.slice(),
      reviews: seed2.reviews.slice(),
      submitted: addDays(todayISO(), -seed2.submittedDays),
      expected: addDays(todayISO(), 5 - seed2.submittedDays),
      meetingAgreed: true,
      status: "In review",
      seeded: true,
      role: "contractor",
      interview: null,
      decision: null,
      contractorId: null
    }));
  };
  var SALES_SEED = [
    {
      id: "CA-2026-006",
      role: "sales",
      company: "Hailstone Exteriors",
      contact: "Sarah Whitlock",
      city: "Calgary",
      yearsSales: 8,
      crew: 0,
      email: "sarah.whitlock@gmail.com",
      phone: "403 555 0311",
      submittedDays: 1,
      photos: ["sarah-portfolio-1.jpg", "sarah-portfolio-2.jpg"],
      reviews: ["Denise R., Aug 2026 \u2014 Sarah explained the insurance paperwork better than our adjuster did.", "Paul & Kim T., Jun 2026 \u2014 No pressure, no scare tactics, and the quote matched the invoice.", "Inderjit S., Apr 2026 \u2014 She followed up for weeks until the claim came through."],
      reviewLink: "https://g.page/hailstone-exteriors",
      proof: "sales-record-2025.pdf",
      meetingTime: "This week \u2014 video call"
    },
    {
      id: "CA-2026-007",
      role: "sales",
      company: "Capital Roof Works",
      contact: "Dylan Kozak",
      city: "Edmonton",
      yearsSales: 5,
      crew: 0,
      email: "dylan.kozak@outlook.com",
      phone: "780 555 0394",
      submittedDays: 3,
      photos: ["dylan-deal-sheet-1.jpg"],
      reviews: ["Marta G., Sep 2026 \u2014 Dylan measured everything twice and the crew had no surprises.", "Ben O., May 2026 \u2014 Quick to answer texts, even on a Sunday.", "Chloe H., Feb 2026 \u2014 Honest about what our roof did and did not need."],
      reviewLink: "https://facebook.com/capitalroofworks",
      proof: "edmonton-sales-record.pdf",
      meetingTime: "Next week \u2014 video call"
    },
    {
      id: "CA-2026-008",
      role: "sales",
      company: "Red Deer Home Exteriors",
      contact: "Amara Okonkwo",
      city: "Red Deer",
      yearsSales: 11,
      crew: 0,
      email: "amara.okonkwo@rdhe.ca",
      phone: "403 555 0428",
      submittedDays: 5,
      photos: ["amara-portfolio-1.jpg", "amara-portfolio-2.jpg", "amara-portfolio-3.jpg"],
      reviews: ["Lorne P., Aug 2026 \u2014 Amara sold us a roof and then managed the whole job. Rare these days.", "Fatima A., Jul 2026 \u2014 Straight numbers and a written scope before we signed anything.", "Greg M., Mar 2026 \u2014 She talked us out of an upgrade we did not need. That is why we came back."],
      reviewLink: "https://g.page/reddeerhomeexteriors",
      proof: "rdhe-sales-record.pdf",
      meetingTime: "In person \u2014 Calgary office"
    }
  ];
  var normalizeSalesApps = (s2) => {
    if (!Array.isArray(s2.contractorApplications)) s2.contractorApplications = [];
    if (!s2.sampleMode) return;
    SALES_SEED.forEach((seed2) => {
      if (s2.contractorApplications.some((a) => a.id === seed2.id)) return;
      s2.contractorApplications.push({
        ...seed2,
        photos: seed2.photos.slice(),
        reviews: seed2.reviews.slice(),
        submitted: addDays(todayISO(), -seed2.submittedDays),
        expected: addDays(todayISO(), 5 - seed2.submittedDays),
        meetingAgreed: true,
        status: "In review",
        seeded: true,
        interview: null,
        decision: null,
        contractorId: null
      });
    });
  };
  var SOLAR_SEED = [
    {
      id: "CA-2026-021",
      role: "contractor",
      trade: "solar",
      company: "Flux Renewables",
      contact: "Owen Fairbanks",
      city: "Calgary",
      yearsForeman: 12,
      crew: 5,
      email: "owen@fluxrenewables.ca",
      phone: "403 555 0612",
      submittedDays: 1,
      photos: ["flux-array-calgary-1.jpg", "flux-racking-2.jpg", "flux-inverter-3.jpg"],
      reviews: ["Dana K., Aug 2026 \u2014 Owen had our 9 kW array live in three weeks, permits included.", "Sam & Julie P., Jun 2026 \u2014 Clean conduit work, no surprises on the bill.", "Inder S., Apr 2026 \u2014 Came back after the first winter to check production."],
      reviewLink: "https://g.page/flux-renewables",
      proof: "flux-master-electrician-letter.pdf",
      meetingTime: "This week \u2014 video call"
    },
    {
      id: "CA-2026-022",
      role: "contractor",
      trade: "solar",
      company: "Stellar Upgrades",
      contact: "Priya Kang",
      city: "Edmonton",
      yearsForeman: 9,
      crew: 6,
      email: "priya@stellarupgrades.ca",
      phone: "780 555 0724",
      submittedDays: 3,
      photos: ["stellar-edmonton-roof-1.jpg", "stellar-panels-2.jpg", "stellar-monitoring-3.jpg"],
      reviews: ["Lorne M., Sep 2026 \u2014 Priya handled EPCOR and the inspections, we just watched the app.", "Fatima A., Jul 2026 \u2014 Straight numbers, 8.2 kW, exactly what the model said.", "Greg W., Mar 2026 \u2014 Fixed a micro-inverter fault in two days."],
      reviewLink: "https://g.page/stellar-upgrades",
      proof: "stellar-electrical-record.pdf",
      meetingTime: "Next week \u2014 video call"
    },
    {
      id: "CA-2026-023",
      role: "contractor",
      trade: "solar",
      company: "Gridworks Energy Group",
      contact: "Marcus Cardinal",
      city: "Edmonton",
      yearsForeman: 16,
      crew: 7,
      email: "marcus@gridworksenergy.com",
      phone: "780 555 0833",
      submittedDays: 5,
      photos: ["gridworks-commercial-1.jpg", "gridworks-residential-2.jpg", "gridworks-service-3.jpg"],
      reviews: ["Cheryl T., Aug 2026 \u2014 Marcus ran a 14 kW array on a tricky hip roof without a single leak.", "Ben O., May 2026 \u2014 Explained the shutdown devices properly, passed inspection first time.", "Marta G., Feb 2026 \u2014 Sixteen years doing this and it shows."],
      reviewLink: "https://g.page/gridworks-energy",
      proof: "gridworks-csa-record.pdf",
      meetingTime: "In person \u2014 Calgary office"
    }
  ];
  var normalizeSolarApps = (s2) => {
    if (!Array.isArray(s2.contractorApplications)) s2.contractorApplications = [];
    if (!s2.sampleMode) return;
    SOLAR_SEED.forEach((seed2) => {
      if (s2.contractorApplications.some((a) => a.id === seed2.id)) return;
      s2.contractorApplications.push({
        ...seed2,
        photos: seed2.photos.slice(),
        reviews: seed2.reviews.slice(),
        submitted: addDays(todayISO(), -seed2.submittedDays),
        expected: addDays(todayISO(), 5 - seed2.submittedDays),
        meetingAgreed: true,
        status: "In review",
        seeded: true,
        interview: null,
        decision: null,
        contractorId: null
      });
    });
  };
  var syncSubscriptionTotals = (s2 = get()) => {
    const r = s2?.roofing;
    if (!r) return null;
    r.contractors = r.contractors || [];
    r.salesStaff = r.salesStaff || [];
    r.workerSeats = r.contractors.reduce((n4, c) => n4 + seatCountForContractor(c), 0);
    const salesPlanAll = salesTeamPlanFor(r.salesStaff.length);
    r.salesSeats = salesPlanAll.seats;
    r.salesTeamPlan = salesPlanAll;
    r.subscriptions = r.subscriptions || {};
    r.subscriptions.perSeat = SUB_PER_SEAT;
    r.subscriptions.perSalesSeat = SALES_SEAT;
    r.subscriptions.perMainPartner = MAIN_PARTNER_FEE;
    r.subscriptions.perOutsidePartner = OUTSIDE_PARTNER_FEE;
    r.subscriptions.perPartnerTwoSeats = PARTNER_TWO_SEAT_FEE;
    r.subscriptions.perPartnerPackage = PARTNER_PACKAGE_FEE;
    r.subscriptions.perSalesTwoSeats = SALES_TWO_SEAT_FEE;
    r.subscriptions.perSalesPackage = SALES_PACKAGE_FEE;
    r.outsideSeats = (r.outsidePartners || []).filter((p) => p && p.active).length;
    const billed = r.contractors.filter((c) => c.subscription !== "trial" && (!c.trial || seatIsPaid(c)));
    const salesBilled = r.salesStaff.filter((x) => x && x.subscription !== "trial" && !x.trial);
    const salesBilledPlan = salesTeamPlanFor(salesBilled.length);
    const salesMonthPaid = r.salesStaff.length > 0 && r.salesStaff.every((x) => x && String(x.seatPaidMonth || "") === monthKey());
    const salesCharge = r.salesStaff.length && (salesBilled.length || salesMonthPaid) ? salesPlanAll.fee : 0;
    r.subscriptions.mrr = round2(billed.reduce((n4, c) => n4 + partnerMonthlyFee(c), 0) + salesCharge + r.outsideSeats * OUTSIDE_PARTNER_FEE);
    r.subscriptions.arr = round2(r.subscriptions.mrr * 12);
    r.subscriptions.activeContractors = r.contractors.filter((c) => c.subscription === "active").length;
    r.subscriptions.activeSales = r.salesStaff.filter((x) => x.subscription === "active").length;
    r.subscriptions.activeOutsidePartners = r.outsideSeats;
    (r.subscriptions.invoices || []).forEach((i) => {
      const outside = (r.outsidePartners || []).find((p) => p && p.active && (p.id === i.outsidePartnerId || p.id === i.contractorId));
      if (outside) {
        i.seats = 1;
        i.amount = OUTSIDE_PARTNER_FEE;
        i.role = "Outside partner";
        const free2 = /free|trial/i.test(String(i.status || ""));
        i.gst = free2 ? 0 : round2(i.amount * GST_RATE);
        i.total = free2 ? 0 : round2(i.amount + i.gst);
        return;
      }
      const c = r.contractors.find((x) => x.id === i.contractorId);
      i.seats = c ? seatCountForContractor(c) : i.seats;
      i.amount = c ? partnerMonthlyFee(c) : Number(i.amount) || 0;
      if (c) i.role = mainPartnerActive(c) ? "Main partner" : "Listed partner";
      const free = /free|trial/i.test(String(i.status || ""));
      i.gst = free ? 0 : round2(i.amount * GST_RATE);
      i.total = free ? 0 : round2(i.amount + i.gst);
    });
    const history2 = r.subscriptions.history;
    const thisMonth = monthKey();
    if (Array.isArray(history2) && history2.length) {
      const current = history2[history2.length - 1];
      if (current && current.month === thisMonth) {
        current.value = r.subscriptions.mrr;
        current.seats = r.workerSeats + r.salesSeats + r.outsideSeats;
      }
    }
    return r.subscriptions;
  };
  var normalizeSeats = (s2) => {
    const r = s2?.roofing;
    if (!r) return;
    r.contractors = r.contractors || [];
    r.salesStaff = r.salesStaff || [];
    r.contractors.forEach((c) => {
      if (c.seatPaidMonth === void 0) c.seatPaidMonth = String(c.id) === "C-04" ? "" : monthKey();
      if (c.walletBalance === void 0 || !Number.isFinite(Number(c.walletBalance))) {
        c.walletBalance = String(c.id) === "C-04" ? 50 : 0;
      }
      if (!Array.isArray(c.walletTxns)) c.walletTxns = [];
      if (testPartnerRecord(c)) activateTrialSeat(c);
    });
    syncSubscriptionTotals(s2);
  };
  var OLD_SHOP_NAMES = [
    "Viking Charged Roofers",
    "Rhino Charged Siders",
    "Honey Badger Stone Masons",
    "Sunny Side Solar",
    "Frostbite Mechanical",
    "Live Wire Electric",
    "River Otter Plumbing",
    "Iron Moose Mechanical",
    "Timber Wolf Carpentry",
    "White Tail Drywall",
    "Copperhead Welding & Fabrication",
    "Copperhead Welding"
  ];
  var scrubShopNames = (text) => {
    if (typeof text !== "string" || !text) return text;
    let out = text;
    OLD_SHOP_NAMES.forEach((name) => {
      out = out.split(name).join("Tiger Striped");
    });
    out = out.split("VIKING CHARGED ROOFERS").join("TIGER STRIPED");
    out = out.split("Tiger Striped Roofers").join("Tiger Striped");
    out = out.split("vikingcharged.ca").join("tigerstriped.ca");
    out = out.split("Viking Charge").join("Tiger Charge");
    out = out.split("Tiger Striped, operating as Tiger Striped (the company)").join("Tiger Striped");
    out = out.split("Tiger Striped (the company)").join("Tiger Striped");
    out = out.replace(/operating as Tiger Striped/g, "");
    for (let i = 0; i < 2; i += 1) {
      out = out.split("Tiger Striped \u2014 Tiger Striped").join("Tiger Striped");
      out = out.split("Tiger Striped \xB7 Tiger Striped").join("Tiger Striped");
      out = out.split("Tiger Striped (Tiger Striped)").join("Tiger Striped");
      out = out.split("TIGER STRIPED \u2014 TIGER STRIPED").join("TIGER STRIPED");
    }
    return out;
  };
  var normalizeShopNames = (value, key = "") => {
    if (key === "company" || key === "contact" || key === "customer") return value;
    if (typeof value === "string") return scrubShopNames(value);
    if (Array.isArray(value)) {
      value.forEach((v, i) => {
        value[i] = normalizeShopNames(v, key);
      });
      return value;
    }
    if (value && typeof value === "object") {
      Object.keys(value).forEach((k) => {
        value[k] = normalizeShopNames(value[k], k);
      });
    }
    return value;
  };
  var RETIRED_COMPANY_RENAMES = {
    "Viking Charged Roofers": "Northline Roofing",
    "Rhino Charged Siders": "Cedarline Siding",
    "Honey Badger Stone Masons": "Foothills Stoneworks",
    "Sunny Side Solar": "Chinook Solar Works",
    "Frostbite Mechanical": "Northline Heating",
    "Live Wire Electric": "Copperline Electrical",
    "River Otter Plumbing": "Bow Valley Plumbing",
    "Iron Moose Mechanical": "Summit Steamworks",
    "Timber Wolf Carpentry": "Cedarline Carpentry",
    "White Tail Drywall": "Level Line Drywall",
    "Copperhead Welding & Fabrication": "Ironbark Welding",
    "Copperhead Welding": "Ironbark Welding"
  };
  var normalizeOldCompanyNames = (s2) => {
    if (!s2) return;
    const fix = (list2) => Array.isArray(list2) ? list2.forEach((x) => {
      if (x && RETIRED_COMPANY_RENAMES[x.company]) x.company = RETIRED_COMPANY_RENAMES[x.company];
    }) : null;
    fix(s2.contractorApplications);
    fix(s2.roofing?.contractors);
    fix(s2.roofing?.salesStaff);
  };
  var normalizeCustomers = (s2, { checkSession = true } = {}) => {
    if (!s2) return;
    if (!Array.isArray(s2.customers)) s2.customers = [];
    s2.customers = s2.customers.filter((c) => String(c.email || "").toLowerCase() !== "mike.ross@example.com");
    /* A quick copy written before the customer list is split out has no
       customers yet. Keep the session until the list arrives, then check it. */
    if (checkSession && s2.customerSession && !s2.customers.some((c) => String(c.email).toLowerCase() === String(s2.customerSession).toLowerCase())) {
      s2.customerSession = null;
    }
    if (s2.customerSession == null) s2.customerSession = null;
  };
  var isManualMode = () => true;
  var setAppMode = () => {
    const s2 = get();
    s2.appMode = "manual";
    save();
    return s2.appMode;
  };
  var bidFreeEndsAt = () => get().bidFreeUntil || null;
  var bidFreeActive = () => {
    const end = bidFreeEndsAt();
    return Boolean(end && Date.now() < new Date(end).getTime());
  };
  var REFERRAL_REWARD = 250;
  var referralCode = (c) => {
    const idDigits = String(c?.id || "").replace(/\D/g, "");
    const phoneDigits = String(c?.phone || "").replace(/\D/g, "");
    const fromText = String(c?.email || c?.name || "").split("").reduce((n4, ch) => ((n4 * 31 + ch.charCodeAt(0)) >>> 0), 7);
    const tail = idDigits.slice(-4) || phoneDigits.slice(-4) || String(fromText).padStart(4, "0").slice(-4);
    return `TS-${tail}`;
  };
  var normalizeReferrals = (s2) => {
    if (!s2) return;
    if (!Array.isArray(s2.referrals)) s2.referrals = [];
    /* Heal older demo data: simulated sample referrals are not real records. */
    s2.referrals = s2.referrals.filter((r) => r && !r.simulated);
  };
  var normalizeAccountFees = (s2) => {
    (s2?.accounts || []).forEach((a) => {
      if (a.type === "chequing" || a.type === "savings") a.fees = "Monthly fee \u2014 $9.00";
    });
  };
  var isRoofJob = (w) => !w.trade || w.trade === "roofing";
  var normalizeShinglePricing = (s2) => {
    (s2?.roofing?.workOrders || []).forEach((w) => {
      if (!isRoofJob(w) || w.quoteTyped || w.estimateId) return;
      if (w.contract?.signedAt || w.quoteAcceptedAt) {
        const agreed = Number(w.contract?.total || w.contract?.price || 0);
        if (agreed > 0) w.estimate = round2(agreed);
        return;
      }
      const squares = squaresFor(w.bundles);
      const rate = (Number(w.estimate) || 0) / squares;
      const clamped = clamp(Math.round(rate), ARCH_RATE_MIN, ARCH_RATE_MAX);
      if (Math.abs(clamped - rate) < 0.5) return;
      w.estimate = round2(squares * clamped);
      if (w.auction) {
        w.auction.listedPrice = round2(w.estimate * 0.96);
        w.auction.reserve = round2(w.estimate * 0.78);
      }
    });
  };
  var normalizeAuctionPricing = (s2) => {
    (s2?.roofing?.workOrders || []).forEach((w) => {
      const a = w.auction;
      if (!a || a.pricingUnit === "bundle") return;
      const econ = jobEconomics(w.estimate, w.bundles);
      const oldList = Number(a.listedPrice) || 0;
      a.pricingUnit = "bundle";
      a.listedPerBundle = auctionStartPrice(econ.perBundle);
      a.reservePerBundle = auctionReservePrice(econ.perBundle, "roofing", w.id);
      (a.bids || []).forEach((b) => {
        if (Number(b.perBundle) > 0) {
          b.amount = round2(b.perBundle * Math.max(1, w.bundles));
          return;
        }
        const ratio = oldList > 0 ? (Number(b.amount) || 0) / oldList : 1;
        b.perBundle = Math.max(a.reservePerBundle, Math.round(a.listedPerBundle * ratio));
        b.amount = round2(b.perBundle * Math.max(1, w.bundles));
      });
      delete a.listedPrice;
      delete a.reserve;
    });
  };
  var normalizeSealedBidBand = (s2) => {
    (s2?.roofing?.workOrders || []).forEach((w) => {
      const a = w.auction;
      if (!a || a.pricingUnit !== "bundle" || !Array.isArray(a.bids)) return;
      if (a.winnerId || a.status === "closed") return;
      const list2 = Number(a.listedPerBundle) || 0;
      if (list2 <= 0) return;
      /* Only the published ceiling caps a bid. A bid under the office floor is
         allowed to stand: the award rules decide whether it wins. Raising it to
         the floor here would turn a losing bid into a winning one on reload. */
      a.bids.forEach((b) => {
        const per = Number(b.perBundle) || 0;
        const next = round2(Math.min(list2, per > 0 ? per : list2));
        if (Math.abs(next - per) > 1e-3) {
          b.perBundle = next;
          b.amount = round2(b.perBundle * Math.max(1, w.bundles));
        }
      });
    });
  };
  var MAX_BIDDERS_PER_AUCTION = 5;
  var normalizeBidderLimit = (s2) => {
    (s2?.roofing?.workOrders || []).forEach((w) => {
      const a = w.auction;
      if (!a || !Array.isArray(a.bids)) return;
      const ordered = a.bids.slice().sort((x, y) => (Number(x.perBundle ?? x.amount) || 0) - (Number(y.perBundle ?? y.amount) || 0));
      const seen = /* @__PURE__ */ new Set();
      const kept = [];
      ordered.forEach((b) => {
        if (seen.has(b.contractorId)) return void kept.push(b);
        if (seen.size >= MAX_BIDDERS_PER_AUCTION) return;
        seen.add(b.contractorId);
        kept.push(b);
      });
      a.bids = kept;
    });
  };
  var ON_TO_AB = {
    Mississauga: "Calgary",
    Brampton: "Edmonton",
    Vaughan: "Red Deer",
    Hamilton: "Lethbridge",
    Ottawa: "Fort McMurray",
    London: "Grande Prairie",
    Kitchener: "Medicine Hat",
    Barrie: "Airdrie",
    Oshawa: "St. Albert",
    "St. Catharines": "Spruce Grove",
    Toronto: "Calgary"
  };
  var ON_CITY_RX = new RegExp(`\\b(${Object.keys(ON_TO_AB).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`, "g");
  var AB_POSTALS = ["T2P 2M5", "T5J 1N9", "T4N 1A1", "T1J 0P6", "T9H 2K4", "T8V 0N5", "T1A 0C9", "T4B 2B8", "T8N 1B4", "T7X 2C6"];
  var toAlbertaText = (v) => v.replace(ON_CITY_RX, (m) => ON_TO_AB[m] || m).replace(/Hydro One/g, "ENMAX").replace(/,\s*ON\b/g, ", AB");
  var normalizeAlbertaCities = (s2) => {
    if (!s2) return s2;
    let postal = 0;
    const walk = (node) => {
      if (Array.isArray(node)) return node.forEach(walk);
      if (!node || typeof node !== "object") return;
      Object.keys(node).forEach((k) => {
        const v = node[k];
        if (typeof v === "string") {
          if (/^L\d/i.test(v)) {
            node[k] = AB_POSTALS[postal++ % AB_POSTALS.length];
            return;
          }
          const next = toAlbertaText(v);
          if (next !== v) node[k] = next;
        } else if (v && typeof v === "object") {
          walk(v);
        }
      });
    };
    walk(s2);
    return s2;
  };
  var AB_CITY_NAMES = [...new Set((ALBERTA_PLACES || []).map((p) => String(p && p[0] || "")).filter(Boolean))];
  var normalizeJobPlaces = (s2) => {
    (s2?.roofing?.workOrders || []).forEach((w) => {
      if (!w || typeof w.address !== "string" || !w.address) return;
      let a = String(w.address).trim().replace(/[,\s]+AB\.?$/i, "");
      const low = a.toLowerCase();
      const hit = AB_CITY_NAMES.find((n4) => low.endsWith(", " + n4.toLowerCase()) || low.endsWith(" " + n4.toLowerCase()));
      if (!hit) {
        w.address = a;
        return;
      }
      w.address = a.slice(0, a.length - hit.length).replace(/[,\s]+$/, "");
      w.city = hit;
    });
    return s2;
  };
  var LEGACY_SHINGLES = {
    "Timberline HDZ \u2014 Charcoal": "GAF \xB7 Timberline HDZ \xB7 Class 3",
    "Oakridge Pro 30 \u2014 Weathered Wood": "Owens Corning \xB7 Duration \xB7 Class 3",
    "CertainTeed Landmark \u2014 Pewter": "BP \xB7 Mystique 42 \xB7 Class 3",
    "IKO Cambridge \u2014 Dual Black": "IKO \xB7 Dynasty \xB7 Class 3",
    "Standing seam metal \u2014 Matte black": "Malarkey \xB7 Vista AR \xB7 Class 4",
    "Malarkey Vista \u2014 Storm Grey": "Malarkey \xB7 Vista AR \xB7 Class 4"
  };
  var normalizeShingleProducts = (s2) => {
    (s2?.roofing?.workOrders || []).forEach((w) => {
      if (!isRoofJob(w)) return;
      if (w.product) w.product = LEGACY_SHINGLES[w.product] || w.product;
      if (typeof roofFinishOfJob === "function") {
        w.finish = roofFinishOfJob(w).id;
        const brands = roofFinishBrandList(w.finish);
        if (!w.product || !brands.some((b) => b.value === w.product)) w.product = roofFinishDefaultBrand(w.finish);
      } else if (!w.product) {
        w.product = SHINGLE_LABELS[0];
      }
      if (/metal/i.test(w.title || "")) w.title = w.title.replace(/Metal roof retrofit/i, "Full re-roof");
      if (w.notes) w.notes = Object.entries(LEGACY_SHINGLES).reduce((acc, [k, v]) => acc.split(k).join(v), w.notes);
    });
    (s2?.roofing?.estimates || []).forEach((e) => {
      if (!e || (e.trade && e.trade !== "roofing")) return;
      if (e.product) e.product = LEGACY_SHINGLES[e.product] || e.product;
      if (typeof roofFinishOfJob === "function") {
        e.finish = roofFinishOfJob(e).id;
        const brands = roofFinishBrandList(e.finish);
        if (!e.product || !brands.some((b) => b.value === e.product)) e.product = roofFinishDefaultBrand(e.finish);
      }
    });
  };
  var photoPlaceholder = (name, i) => {
    const label = String(name || `Photo ${i + 1}`).replace(/[<>&"]/g, "").slice(0, 42);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="220"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2b2b2b"/><stop offset="1" stop-color="#141414"/></linearGradient></defs><rect width="320" height="220" fill="url(#g)"/><path d="M22 168 L160 70 L298 168 Z" fill="#e2953f" opacity="0.16"/><path d="M22 168 L160 70 L298 168" stroke="#e2953f" stroke-width="3" fill="none" opacity="0.85"/><text x="160" y="196" font-family="Arial, sans-serif" font-size="13" fill="#e8e8e8" text-anchor="middle">${label}</text></svg>`;
    return "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(svg)));
  };
  var safetySeed = (r) => {
    const ids = (r.workOrders || []).map((w) => w.id);
    const docs = ["Fall Protection Plan", "Site Safety Plan", "Weather Safety Plan"];
    const day = (n4) => new Date(Date.now() - n4 * 864e5).toISOString().slice(0, 10);
    const at = (n4, h) => new Date(Date.now() - n4 * 864e5 + h * 36e5).toISOString();
    return [
      { id: "SF-3006", woId: ids[0], date: day(1), name: "Marcus Hale", role: "Foreman", at: at(1, 7), docs },
      { id: "SF-3005", woId: ids[0], date: day(1), name: "Devin Cole", role: "Lead installer", at: at(1, 7), docs },
      { id: "SF-3004", woId: ids[0], date: day(2), name: "Marcus Hale", role: "Foreman", at: at(2, 7), docs },
      { id: "SF-3003", woId: ids[0], date: day(2), name: "Devin Cole", role: "Lead installer", at: at(2, 7), docs },
      { id: "SF-3002", woId: ids[2] || ids[0], date: day(1), name: "Ana Ruiz", role: "Installer", at: at(1, 6), docs },
      { id: "SF-3001", woId: ids[2] || ids[0], date: day(3), name: "Ana Ruiz", role: "Installer", at: at(3, 6), docs }
    ];
  };
  /* The demo papers are only invented for the first-run sample company. A real
     company, or a test that seeds its own jobs, never gets a sign-off it did
     not collect, and a real job never gets a progress report nobody filed. */
  var normalizeSafetyLog = (s2, seedDemo = false) => {
    const r = s2?.roofing;
    if (!r) return;
    if (!Array.isArray(r.safetySignoffs)) r.safetySignoffs = [];
    if (seedDemo && !r.safetySignoffs.length && (r.workOrders || []).length) r.safetySignoffs = safetySeed(r);
    r.safetySignoffs.forEach((rec2) => {
      const docs = Array.isArray(rec2.docs) ? rec2.docs : ["Fall Protection Plan", "Site Safety Plan"];
      if (!docs.includes("Weather Safety Plan")) rec2.docs = [...docs, "Weather Safety Plan"];
    });
  };
  var progressSeed = (r) => {
    const ids = (r.workOrders || []).map((w) => w.id);
    const crew = (r.contractors || []).map((c) => c.id);
    const hoursAgo = (h) => new Date(Date.now() - h * 3600 * 1e3).toISOString();
    return [
      { id: "PR-1003", woId: ids[0], contractorId: crew[0], pct: 65, photos: ["slope-east-day3.jpg", "ridge-cap-day3.jpg", "deck-inspection-day3.jpg"], note: "Tear-off finished on the east slope, decking replaced at the valley. Wind held the crew up for two hours.", at: hoursAgo(4) },
      { id: "PR-1002", woId: ids[0], contractorId: crew[0], pct: 45, photos: ["tear-off-day2.jpg", "underlayment-day2.jpg"], note: "Two layers off the front slope, synthetic underlayment going down.", at: hoursAgo(27) },
      { id: "PR-1001", woId: ids[2] || ids[0], contractorId: crew[1] || crew[0], pct: 30, photos: ["rear-slope-day1.jpg"], note: "Rear slope stripped, ice and water shield at the eaves.", at: hoursAgo(51) }
    ];
  };
  var normalizeProgressPhotos = (s2, seedDemo = false) => {
    const r = s2?.roofing;
    if (!r) return;
    if (!Array.isArray(r.dailyProgress)) r.dailyProgress = [];
    if (seedDemo && !r.dailyProgress.length && (r.workOrders || []).length) r.dailyProgress = progressSeed(r);
    r.dailyProgress.forEach((rep) => {
      if (Array.isArray(rep.photosData) && rep.photosData.length) return;
      rep.photosData = (rep.photos || []).slice(0, 4).map((n4, i) => photoPlaceholder(n4, i));
    });
  };
  var normalizeAuctionStartCut = (s2) => {
    if (!s2 || s2.pricing?.startCut === "8.5pct") return;
    if (!s2.pricing || typeof s2.pricing !== "object") s2.pricing = {};
    s2.pricing.startCut = "8.5pct";
    (s2.roofing?.workOrders || []).forEach((w) => {
      const a = w.auction;
      if (!a || a.pricingUnit !== "bundle" || a.manualPricing) return;
      if (w.status === "draft") return;
      const listed = Number(a.listedPerBundle) || 0;
      if (listed <= 0 || (a.bids || []).length || a.winnerId) return;
      const floor = round2(Math.max(Number(a.reservePerBundle) || 0, 0.01));
      a.listedPerBundle = Math.max(floor, round2(listed * (1 - AUCTION_START_CUT)));
    });
  };
  var normalizeCityPricing = (s2) => {
    (s2?.roofing?.workOrders || []).forEach((w) => {
      if (!isRoofJob(w) || !w.city || w.auction?.manualPricing) return;
      if (w.contract?.signedAt || w.quoteAcceptedAt) {
        const agreed = Number(w.contract?.total || w.contract?.price || 0);
        if (agreed > 0) w.estimate = round2(agreed);
        return;
      }
      if (!w.quoteTyped && !w.estimateId) w.estimate = pitchEstimate(w.bundles, cityBaseRate(w.city), w.pitch || 6);
      if (w.auction?.pricingUnit === "bundle") {
        const econ = jobEconomics(w.estimate, w.bundles);
        w.auction.listedPerBundle = auctionStartPrice(econ.perBundle);
        w.auction.reservePerBundle = auctionReservePrice(econ.perBundle, "roofing", w.id);
      }
    });
    normalizeSealedBidBand(s2);
  };
  /* Payroll gets its shape on every phone, including one that has never had a
     pay run: two empty lists and the employer details for the T4s. */
  var normalizePayroll = (s2) => {
    if (!s2 || typeof s2 !== "object") return;
    s2.payroll = s2.payroll && typeof s2.payroll === "object" ? s2.payroll : {};
    const pay = s2.payroll;
    pay.employees = Array.isArray(pay.employees) ? pay.employees.filter((e) => e && typeof e === "object") : [];
    const seen = /* @__PURE__ */ new Set();
    pay.employees = pay.employees.filter((e) => {
      const id = String(e.id || "");
      if (!id || seen.has(id)) return false;
      seen.add(id);
      return true;
    });
    pay.runs = Array.isArray(pay.runs) ? pay.runs.filter((r) => r && typeof r === "object" && Array.isArray(r.lines)) : [];
    if (pay.runs.length > 2000) pay.runs = pay.runs.slice(-2000);
    pay.employer = pay.employer && typeof pay.employer === "object" ? pay.employer : {};
    pay.employer.name = String(pay.employer.name || "");
    pay.employer.address = String(pay.employer.address || "");
    pay.employer.programAccount = String(pay.employer.programAccount || "");
    pay.employer.albertaAccount = String(pay.employer.albertaAccount || "");
    pay.employer.businessNumber = String(pay.employer.businessNumber || "");
  };
  var normalizeTakeoffs = (s2) => {
    (s2?.roofing?.workOrders || []).forEach(applyTakeoff);
    normalizeSealedBidBand(s2);
    normalizeBidderLimit(s2);
    normalizeInstalledProgress(s2);
  };
  var migrateAuctionTiming = (s2) => {
    const wos = s2?.roofing?.workOrders || [];
    wos.forEach((w) => {
      const a = w.auction;
      if (!a || a.postedAt) return;
      const openish = a.status === "open";
      a.postedAt = openish ? new Date(Date.now() - (0.25 + Math.random() * 4.25) * 36e5).toISOString() : w.createdAt || new Date(Date.now() - 26 * 36e5).toISOString();
      a.endsAt = new Date(new Date(a.postedAt).getTime() + (5 + Math.random() * 5) * 36e5).toISOString();
    });
  };
  /* The partner's payment receipt used to print the company's job profit. Strip it
     from the papers already filed, not just the ones written from now on. */
  function scrubPayoutReceipts(s2) {
    const docs = s2 && s2.roofing && s2.roofing.documents;
    if (!Array.isArray(docs)) return;
    docs.forEach((d) => {
      if (!d || (d.kind !== "payout" && d.kind !== "award")) return;
      const url = String(d.dataUrl || "");
      if (!url.startsWith("data:text/plain")) return;
      const comma = url.indexOf(",");
      if (comma < 0) return;
      const meta = url.slice(5, comma);
      try {
        const body = /;base64/i.test(meta) ? atob(url.slice(comma + 1)) : decodeURIComponent(url.slice(comma + 1));
        const next = body
          .replace(/Customer invoice: settled [^\n]{0,3}profit \$[\d,]+(?:\.\d+)?/g, "Customer invoice: paid")
          .replace(/^Customer invoice: INV-[^\n]*incl GST, paid into escrow\n?/m, "");
        if (next === body) return;
        d.dataUrl = /;base64/i.test(meta)
          ? `data:text/plain;base64,${btoa(next)}`
          : `data:text/plain;charset=utf-8,${encodeURIComponent(next)}`;
      } catch (err) {
      }
    });
  }
  function normalizeBidFees(s2) {
    if (!s2 || !s2.roofing) return;
    const list2 = Array.isArray(s2.roofing.feeTiers) ? s2.roofing.feeTiers : [];
    const std = list2.find((t) => t && t.id === "standard");
    let fee = Number(std?.fee ?? s2.roofing.bidFee ?? DEFAULT_BID_FEE);
    if (!Number.isFinite(fee)) fee = DEFAULT_BID_FEE;
    if (s2.roofing.bidFeeEpoch !== BID_FEE_EPOCH) {
      if (Math.abs(fee - 5) < 5e-3) fee = DEFAULT_BID_FEE;
      s2.roofing.bidFeeEpoch = BID_FEE_EPOCH;
    }
    s2.roofing.feeTiers = [{ id: "standard", label: "Standard bid", minutes: 0, fee }];
    s2.roofing.bidFee = s2.roofing.feeTiers[0].fee;
    (s2.roofing.workOrders || []).forEach((w) => {
      if (w && w.auction) w.auction.hold = null;
    });
  }
  var blankSubscriptions = () => ({
    perSeat: SUB_PER_SEAT,
    perSalesSeat: SALES_SEAT,
    perMainPartner: MAIN_PARTNER_FEE,
    perOutsidePartner: OUTSIDE_PARTNER_FEE,
    mrr: 0,
    arr: 0,
    activeContractors: 0,
    activeSales: 0,
    activeOutsidePartners: 0,
    collected: 0,
    lastBillingRun: null,
    history: [],
    invoices: [],
    seatPayments: []
  });
  var normalizeSubscriptions = (s2) => {
    const r = s2 && s2.roofing;
    if (!r) return;
    const cur = r.subscriptions;
    if (!cur || typeof cur !== "object" || Array.isArray(cur)) {
      r.subscriptions = blankSubscriptions();
      return;
    }
    if (!Array.isArray(cur.history)) cur.history = [];
    if (!Array.isArray(cur.invoices)) cur.invoices = [];
    if (!Array.isArray(cur.seatPayments)) cur.seatPayments = [];
    cur.perSeat = SUB_PER_SEAT;
    cur.perSalesSeat = SALES_SEAT;
    cur.perMainPartner = MAIN_PARTNER_FEE;
    cur.perOutsidePartner = OUTSIDE_PARTNER_FEE;
    ["mrr", "arr", "activeContractors", "activeSales", "activeOutsidePartners", "collected"].forEach((k) => {
      if (typeof cur[k] !== "number" || !Number.isFinite(cur[k])) cur[k] = 0;
    });
    if (s2.cleanSlate) {
      if (!Array.isArray(r.contractors) || !r.contractors.length) r.workerSeats = 0;
      if (!Array.isArray(r.salesStaff) || !r.salesStaff.length) r.salesSeats = 0;
    }
  };
  var SAMPLE_TRADES = ["roofing", "siding", "stone", "solar", "hvac", "electrical"];
  var SAMPLE_QUOTE_STATUS = ["New", "New", "Quoted", "Quoted", "Won", "Lost"];
  var SAMPLE_QUOTE_NOTES = [
    "Hail damage on the north slope, insurance adjuster already approved the scope.",
    "Full tear-off and re-shingle. Two layers of old shingles to strip.",
    "Storm blew off ridge caps and a few bundles of shingles on the back side.",
    "Condo board wants a quote for six townhouse roofs in one pass.",
    "Garage roof is leaking at the flashing. Wants it looked at this week.",
    "New build needs a shingle package and eavestroughs."
  ];
  var sampleQuotes = () => {
    const rnd2 = mulberry32(4211);
    return Array.from({ length: 16 }, (_, i) => {
      const first3 = C_FIRST[(i * 5 + 2) % C_FIRST.length];
      const last = C_LAST[(i * 3 + 7) % C_LAST.length];
      const city = CITIES[i % CITIES.length];
      const trade = SAMPLE_TRADES[i % SAMPLE_TRADES.length];
      return {
        id: `QR-${3101 + i}`,
        name: `${first3} ${last}`,
        phone: `(403) ${String(200 + i).padStart(3, "0")}-${String(1e3 + Math.floor(rnd2() * 8999))}`,
        email: `${first3}.${last}${i}@example.com`.toLowerCase(),
        address: `${12 + i * 7} ${["Maple", "Aspen", "Birch", "Cedar", "Willow"][i % 5]} ${["Ave", "St", "Cres", "Dr"][i % 4]}`,
        city,
        trade,
        areaSqft: 900 + Math.floor(rnd2() * 2400),
        description: SAMPLE_QUOTE_NOTES[i % SAMPLE_QUOTE_NOTES.length],
        at: new Date(Date.now() - (i + 1) * 7 * 3600 * 1e3).toISOString(),
        status: SAMPLE_QUOTE_STATUS[i % SAMPLE_QUOTE_STATUS.length],
        sample: true
      };
    });
  };
  var sampleCustomers = (orders) => {
    const rnd2 = mulberry32(8821);
    const rows = Array.from({ length: 30 }, (_, i) => {
      const first3 = C_FIRST[(i * 7 + 1) % C_FIRST.length];
      const last = C_LAST[(i * 5 + 6) % C_LAST.length];
      const city = CITIES[i % CITIES.length];
      return {
        id: `CUST-9${String(101 + i)}`,
        name: `${first3} ${last}`,
        email: `${first3}.${last}${i}@example.com`.toLowerCase(),
        address: `${20 + i * 9} ${["Riverside", "Hillcrest", "Lakeshore", "Parkland", "Meadow"][i % 5]} ${["Way", "Rd", "Close", "Green"][i % 4]}`,
        city,
        since: String(2019 + i % 7),
        phone: `(780) ${String(300 + i).padStart(3, "0")}-${String(2e3 + Math.floor(rnd2() * 6999))}`,
        sample: true
      };
    });
    (orders || []).forEach((w, i) => {
      if (!w.customer) return;
      const exists = rows.some((c) => c.name === w.customer);
      if (exists) return;
      rows.push({
        id: `CUST-8${String(200 + i)}`,
        name: w.customer,
        email: `homeowner${i + 1}@example.com`,
        address: w.address || "",
        city: w.city || "Calgary",
        since: String(2021 + i % 4),
        sample: true
      });
    });
    return rows;
  };
  var realCompanySnapshot = (s2) => ({
    contractors: (s2.roofing.contractors || []).filter((x) => !x.sample),
    salesStaff: (s2.roofing.salesStaff || []).filter((x) => !x.sample),
    workOrders: (s2.roofing.workOrders || []).filter((x) => !x.sample),
    quoteRequests: (s2.roofing.quoteRequests || []).filter((x) => !x.sample),
    customers: (s2.customers || []).filter((x) => !x.sample),
    subscriptions: s2.roofing.subscriptions,
    workerSeats: s2.roofing.workerSeats,
    salesSeats: s2.roofing.salesSeats,
    dailyProgress: s2.roofing.dailyProgress || [],
    safetySignoffs: s2.roofing.safetySignoffs || [],
    crewLog: s2.roofing.crewLog || [],
    crewStatsNotes: s2.roofing.crewStatsNotes || [],
    receipts: s2.roofing.receipts || [],
    reviews: s2.roofing.reviews || [],
    companyReviews: s2.roofing.companyReviews || [],
    crewReviews: s2.roofing.crewReviews || [],
    outsidePartnerReviews: s2.roofing.outsidePartnerReviews || [],
    disputes: s2.roofing.disputes || [],
    schedule: s2.roofing.schedule || { tasks: [], imports: [], settings: {} },
    roofStudio: s2.roofing.roofStudio || { current: null, saved: [] }
  });
  function loadSampleCompany() {
    const s2 = get();
    const demo = makeState();
    const d = demo.roofing;
    const sample = (x) => ({ ...x, sample: true });
    if (!s2.sampleBackup) s2.sampleBackup = realCompanySnapshot(s2);
    s2.roofing.contractors = d.contractors.map(sample);
    s2.roofing.salesStaff = d.salesStaff.map(sample);
    s2.roofing.workOrders = d.workOrders.map((w, i) => ({ ...sample(w), soldBy: d.salesStaff[i % d.salesStaff.length]?.name }));
    s2.roofing.quoteRequests = sampleQuotes();
    s2.roofing.subscriptions = {
      ...d.subscriptions,
      history: seedSubscriptionHistory(d.subscriptions.mrr, (Number(d.workerSeats) || 0) + (Number(d.salesSeats) || 0)),
      invoices: (d.subscriptions.invoices || []).map(sample)
    };
    s2.roofing.workerSeats = d.workerSeats;
    s2.roofing.salesSeats = d.salesSeats;
    s2.roofing.dailyProgress = [];
    s2.roofing.safetySignoffs = [];
    s2.roofing.crewLog = [];
    s2.roofing.crewStatsNotes = [];
    s2.roofing.receipts = [];
    s2.roofing.reviews = [];
    s2.roofing.companyReviews = [];
    s2.roofing.crewReviews = [];
    s2.roofing.outsidePartnerReviews = [];
    s2.roofing.disputes = [];
    s2.roofing.schedule = { tasks: [], imports: [], settings: {} };
    s2.roofing.roofStudio = { current: null, saved: [] };
    s2.customers = sampleCustomers(d.workOrders);
    s2.sampleMode = true;
    s2.cleanSlate = true;
    normalizeSeats(s2);
    normalizeSubscriptions(s2);
    save();
    return {
      contractors: s2.roofing.contractors.length,
      sales: s2.roofing.salesStaff.length,
      jobs: s2.roofing.workOrders.length,
      quotes: s2.roofing.quoteRequests.length,
      customers: s2.customers.length
    };
  }
  function removeSampleCompany() {
    const s2 = get();
    const backup = s2.sampleBackup;
    if (backup) {
      s2.roofing.contractors = backup.contractors || [];
      s2.roofing.salesStaff = backup.salesStaff || [];
      s2.roofing.workOrders = backup.workOrders || [];
      s2.roofing.quoteRequests = backup.quoteRequests || [];
      s2.roofing.subscriptions = backup.subscriptions || blankSubscriptions();
      s2.roofing.workerSeats = backup.workerSeats || 0;
      s2.roofing.salesSeats = backup.salesSeats || 0;
      s2.roofing.dailyProgress = backup.dailyProgress || [];
      s2.roofing.safetySignoffs = backup.safetySignoffs || [];
      s2.roofing.crewLog = backup.crewLog || [];
      s2.roofing.crewStatsNotes = backup.crewStatsNotes || [];
      s2.roofing.receipts = backup.receipts || [];
      s2.roofing.reviews = backup.reviews || [];
      s2.roofing.companyReviews = backup.companyReviews || [];
      s2.roofing.crewReviews = backup.crewReviews || [];
      s2.roofing.outsidePartnerReviews = backup.outsidePartnerReviews || [];
      s2.roofing.disputes = backup.disputes || [];
      s2.roofing.schedule = backup.schedule || { tasks: [], imports: [], settings: {} };
      s2.roofing.roofStudio = backup.roofStudio || { current: null, saved: [] };
      s2.customers = backup.customers || [];
      delete s2.sampleBackup;
    } else {
      s2.roofing.contractors = (s2.roofing.contractors || []).filter((c) => !c.sample);
      s2.roofing.salesStaff = (s2.roofing.salesStaff || []).filter((x) => !x.sample);
      s2.roofing.workOrders = (s2.roofing.workOrders || []).filter((w) => !w.sample);
      s2.roofing.quoteRequests = (s2.roofing.quoteRequests || []).filter((q) => !q.sample);
      s2.roofing.subscriptions = blankSubscriptions();
      s2.roofing.workerSeats = 0;
      s2.roofing.salesSeats = 0;
      s2.customers = (s2.customers || []).filter((c) => !c.sample);
    }
    s2.sampleMode = false;
    s2.cleanSlate = true;
    save();
  }
  function hasSampleCompany() {
    const r = get().roofing;
    return Boolean(get().sampleMode) || (r.workOrders || []).some((w) => w.sample);
  }
  function blankCompanyData(s2) {
    s2.cleanSlate = true;
    s2.seededAt = (/* @__PURE__ */ new Date()).toISOString();
    s2.appMode = "manual";
    s2.resetEpoch = ZERO_STATE_EPOCH;
    s2.bidFreeUntil = new Date(Date.now() + 14 * 864e5).toISOString();
    s2.sampleMode = false;
    s2.ownerEmail = OWNER_EMAIL;
    s2.ownerName = OWNER_NAME;
    s2.adminEpoch = ADMIN_EPOCH;
    s2.customers = [];
    s2.customerSession = null;
    s2.staffAccounts = [];
    s2.contractorApplications = [];
    s2.applications = [];
    s2.invoices = [];
    s2.documents = [];
    s2.alerts = [];
    s2.audit = [];
    s2.auditSeq = 0;
    s2.transactions = [];
    s2.authLog = [];
    s2.contacts = [];
    s2.payees = [];
    s2.scheduled = [];
    s2.cases = [];
    s2.supportRequests = [];
    s2.supportSeq = 0;
    delete s2.supportTiers;
    s2.purchaseOrders = [];
    s2.saleHistory = [];
    s2.saleRoom = null;
    if (s2.salesDesk) {
      ["calls", "notes", "appointments", "leads", "expenses", "closeouts", "payouts"].forEach((k) => {
        s2.salesDesk[k] = [];
      });
      s2.salesDesk.seededAssociates = [];
      s2.salesDesk.seeded = true;
    }
    s2.referrals = [];
    s2.goals = [];
    s2.budgets = [];
    s2.externalAccounts = [];
    s2.store = { funds: 0, city: s2.store?.city || "Calgary", owned: [], ledger: [] };
    s2.tigerStore = { items: typeof tigerStoreSeedItems === "function" ? tigerStoreSeedItems() : [], orders: [], carts: {} };
    delete s2.premium;
    if (typeof premiumEnsure === "function") premiumEnsure(s2);
    s2.accounting = { journal: [], seq: 0, version: 10 };
    s2.cards = (s2.cards || []).map((c) => ({ ...c, balance: 0, pendingAuth: 0 }));
    s2.supportChat = [{ from: "ai", at: (/* @__PURE__ */ new Date()).toISOString(), body: "Hi \u2014 I'm Reno, the Tiger Striped assistant. Ask me about auctions, bids, bundle counts, materials, product quality, safety or pay." }];
    if (s2.roofing) {
      s2.roofing.contractors = [];
      s2.roofing.salesStaff = [];
      s2.roofing.workOrders = [];
      s2.roofing.quoteRequests = [];
      s2.roofing.quotes = [];
      s2.roofing.receipts = [];
      s2.roofing.settledHistory = [];
      s2.roofing.crewLog = [];
      s2.roofing.crewStatsNotes = [];
      s2.roofing.safetySignoffs = [];
      s2.roofing.documents = [];
      s2.roofing.disputes = [];
      s2.roofing.reviews = [];
      s2.roofing.companyReviews = [];
      s2.roofing.crewReviews = [];
      s2.roofing.outsidePartnerReviews = [];
      s2.roofing.savedWorkOrders = [];
      s2.roofing.watchlist = [];
      s2.roofing.passed = [];
      s2.roofing.subscriptions = blankSubscriptions();
      s2.roofing.workerSeats = 0;
      s2.roofing.salesSeats = 0;
      s2.roofing.dailyProgress = [];
      s2.roofing.lifetimeBundles = 0;
      s2.roofing.autoSent = {};
      s2.roofing.estimates = [];
      s2.roofing.liveWeather = {};
      s2.roofing.geoCache = {};
      s2.roofing.schedule = { tasks: [], imports: [], settings: {} };
      s2.roofing.roofStudio = { current: null, saved: [] };
      const series = s2.roofing.series || {};
      const zeroRows = (rows) => Array.isArray(rows) ? rows.map((row2) => ({ ...row2, value: 0 })) : [];
      s2.roofing.series = {
        bundles: zeroRows(series.bundles),
        sales: zeroRows(series.sales),
        revenue: zeroRows(series.revenue)
      };
    }
    (s2.accounts || []).forEach((a) => {
      a.ledger = 0;
      a.available = 0;
      a.holds = [];
      if ("principal" in a) a.principal = 0;
      if ("owing" in a) a.owing = 0;
      if ("holdingsValue" in a) a.holdingsValue = 0;
      if ("cash" in a) a.cash = 0;
      if ("bookCost" in a) a.bookCost = 0;
      if ("ytd" in a) a.ytd = 0;
    });
    s2.audit.push({ id: "AU-1", actor: "System", action: "Workspace created", subject: "Tiger Striped", outcome: "Empty company ready for your records", at: (/* @__PURE__ */ new Date()).toISOString() });
    return s2;
  }
  function normalizeOwner(s2) {
    if (!s2 || typeof s2 !== "object") return s2;
    /* The office can name a different owner (a self-hosted or test office).
       That owner is known from the signed-in session, not from the email
       constant shipped with the production office. */
    const sessionOwner = Boolean(s2.remote && s2.remote.owner === true);
    if (s2.adminEpoch !== ADMIN_EPOCH) {
      if (!sessionOwner) {
        s2.ownerEmail = OWNER_EMAIL;
        s2.ownerName = OWNER_NAME;
        (Array.isArray(s2.staffAccounts) ? s2.staffAccounts : []).forEach((a) => {
          if (!a || typeof a !== "object" || a.role !== "admin") return;
          if (String(a.email || "").toLowerCase() === OWNER_EMAIL) return;
          a.role = a.priorRole || "sales";
          a.priorRole = null;
          a.appointed = false;
          a.appointedAt = null;
        });
      }
      s2.adminEpoch = ADMIN_EPOCH;
    }
    if (!s2.ownerEmail) s2.ownerEmail = OWNER_EMAIL;
    if (!s2.ownerName) s2.ownerName = OWNER_NAME;
    const email = String(s2.auth?.email || s2.profile?.email || s2.remote?.email || "").toLowerCase();
    if (!sessionOwner && email && s2.role === "admin" && email !== String(s2.ownerEmail).toLowerCase()) {
      const appointed = (Array.isArray(s2.staffAccounts) ? s2.staffAccounts : []).some((a) => a && a.role === "admin" && String(a.email || "").toLowerCase() === email);
      if (!appointed) s2.role = "sales";
    }
    return s2;
  }
  var TRIAL_ACCOUNT_EPOCH = "2026-12-04-test-team-5";
  var TRIAL_FUNDS = 500;
  var ADMIN_DEMO_BIDDING = true;
  var ADMIN_SIGN_ON_BEHALF = true;
  var trialFundsLine = (c, amount) => ({
    id: uid("WLT"),
    at: (/* @__PURE__ */ new Date()).toISOString(),
    type: "credit",
    amount: round2(amount),
    label: "Trial funds \xB7 loaded for testing",
    method: "Trial credit",
    kind: "deposit",
    balance: round2(Number(c.walletBalance) || 0)
  });
  var topUpTrialFunds = (c) => {
    const have = round2(Number(c.walletBalance) || 0);
    if (have >= TRIAL_FUNDS - 1e-3) return 0;
    const add = round2(TRIAL_FUNDS - have);
    c.walletBalance = round2(have + add);
    if (!Array.isArray(c.walletTxns)) c.walletTxns = [];
    c.walletTxns = [trialFundsLine(c, add), ...c.walletTxns].slice(0, 80);
    return add;
  };
  function testPartnerRecord(c) {
    if (!c) return false;
    return Boolean(c.testAccount) || Boolean(c.trial) || /^C-(TEST|TRIAL)(-PARTNER)?(-\d+)?$/.test(String(c.id || "")) || /^test\.(partner|contractor|sales)\d*@tigerstriped\.ca$/.test(String(c.email || "").trim().toLowerCase()) || /^trial\.(partner|contractor|sales)?@tigerstriped\.ca$/.test(String(c.email || "").trim().toLowerCase()) || /\btest\b/i.test(String(c.name || "")) || /\btest\b/i.test(String(c.company || ""));
  }
  var ensureTrialFunds = (c, need = 0) => {
    if (!c) return 0;
    const have = round2(Number(c.walletBalance) || 0);
    if (!testPartnerRecord(c) || have + 1e-3 >= Number(need || 0)) return have;
    const add = round2(Math.max(TRIAL_FUNDS, Number(need) || 0) - have);
    c.walletBalance = round2(have + add);
    if (!Array.isArray(c.walletTxns)) c.walletTxns = [];
    c.walletTxns = [trialFundsLine(c, add), ...c.walletTxns].slice(0, 80);
    save();
    return c.walletBalance;
  };
  function activateTrialSeat(c) {
    if (!c) return;
    c.subscription = "active";
    c.seatPaidMonth = monthKey();
    c.seatPaidAt = c.seatPaidAt || (/* @__PURE__ */ new Date()).toISOString();
    c.seatPaidAmount = round2(partnerMonthlyFee(c) * (1 + GST_RATE));
    c.seatMethod = c.seatMethod || "Partner funds";
  }
  var TRIAL_PASSWORD = "TrialAccess2026";
  var TRIAL_ACCOUNTS = [
    { email: "test.contractor1@tigerstriped.ca", password: TRIAL_PASSWORD, role: "contractor", name: "Test Contractor 1", company: "Test North Roofing", city: "Calgary", crew: 4, refId: "C-TEST-01" },
    { email: "test.contractor2@tigerstriped.ca", password: TRIAL_PASSWORD, role: "contractor", name: "Test Contractor 2", company: "Test Bow Roofing", city: "Edmonton", crew: 5, refId: "C-TEST-02" },
    { email: "test.contractor3@tigerstriped.ca", password: TRIAL_PASSWORD, role: "contractor", name: "Test Contractor 3", company: "Test Prairie Roofing", city: "Red Deer", crew: 4, refId: "C-TEST-03" },
    { email: "test.contractor4@tigerstriped.ca", password: TRIAL_PASSWORD, role: "contractor", name: "Test Contractor 4", company: "Test Chinook Roofing", city: "Lethbridge", crew: 6, refId: "C-TEST-04" },
    { email: "test.contractor5@tigerstriped.ca", password: TRIAL_PASSWORD, role: "contractor", name: "Test Contractor 5", company: "Test Foothills Roofing", city: "Airdrie", crew: 3, refId: "C-TEST-05" },
    { email: "test.sales1@tigerstriped.ca", password: TRIAL_PASSWORD, role: "sales", name: "Test Sales 1", company: "Tiger Striped", city: "Calgary", crew: 0, refId: "S-TEST-01" },
    { email: "test.sales2@tigerstriped.ca", password: TRIAL_PASSWORD, role: "sales", name: "Test Sales 2", company: "Tiger Striped", city: "Edmonton", crew: 0, refId: "S-TEST-02" },
    { email: "test.sales3@tigerstriped.ca", password: TRIAL_PASSWORD, role: "sales", name: "Test Sales 3", company: "Tiger Striped", city: "Red Deer", crew: 0, refId: "S-TEST-03" },
    { email: "test.sales4@tigerstriped.ca", password: TRIAL_PASSWORD, role: "sales", name: "Test Sales 4", company: "Tiger Striped", city: "Lethbridge", crew: 0, refId: "S-TEST-04" },
    { email: "test.sales5@tigerstriped.ca", password: TRIAL_PASSWORD, role: "sales", name: "Test Sales 5", company: "Tiger Striped", city: "Airdrie", crew: 0, refId: "S-TEST-05" }
  ];
  async function seedTrialAccounts(s2 = get()) {
    if (!s2) return 0;
    // These ten are the demonstration team. They stay on the roster so the same
    // contractor and sales logins work in any company on this device.
    s2.testTeam = true;
    const r = s2.roofing || (s2.roofing = {});
    r.contractors = Array.isArray(r.contractors) ? r.contractors : [];
    r.salesStaff = Array.isArray(r.salesStaff) ? r.salesStaff : [];
    s2.staffAccounts = Array.isArray(s2.staffAccounts) ? s2.staffAccounts : [];
    const trialMissing = TRIAL_ACCOUNTS.some((p) => !s2.staffAccounts.some((a) => String(a.email || "").toLowerCase() === p.email));
    if (s2.trialSeedEpoch === TRIAL_ACCOUNT_EPOCH && !trialMissing) return 0;
    const created = [];
    TRIAL_ACCOUNTS.forEach((person) => {
      if (person.role === "contractor" && !r.contractors.some((c) => c.id === person.refId)) {
        const fresh = {
          id: person.refId,
          name: person.name,
          company: person.company,
          city: person.city,
          email: person.email,
          crew: 4,
          trade: "roofing",
          rating: 0,
          reviews: 0,
          jobsDone: 0,
          bundlesDay: 0,
          bundlesWeek: 0,
          bundlesMonth: 0,
          revenueMonth: 0,
          onTime: 100,
          safety: "A",
          bidFeesPaid: 0,
          walletBalance: 0,
          walletTxns: [],
          last4: "4242",
          accountType: "TSF Free Business Chequing",
          subscription: "active",
          seatPaidMonth: monthKey(),
          joined: todayISO(),
          perDay: Array.from({ length: 14 }, () => 0),
          testAccount: true,
          trial: true
        };
        topUpTrialFunds(fresh);
        activateTrialSeat(fresh);
        r.contractors.unshift(fresh);
        created.push(person.email);
      }
      if (person.role === "sales" && !r.salesStaff.some((a) => a.id === person.refId)) {
        r.salesStaff.unshift({
          id: person.refId,
          name: person.name,
          company: person.company,
          region: person.city,
          email: person.email,
          rating: 5,
          reviews: 0,
          dealsMonth: 0,
          revenueMonth: 0,
          bundlesSold: 0,
          bidFeesPaid: 0,
          subscription: "active",
          seatPaidMonth: monthKey(),
          last4: "4242",
          joined: todayISO(),
          testAccount: true,
          trial: true
        });
        created.push(person.email);
      }
      const held = person.role === "contractor" ? r.contractors.find((c) => c.id === person.refId) : r.salesStaff.find((a) => a.id === person.refId);
      if (held) {
        held.subscription = "active";
        held.seatPaidMonth = monthKey();
        held.name = person.name;
        held.company = person.company;
        held.testAccount = true;
        held.trial = true;
      }
      if (person.role === "contractor" && held) {
        topUpTrialFunds(held);
        activateTrialSeat(held);
      }
      const email = String(person.email).toLowerCase();
      const staffRow = s2.staffAccounts.find((a) => String(a.email || "").toLowerCase() === email);
      if (staffRow) {
        staffRow.status = "active";
        staffRow.name = person.name;
        staffRow.company = person.company;
        staffRow.testAccount = true;
        staffRow.trial = true;
      }
      if (!staffRow) {
        s2.staffAccounts.push({
          id: `STAFF-${person.refId}`,
          email,
          role: person.role,
          refId: person.refId,
          name: person.name,
          company: person.company,
          created: (/* @__PURE__ */ new Date()).toISOString(),
          status: "active",
          testAccount: true,
          trial: true
        });
        created.push(email);
      }
    });
    for (const person of TRIAL_ACCOUNTS) {
      if (hasLocalPassword(person.email)) continue;
      try {
        await rememberPassword(person.email, person.password);
      } catch {
      }
    }
    s2.trialSeedEpoch = TRIAL_ACCOUNT_EPOCH;
    syncSubscriptionTotals(s2);
    save();
    return created.length;
  }
  function zeroCompanyState(s2) {
    if (!s2 || s2.resetEpoch === ZERO_STATE_EPOCH) return s2;
    return blankCompanyData(s2);
  }
  /* An older saved workspace can be missing lists that newer screens read.
     Fill only what is missing, so no screen stops on an undefined list. */
  var normalizeRoofingLists = (s2) => {
    const r = s2 && s2.roofing;
    if (!r || typeof r !== "object") return;
    ["contractors", "salesStaff", "workOrders", "estimates", "quotes", "quoteRequests", "receipts", "savedWorkOrders", "dailyProgress", "safetySignoffs", "crewLog", "crewStatsNotes", "documents", "disputes", "reviews", "companyReviews", "crewReviews", "outsidePartnerReviews", "outsidePartners", "watchlist", "passed", "emails", "payouts"].forEach((k) => {
      if (!Array.isArray(r[k])) r[k] = [];
    });
    /* Imported or older saved jobs can lack the auction record. Screens read
       the bid list on every job, so give a missing auction an empty draft. */
    r.workOrders.forEach((w) => {
      if (!w || typeof w !== "object") return;
      if (!w.auction || typeof w.auction !== "object") w.auction = { status: "draft", bids: [] };
      else if (!Array.isArray(w.auction.bids)) w.auction.bids = [];
    });
    /* Same for purchase orders: the list reads the line count on every order. */
    if (!Array.isArray(s2.purchaseOrders)) s2.purchaseOrders = [];
    s2.purchaseOrders.forEach((p) => {
      if (!p || typeof p !== "object") return;
      if (!Array.isArray(p.lines)) p.lines = Array.isArray(p.items) ? p.items : [];
      if (!p.createdAt) p.createdAt = p.at || p.updatedAt || (/* @__PURE__ */ new Date()).toISOString();
    });
  };
  function load() {
    if (state) return state;
    try {
      const raw2 = localStorage.getItem(KEY);
      if (raw2) {
        const parsed = JSON.parse(raw2);
        if (parsed && [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].includes(parsed.version)) {
          if (parsed.version === 5) migrateAuctionTiming(parsed);
          normalizeShinglePricing(parsed);
          normalizeBidFees(parsed);
          normalizeAuctionPricing(parsed);
          normalizeSealedBidBand(parsed);
          normalizeBidderLimit(parsed);
          normalizeAlbertaCities(parsed);
          normalizeShingleProducts(parsed);
          normalizeProgressPhotos(parsed);
          normalizeInstalledProgress(parsed);
          topUpAuctions(parsed);
          refreshAuctionWindows(parsed);
          normalizeSafetyLog(parsed);
          normalizeCityPricing(parsed);
          normalizeAuctionStartCut(parsed);
          normalizeCustomers(parsed, { checkSession: carriesLists(parsed) });
          normalizeShopNames(parsed);
          normalizeOldCompanyNames(parsed);
          normalizeJobPlaces(parsed);
          try {
            normalizeWeather(parsed);
          } catch {
          }
          try {
            normalizeSubscriptions(parsed);
          } catch {
          }
          normalizeStore(parsed);
          normalizeToolDelivery(parsed);
          normalizeSales(parsed);
          normalizeAccountFees(parsed);
          normalizeMonthlyFees(parsed);
          normalizeRoofPitch(parsed);
          if (parsed.roofing && !Array.isArray(parsed.roofing.documents)) parsed.roofing.documents = [];
          scrubPayoutReceipts(parsed);
          if (parsed.roofing && !Array.isArray(parsed.roofing.quoteRequests)) parsed.roofing.quoteRequests = [];
          if (parsed.roofing && !Array.isArray(parsed.roofing.quotes)) parsed.roofing.quotes = [];
          if (parsed.roofing && !Array.isArray(parsed.roofing.receipts)) parsed.roofing.receipts = [];
          if (parsed.roofing && !Array.isArray(parsed.roofing.savedWorkOrders)) parsed.roofing.savedWorkOrders = [];
          normalizeRoofingLists(parsed);
          if (parsed.roofing && !parsed.roofing.weather?.Calgary) {
            parsed.roofing.weather = seedWeather();
            parsed.roofing.weatherCity = "Calgary";
          }
          if (parsed.roofing) {
            if (!Array.isArray(parsed.roofing.weatherTowns) || !parsed.roofing.weatherTowns.length) parsed.roofing.weatherTowns = WEATHER_CITIES.slice();
            if (!parsed.roofing.liveWeather || typeof parsed.roofing.liveWeather !== "object") parsed.roofing.liveWeather = {};
          }
          normalizeTakeoffs(parsed);
          zeroCompanyState(parsed);
          normalizeOwner(parsed);
          retireBundleBonus(parsed);
          parsed.version = 15;
          state = parsed;
          save();
          return state;
        }
      }
    } catch (err) {
      console.warn("Could not read saved demo state", err);
    }
    state = blankCompanyData(makeState());
    retireBundleBonus(state);
    normalizeBidFees(state);
    normalizeAuctionPricing(state);
    normalizeSealedBidBand(state);
    normalizeBidderLimit(state);
    normalizeAlbertaCities(state);
    normalizeShingleProducts(state);
    normalizeProgressPhotos(state, true);
    normalizeSafetyLog(state, true);
    normalizeCityPricing(state);
    normalizeAuctionStartCut(state);
    normalizeCustomers(state);
    normalizeReferrals(state);
    normalizeStore(state);
    normalizeToolDelivery(state);
    normalizeSales(state);
    normalizeTakeoffs(state);
    save();
    return state;
  }
  var LEGACY_COPY = [
    [" (simulated crews)", ""],
    ["simulated crews", "crews"],
    ["Simulated crew update", "Crew update"],
    ["Simulated sales desk", "Sales desk"],
    ["Simulated record for the Tiger Striped demonstration app.", "Record issued by Tiger Striped."],
    ["Simulated hiring document for demonstration purposes.", "Hiring document issued by Tiger Striped."],
    ["Simulated data.", ""],
    ["Everything here is simulated.", ""],
    ["Simulated assistant", "Assistant"]
  ];
  var scrubLegacyCopy = (value) => {
    let text;
    try {
      text = JSON.stringify(value);
    } catch {
      return value;
    }
    let out = text;
    LEGACY_COPY.forEach(([a, b]) => {
      out = out.split(a).join(b);
    });
    if (out === text) return value;
    try {
      return JSON.parse(out);
    } catch {
      return value;
    }
  };
  var cloudEnabled = (on) => {
    cloudOn = Boolean(on);
    return cloudOn;
  };
  var cloudIsOn = () => cloudOn;
  var remoteRevision = () => cloudRev;
  var syncedRevision = () => syncedRev;
  /* Compared on the same shared copy that lastCloud holds: the session keys
     (auth, staffSession and the rest) belong to this device and were never in
     lastCloud, so comparing them made every open account look unsaved. With
     them left out, a clean account reads clean and the live refresh and the
     five-minute check run while the page stays open. */
  var cloudDirty = () => {
    try {
      return JSON.stringify(sharedWorkspace(state) || {}) !== lastCloud;
    } catch {
      return false;
    }
  };
  var setRemoteRevision = (rev) => {
    cloudRev = Number(rev) || 0;
    syncedRev = cloudRev;
    return cloudRev;
  };
  /* The server's record of review requests sent after jobs closed. It is read
     only: the device keeps it to show each job's review status, and it never
     travels back in a save. True when the status changed. */
  var setReviewAsk = (map) => {
    if (!map || typeof map !== "object" || Array.isArray(map)) return false;
    let next;
    try {
      next = JSON.stringify(map);
    } catch (err) {
      return false;
    }
    if (JSON.stringify(state.reviewAsk || {}) === next) return false;
    state.reviewAsk = map;
    save();
    return true;
  };
  var DEVICE_SESSION_KEYS = [
    "auth",
    "remote",
    "staffSession",
    "staffContractorId",
    "customerSession",
    "pending2fa",
    "pendingTotp",
    "twoFactorCodes",
    "twoFactorRequired",
    "reviewAsk"
  ];
  var sharedWorkspace = (value) => {
    const copy2 = stripPasswordFields(value);
    DEVICE_SESSION_KEYS.forEach((key) => {
      if (copy2 && typeof copy2 === "object") delete copy2[key];
    });
    return copy2;
  };
  /* Is this device holding exactly what it last read from the office, or last
     sent to it? A save now would carry the same record back and change nothing,
     so it is not sent: a page open asks one time less. Device-only keys (the
     session, the role switch) are left out of the comparison, as they are left
     out of the save itself. */
  var cloudSameAsLast = () => {
    try {
      return Boolean(lastCloud) && JSON.stringify(sharedWorkspace(state) || {}) === lastCloud;
    } catch (err) {
      return false;
    }
  };
  var pushCloud = () => {
    if (!cloudOn || !hydrated) return;
    if (noServiceOn()) return;
    if (cloudSameAsLast()) return;
    // The big lists have not been read back on this device yet, so a save now
    // would look like they were deleted; the first push waits for them.
    if (partsPending) return;
    /* A list this device has only a page of is named to the server, so the rows
       it never read are left alone. The rows this device edited, and the rows an
       action removed, travel by name: a list that was only opened is never read
       whole to be saved. */
    const holding = typeof rowsHolding === "function" ? rowsHolding() : [];
    const changedRows = typeof rowChanges === "function" ? rowChanges() : null;
    clearTimeout(cloudTimer);
    cloudTimer = setTimeout(async () => {
      let text;
      let safeState;
      try {
        safeState = stripPasswordFields(state);
        if (state.adminView && state.adminReturn) {
          const back = state.adminReturn;
          safeState.role = back.role;
          safeState.profile = back.profile;
        }
        DEVICE_SESSION_KEYS.forEach((key) => {
          delete safeState[key];
        });
        text = JSON.stringify(safeState);
      } catch {
        return;
      }
      if (text === lastCloud) return;
      /* The session list is written by the office, not by this device: a sign-in
         adds its row on the server, and a sign-out of another device travels in
         sessionRevoked. A save whose only change is that list would carry nothing
         the office does not already have, so it is not sent. That save was the
         last request a page open made for nothing. */
      try {
        const mine = JSON.parse(text), theirs = JSON.parse(lastCloud || "{}");
        const keys = Array.from(new Set([...Object.keys(mine), ...Object.keys(theirs)]));
        const changed = keys.filter((k) => JSON.stringify(mine[k]) !== JSON.stringify(theirs[k]));
        if (changed.length === 1 && changed[0] === "sessions") return;
      } catch {
      }
      if (cloudInFlight) {
        cloudQueued = true;
        return;
      }
      cloudInFlight = true;
      const baseText = lastCloud;
      const baseRev = cloudRev;
      /* Only the parts that changed since the last save travel to the server.
         The phone still keeps the whole office; it just stops re-sending it. */
      let changed = safeState;
      let removed = [];
      let partial = false;
      if (lastCloud) {
        let before = null;
        try {
          before = JSON.parse(lastCloud);
        } catch {
          before = null;
        }
        if (before && typeof before === "object") {
          partial = true;
          changed = {};
          Object.keys(safeState).forEach((key) => {
            let was;
            try {
              was = JSON.stringify(before[key]);
            } catch {
              was = "";
            }
            if (was !== JSON.stringify(safeState[key])) changed[key] = safeState[key];
          });
          removed = Object.keys(before).filter((key) => !(key in safeState));
          if (!Object.keys(changed).length && !removed.length) {
            lastCloud = text;
            cloudInFlight = false;
            return;
          }
        }
      }
      let pushOk = false;
      try {
        const res = await statePut(changed, baseRev, { partial, removed, holding, changedRows });
        if (res.ok) {
          pushOk = true;
          if (typeof rowsSaved === "function") rowsSaved();
          lastCloud = text;
          if (res.rev) cloudRev = Number(res.rev) || cloudRev;
          if (res.reviewAsk) setReviewAsk(res.reviewAsk);
          /* A record someone else changed first comes back as their copy. It is
             taken now, so the next save cannot put the old copy back. */
          if (res.photo && res.photo.warn) notePhotoStore(res.photo);
          if (Array.isArray(res.conflicts) && res.conflicts.length && typeof applyRowConflicts === "function") {
            applyRowConflicts(res.conflicts);
            try {
              lastCloud = JSON.stringify(stripPasswordFields(state));
            } catch {
              lastCloud = text;
            }
          }
          /* The office refused a statement line another phone posted first. This
             phone's books take the office's answer before the next save goes out. */
          const statementLock = Array.isArray(res.locked) ? res.locked : [];
          if (statementLock.length && typeof applyStatementLock === "function") {
            applyStatementLock(statementLock);
            try {
              lastCloud = JSON.stringify(sharedWorkspace(state) || {});
            } catch {
              lastCloud = text;
            }
          }
          /* The office refused a manual journal entry another phone posted first.
             This phone's books drop its own copy and keep the entry the office
             kept before the next save goes out. */
          const journalLock = Array.isArray(res.lockedJournal) ? res.lockedJournal : [];
          if (journalLock.length && typeof applyManualLock === "function") {
            applyManualLock(journalLock);
            try {
              lastCloud = JSON.stringify(sharedWorkspace(state) || {});
            } catch {
              lastCloud = text;
            }
          }
          /* The office refused a typed bank line another phone posted first.
             This phone's books drop its own copy and keep the line the office
             kept before the next save goes out. */
          const bankLineLock = Array.isArray(res.lockedBankLines) ? res.lockedBankLines : [];
          if (bankLineLock.length && typeof applyBankLineLock === "function") {
            applyBankLineLock(bankLineLock);
            try {
              lastCloud = JSON.stringify(sharedWorkspace(state) || {});
            } catch {
              lastCloud = text;
            }
          }
          /* The office refused an invoice another phone raised first. This
             phone drops its own copy and takes the invoice the office kept.
             lastCloud stays on what was sent, so the next save carries the
             removal of the invoice document this phone filed for its copy. */
          const invoiceLock = Array.isArray(res.lockedInvoices) ? res.lockedInvoices : [];
          if (invoiceLock.length && typeof applyInvoiceLock === "function") {
            applyInvoiceLock(invoiceLock);
          }
          /* The office held back an invoice over the owner's approval limit.
             This phone drops its copy and its invoice sheets and says why. */
          const approvalHeld = Array.isArray(res.heldInvoices) ? res.heldInvoices : [];
          if (approvalHeld.length && typeof applyApprovalHeld === "function") {
            applyApprovalHeld(approvalHeld);
          }
          /* The office refused a pay run another phone saved first. This phone
             drops its own copy and takes the run the office kept. */
          const runLock = Array.isArray(res.lockedRuns) ? res.lockedRuns : [];
          if (runLock.length && typeof applyPayRunLock === "function") {
            applyPayRunLock(runLock);
          }
          /* The office refused a payroll person another phone saved first. This
             phone drops its own copy and takes the person the office kept. */
          const employeeLock = Array.isArray(res.lockedEmployees) ? res.lockedEmployees : [];
          if (employeeLock.length && typeof applyEmployeeLock === "function") {
            applyEmployeeLock(employeeLock);
          }
          /* The office refused a customer another phone saved first. This
             phone drops its own copy and takes the customer the office kept. */
          const customerLock = Array.isArray(res.lockedCustomers) ? res.lockedCustomers : [];
          if (customerLock.length && typeof applyCustomerLock === "function") {
            applyCustomerLock(customerLock);
          }
          /* The office refused a contractor another phone saved first. This
             phone drops its own copy and takes the contractor the office kept. */
          const contractorLock = Array.isArray(res.lockedContractors) ? res.lockedContractors : [];
          if (contractorLock.length && typeof applyContractorLock === "function") {
            applyContractorLock(contractorLock);
          }
          /* The office refused a message thread another phone started first.
             This phone drops its own thread and takes the thread the office kept. */
          const threadLock = Array.isArray(res.lockedThreads) ? res.lockedThreads : [];
          if (threadLock.length && typeof applyThreadLock === "function") {
            applyThreadLock(threadLock);
          }
          /* The office refused a review another phone saved first. This phone
             drops its own review and takes the review the office kept. */
          const reviewLock = Array.isArray(res.lockedReviews) ? res.lockedReviews : [];
          if (reviewLock.length && typeof applyReviewLock === "function") {
            applyReviewLock(reviewLock);
          }
          /* The office refused a document another phone filed first. This phone
             drops its own document and takes the document the office kept. */
          const documentLock = Array.isArray(res.lockedDocuments) ? res.lockedDocuments : [];
          if (documentLock.length && typeof applyDocumentLock === "function") {
            applyDocumentLock(documentLock);
          }
          /* The office refused an alert another phone raised first. This phone
             drops its own alert and takes the alert the office kept. */
          const alertLock = Array.isArray(res.lockedAlerts) ? res.lockedAlerts : [];
          if (alertLock.length && typeof applyAlertLock === "function") {
            applyAlertLock(alertLock);
          }
          /* The office refused an audit line another phone recorded first. This
             phone drops its own line and takes the line the office kept. */
          const auditLock = Array.isArray(res.lockedAuditLines) ? res.lockedAuditLines : [];
          if (auditLock.length && typeof applyAuditLock === "function") {
            applyAuditLock(auditLock);
            try {
              lastCloud = JSON.stringify(sharedWorkspace(state) || {});
            } catch {
              lastCloud = text;
            }
          }
          /* The office refused a daily progress report another phone logged
             first. This phone drops its own report and takes the report the
             office kept. */
          const progressLock = Array.isArray(res.lockedProgress) ? res.lockedProgress : [];
          if (progressLock.length && typeof applyProgressLock === "function") {
            applyProgressLock(progressLock);
            try {
              lastCloud = JSON.stringify(sharedWorkspace(state) || {});
            } catch {
              lastCloud = text;
            }
          }
          /* The office refused a job another phone started first. This phone
             drops its own job and takes the job the office kept. */
          const jobLock = Array.isArray(res.lockedJobs) ? res.lockedJobs : [];
          if (jobLock.length && typeof applyJobLock === "function") {
            applyJobLock(jobLock);
          }
          /* The office refused an estimate another phone priced first. This
             phone drops its own estimate and takes the estimate the office kept. */
          const estimateLock = Array.isArray(res.lockedEstimates) ? res.lockedEstimates : [];
          if (estimateLock.length && typeof applyEstimateLock === "function") {
            applyEstimateLock(estimateLock);
          }
          /* The office refused a roofing quote another phone sent first. This
             phone drops its own quote and takes the quote the office kept. */
          const quoteLock = Array.isArray(res.lockedQuotes) ? res.lockedQuotes : [];
          if (quoteLock.length && typeof applyQuoteLock === "function") {
            applyQuoteLock(quoteLock);
          }
          /* The office refused a purchase order another phone raised first. This
             phone drops its own order and takes the order the office kept. */
          const poLock = Array.isArray(res.lockedPurchaseOrders) ? res.lockedPurchaseOrders : [];
          if (poLock.length && typeof applyPurchaseOrderLock === "function") {
            applyPurchaseOrderLock(poLock);
          }
          /* The office refused an escrow record another phone opened first. This
             phone drops its own record and takes the record the office kept. */
          const escrowLock = Array.isArray(res.lockedEscrows) ? res.lockedEscrows : [];
          if (escrowLock.length && typeof applyEscrowLock === "function") {
            applyEscrowLock(escrowLock);
          }
        } else if (res.status === 413) {
          if (typeof toast === "function") toast("Photo store is full", res.error || "Remove old pictures, then send this one again.", "warn");
        } else if (res.status === 409 && res.data) {
          let base = {};
          try {
            base = baseText ? JSON.parse(baseText) : {};
          } catch {
            base = {};
          }
          const merged = mergeWorkspace(base, state, res.data);
          if (merged.value && typeof merged.value === "object") {
            applyRemoteState(merged.value, res.rev);
            lastCloud = JSON.stringify(sharedWorkspace(res.data) || {});
            cloudRev = Number(res.rev) || cloudRev;
            save();
            window.dispatchEvent(new CustomEvent("tsf:merge-complete", { detail: { count: merged.conflicts.length } }));
          }
        }
      } catch {
      }
      cloudInFlight = false;
      if (typeof window !== "undefined" && typeof CustomEvent === "function") {
        try {
          window.dispatchEvent(new CustomEvent("tsf:cloud-result", { detail: { ok: pushOk } }));
        } catch (err) {
        }
      }
      if (cloudQueued) {
        cloudQueued = false;
        pushCloud();
      }
    }, CLOUD_DELAY);
  };
  /* A warning before the picture store fills, so the office can clear old photos
     while there is still room. The bell note arrives once, the toast once a day. */
  function notePhotoStore(photo) {
    const s2 = get();
    const percent = Math.max(0, Math.round(Number(photo && photo.percent) || 0));
    s2.alerts = Array.isArray(s2.alerts) ? s2.alerts : [];
    if (!s2.alerts.some((a) => a && a.id === "PHOTO-STORE-WARN")) {
      s2.alerts.unshift({
        id: "PHOTO-STORE-WARN",
        tone: "warn",
        title: "Photo storage is filling up",
        body: `The pictures take ${percent}% of the store. Clear old job pictures before it is full, or new pictures will be refused.`,
        at: (/* @__PURE__ */ new Date()).toISOString(),
        read: false,
        icon: "camera",
        link: "#/roofing-documents",
        roles: ["admin"],
        kind: "storage",
        contractorId: "",
        customerEmail: "",
        salesId: "",
        salesEmail: "",
        action: null
      });
      save();
    }
    let last = 0;
    try {
      last = Number(localStorage.getItem("tsf-photo-warn-at")) || 0;
    } catch (err) {
      last = 0;
    }
    if (Date.now() - last < 24 * 60 * 60 * 1e3) return;
    try {
      localStorage.setItem("tsf-photo-warn-at", String(Date.now()));
    } catch (err) {
      /* A browser that keeps no notes still gets the bell entry. */
    }
    if (typeof toast === "function") toast("Photo storage is filling up", `Pictures take ${percent}% of the store. Clear old ones before it is full.`, "warn");
  }
  var normalizeWeather = (s2) => {
    const r = s2 && s2.roofing;
    if (!r) return;
    if (!Array.isArray(r.weatherTowns) || !r.weatherTowns.length) r.weatherTowns = WEATHER_CITIES.slice();
    if (!r.liveWeather || typeof r.liveWeather !== "object" || Array.isArray(r.liveWeather)) r.liveWeather = {};
    if (!r.geoCache || typeof r.geoCache !== "object" || Array.isArray(r.geoCache)) r.geoCache = {};
    if (!Array.isArray(r.estimates)) r.estimates = [];
  };
  function mergePublicMainPartners(payload = {}) {
    const s2 = get();
    s2.roofing = s2.roofing || {};
    s2.roofing.contractors = Array.isArray(s2.roofing.contractors) ? s2.roofing.contractors : [];
    const partners = Array.isArray(payload.partners) ? payload.partners : [];
    partners.forEach((p) => {
      if (!p || !p.id || !p.mainPartner?.active) return;
      const i = s2.roofing.contractors.findIndex((c) => c.id === p.id);
      const next = { ...p, publicCard: true };
      if (i >= 0) s2.roofing.contractors[i] = { ...s2.roofing.contractors[i], ...next };
      else s2.roofing.contractors.push(next);
    });
    if (Array.isArray(payload.reviews) && payload.reviews.length) {
      const seen = new Set((s2.roofing.reviews || []).map((r) => r.id));
      s2.roofing.reviews = [...payload.reviews.filter((r) => r && !seen.has(r.id)), ...s2.roofing.reviews || []];
    }
    if (Array.isArray(payload.outside)) {
      s2.roofing.outsidePartners = Array.isArray(s2.roofing.outsidePartners) ? s2.roofing.outsidePartners : [];
      payload.outside.forEach((p) => {
        if (!p || !p.id || !p.active) return;
        const i = s2.roofing.outsidePartners.findIndex((x) => x.id === p.id);
        if (i >= 0) s2.roofing.outsidePartners[i] = { ...s2.roofing.outsidePartners[i], ...p, publicCard: true };
        else s2.roofing.outsidePartners.push({ ...p, publicCard: true });
      });
    }
    return partners.length;
  }
  /* A visitor who is not signed in sees the live market listings, store shelf
     and pawn shop from the server, view only. The copies live in this browser
     only and never go back to the server. */
  function mergePublicShowcase(payload = {}) {
    const s2 = get();
    const listings = Array.isArray(payload.market?.listings) ? payload.market.listings : null;
    if (listings) s2.market = { ...(s2.market && typeof s2.market === "object" ? s2.market : {}), listings };
    const items = Array.isArray(payload.store?.items) ? payload.store.items : null;
    /* An office shelf that holds no stored items keeps the standard shelf, the
       same one a signed-in visitor sees on a fresh office. */
    if (items && items.length) {
      const held = s2.tigerStore && typeof s2.tigerStore === "object" ? s2.tigerStore : {};
      s2.tigerStore = { ...held, items, orders: [], carts: {} };
    }
    const shop = Array.isArray(payload.pawns?.shop) ? payload.pawns.shop : null;
    if (shop && shop.length) {
      const held = s2.pawns && typeof s2.pawns === "object" && !Array.isArray(s2.pawns) ? s2.pawns : {};
      s2.pawns = { ...held, shop, seeded: true };
    }
    return true;
  }
  function applyRemoteState(remote2, rev) {
    if (!remote2 || typeof remote2 !== "object" || !remote2.roofing || !Array.isArray(remote2.roofing.workOrders)) return false;
    const keep = {
      role: state.role,
      roleName: state.roleName,
      auth: state.auth,
      profile: state.profile,
      remote: state.remote,
      ownerEmail: state.ownerEmail,
      ownerName: state.ownerName,
      customerSession: state.customerSession,
      staffSession: state.staffSession,
      staffContractorId: state.staffContractorId,
      adminView: state.adminView,
      adminReturn: state.adminReturn
    };
    const next = stripPasswordFields(scrubLegacyCopy(remote2));
    const migrated = !next.cleanSlate;
    const needsReset = next.resetEpoch !== ZERO_STATE_EPOCH;
    if (migrated || needsReset) blankCompanyData(next);
    /* The role is this device's view, not company data. A workspace pulled after
       a sign-in must not put the previous device's view back over the account
       that just signed in. */
    next.role = ["sales", "contractor", "admin", "customer", "worker"].includes(keep.role) ? keep.role : ["sales", "contractor", "admin", "customer", "worker"].includes(next.role) ? next.role : "sales";
    next.auth = keep.auth;
    next.profile = keep.profile;
    next.remote = keep.remote;
    /* The signed-in owner keeps the owner identity the office gave this session,
       so a save pulled back from the office cannot demote that owner. */
    if (keep.remote && keep.remote.owner === true) {
      if (keep.ownerEmail) next.ownerEmail = keep.ownerEmail;
      if (keep.ownerName) next.ownerName = keep.ownerName;
    }
    next.customerSession = keep.customerSession;
    next.staffSession = keep.staffSession;
    next.staffContractorId = keep.staffContractorId;
    next.adminView = keep.adminView;
    next.adminReturn = keep.adminReturn;
    /* The screen role is this device's too: it comes from the signed-in person. */
    next.roleName = String(keep.roleName || next.roleName || "");
    next.permissions = next.permissions && typeof next.permissions === "object" && next.permissions.roles && typeof next.permissions.roles === "object" ? next.permissions : { roles: {}, people: {} };
    next.permissions.people = next.permissions.people && typeof next.permissions.people === "object" ? next.permissions.people : {};
    if (keep.adminView) next.role = keep.role;
    normalizeOwner(next);
    dropSampleApplications(next);
    dropTrialStaff(next);
    normalizeRoofingLists(next);
    next.version = 15;
    normalizeInstalledProgress(next);
    try {
      /* The signed-in customer seat is this device's session, not company
         data. A pulled workspace list must not sign the customer out. */
      normalizeCustomers(next, { checkSession: false });
    } catch {
    }
    try {
      normalizeShopNames(next);
    } catch {
    }
    if (!next.cleanSlate) {
      try {
        normalizeTakeoffs(next);
      } catch {
      }
    }
    try {
      refreshAuctionWindows(next);
    } catch {
    }
    try {
      normalizeWeather(next);
    } catch {
    }
    try {
      normalizeSeats(next);
    } catch {
    }
    try {
      normalizeSubscriptions(next);
    } catch {
    }
    normalizeTigerStore(next);
    try {
      normalizeBidFees(next);
    } catch {
    }
    retireBundleBonus(next);
    state = next;
    hydrated = true;
    if (rev) {
      cloudRev = Number(rev) || cloudRev;
      syncedRev = Number(rev) || syncedRev;
    }
    lastCloud = migrated || needsReset ? "" : JSON.stringify(sharedWorkspace(state) || {});
    save();
    try {
      window.dispatchEvent(new CustomEvent("tsf:state-applied"));
    } catch {
    }
    return true;
  }
  function save() {
    const { rest, parts } = splitParts(state);
    let localOk = true;
    try {
      // The quick copy is the small part: the big lists live in their own
      // records, so a reload parses the rest first. On a device without the
      // larger store, the whole office is kept in the quick copy as before.
      const json = JSON.stringify(!idbReady || idbBroken ? state : rest);
      if (json.length < MIRROR_LIMIT) localStorage.setItem(KEY, json);
      else localStorage.removeItem(KEY);
    } catch (err) {
      localOk = false;
      try {
        localStorage.removeItem(KEY);
      } catch (e) {
      }
    }
    if (!hydrated) return localOk || !idbBroken;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      try {
        await idbPut(IDB_KEY, rest);
        if (partsLoaded) {
          await idbPut(PART_KEYS.customers, parts.customers);
          await idbPut(PART_KEYS.workOrders, parts.workOrders);
          await idbPut(PART_KEYS.invoices, parts.invoices);
        await idbPut(PART_KEYS.employees, parts.employees);
        }
        idbReady = true;
      } catch (err) {
        idbBroken = true;
        console.warn("Could not save the workspace to IndexedDB", err);
      }
    }, 120);
    pushCloud();
    /* When the small copy could not be stored and IndexedDB is not usable, the
       caller gets false so a store action can roll its change back. */
    return localOk || !idbBroken;
  }
  async function saveNow() {
    clearTimeout(saveTimer);
    try {
      const { rest, parts } = splitParts(state);
      await idbPut(IDB_KEY, rest);
      if (partsLoaded) {
        await idbPut(PART_KEYS.customers, parts.customers);
        await idbPut(PART_KEYS.workOrders, parts.workOrders);
        await idbPut(PART_KEYS.invoices, parts.invoices);
      }
      idbReady = true;
      return true;
    } catch (err) {
      idbBroken = true;
      console.warn("Could not save demo state to IndexedDB", err);
      return false;
    }
  }
  function resetAll() {
    try {
      localStorage.removeItem(KEY);
      /* Device reset must also remove private Tool Delivery route snapshots and saved map tiles. */
      localStorage.removeItem("tsf-td-route-offline-v1");
    } catch (err) {
    }
    try {
      if (typeof caches !== "undefined" && caches.delete) {
        caches.delete("tiger-striped-route-tiles-v1").catch(() => {});
        caches.delete("tiger-striped-route-tiles-meta-v1").catch(() => {});
      }
    } catch (err) {
    }
    try { if (typeof tdRouteResetAll === "function") tdRouteResetAll(); } catch (err) {}
    if (hydrated) idbClear().catch(() => {
    });
    state = null;
    hydrated = true;
    load();
    save();
  }
  var get = () => load();
  var nextNumber = (key, { floor = 0, step: step2 = 1, taken = null } = {}) => {
    const s2 = get();
    s2.counters = s2.counters && typeof s2.counters === "object" ? s2.counters : {};
    let n4 = Math.max(Number(s2.counters[key]) || 0, Number(floor) || 0) + step2;
    let guard = 0;
    while (typeof taken === "function" && taken(n4) && guard < 500) {
      n4 += step2;
      guard += 1;
    }
    s2.counters[key] = n4;
    return n4;
  };
  var nextStampId = (prefix, used = []) => {
    const taken = new Set((used || []).filter(Boolean).map((value) => String(value)));
    let n4 = Number(String(Date.now()).slice(-6));
    let guard = 0;
    while (taken.has(`${prefix}-${n4}`) && guard < 1e6) {
      n4 += 1;
      guard += 1;
    }
    return `${prefix}-${n4}`;
  };
  function currentPersona() {
    const s2 = get();
    const base = PERSONAS[s2.role] || PERSONAS.sales;
    if (s2.auth?.signedOut || !s2.auth?.onboarded) {
      return { ...base, name: base.name, email: "", label: base.label, key: s2.role };
    }
    const me2 = s2.remote?.name || s2.profile?.name || "";
    if (["admin", "sales", "contractor"].includes(s2.role) && me2) {
      const out = { ...base, name: me2, email: s2.remote?.email || s2.profile?.email || s2.auth?.email || "", label: base.label, key: s2.role };
      if (s2.role === "contractor") {
        const list2 = s2.roofing?.contractors || [];
        const mail = String(s2.staffSession || s2.auth?.email || s2.remote?.email || "").trim().toLowerCase();
        const c = list2.find((x) => String(x.id) === String(s2.staffContractorId)) || (mail ? list2.find((x) => String(x.email || "").trim().toLowerCase() === mail) : null);
        if (c) {
          out.contractorId = c.id;
          out.company = c.company;
          out.label = "Partner";
        }
      }
      return out;
    }
    /* A crew member signs in under one partner. Everything they see is that
       partner's work; the partner's money is never part of their session. */
    if (s2.role === "worker") {
      const acct = (s2.staffAccounts || []).find((a) => String(a.email || "").toLowerCase() === String(s2.staffSession || s2.auth?.email || "").toLowerCase());
      const c = (s2.roofing?.contractors || []).find((x) => String(x.id) === String(s2.staffContractorId || acct?.refId || "")) || null;
      const out = { ...base, name: acct?.name || s2.profile?.name || base.name, email: acct?.email || s2.auth?.email || "", label: "Crew member", key: "worker", crew: acct?.crew || "" };
      if (c) {
        out.contractorId = c.id;
        out.company = c.company;
      }
      return out;
    }
    if (s2.role === "customer") {
      const mail = String(s2.customerSession || "").trim().toLowerCase();
      const c = mail ? (s2.customers || []).find((x) => String(x.email || "").trim().toLowerCase() === mail) : null;
      if (c) return { ...base, name: c.name, email: c.email, label: "Customer", customerId: c.id, key: "customer" };
    }
    if (s2.role === "contractor" && s2.staffSession) {
      const c = (s2.roofing?.contractors || []).find((x) => x.id === s2.staffContractorId) || (s2.roofing?.contractors || []).find((x) => String(x.email || "").toLowerCase() === String(s2.staffSession).toLowerCase());
      if (c) return { ...base, name: c.name, email: c.email || s2.staffSession, company: c.company, contractorId: c.id, label: "Partner", key: "contractor" };
    }
    if (s2.role === "sales" && s2.staffSession) {
      const st = (s2.roofing?.salesStaff || []).find((x) => x.id === s2.staffContractorId) || (s2.roofing?.salesStaff || []).find((x) => String(x.email || "").toLowerCase() === String(s2.staffSession).toLowerCase());
      if (st) return { ...base, name: st.name, email: st.email || s2.staffSession, label: "Sales associate", key: "sales" };
    }
    return { ...base, key: s2.role };
  }
  function setRole(role) {
    if (!["sales", "contractor", "admin", "customer", "worker"].includes(role)) return;
    const s2 = get();
    if (s2.adminView) return;
    s2.role = role;
    if (role === "customer") s2.customerSession = s2.customerSession || null;
    save();
  }
  var adminRoleLabel = (role) => ({ admin: "Administrator", sales: "Sales associate", contractor: "Partner", worker: "Crew member", customer: "Customer" })[role] || role;
  function startAdminView(target = {}) {
    const s2 = get();
    if (s2.role !== "admin") return { ok: false, reason: "admins-only" };
    if (s2.adminView) return { ok: false, reason: "already-viewing" };
    const role = ["admin", "sales", "contractor", "customer"].includes(target.role) ? target.role : "";
    const email = String(target.email || "").trim();
    if (!role || !email) return { ok: false, reason: "account-missing" };
    const actor = currentPersona();
    const now = (/* @__PURE__ */ new Date()).toISOString();
    addAudit({
      actor: actor.name || "Administrator",
      action: "Administrator opened another portal",
      subject: `${target.name || email} \xB7 ${adminRoleLabel(role)}`,
      outcome: `${actor.name || "Administrator"} opened ${email} \xB7 password not viewed`
    });
    s2.adminReturn = {
      role: s2.role,
      auth: { ...s2.auth || {} },
      profile: { ...s2.profile || {} },
      staffSession: s2.staffSession || null,
      staffContractorId: s2.staffContractorId || null,
      customerSession: s2.customerSession || null,
      remote: s2.remote ? { ...s2.remote } : null,
      actor: { name: actor.name || "Administrator", email: actor.email || "" }
    };
    s2.adminView = {
      role,
      email,
      name: target.name || email,
      company: target.company || "",
      refId: target.refId || null,
      customerId: target.customerId || null,
      startedAt: now,
      by: actor.name || "Administrator",
      byEmail: actor.email || ""
    };
    s2.role = role;
    if (role === "customer") {
      s2.customerSession = email;
      s2.staffSession = null;
      s2.staffContractorId = null;
    } else {
      s2.staffSession = email;
      s2.staffContractorId = target.refId || null;
      s2.customerSession = null;
    }
    s2.auth = { ...s2.auth || {}, email, signedOut: false, onboarded: true, lastLogin: now, loginDue: false };
    s2.profile = { ...s2.profile || {}, name: target.name || email, email };
    s2.remote = {
      email,
      name: target.name || email,
      company: target.company || "",
      role,
      status: role === "customer" ? "customer" : "hired",
      signedInAt: now
    };
    save();
    return { ok: true, view: s2.adminView };
  }
  function stopAdminView() {
    const s2 = get();
    const back = s2.adminReturn;
    const view2 = s2.adminView;
    if (!back) return { ok: false, reason: "not-viewing" };
    s2.role = back.role;
    s2.auth = { ...back.auth || s2.auth || {} };
    s2.profile = { ...back.profile || s2.profile || {} };
    s2.staffSession = back.staffSession;
    s2.staffContractorId = back.staffContractorId;
    s2.customerSession = back.customerSession;
    s2.remote = back.remote ? { ...back.remote } : null;
    delete s2.adminView;
    delete s2.adminReturn;
    addAudit({
      actor: back.actor?.name || s2.profile?.name || "Administrator",
      action: "Administrator returned from a portal",
      subject: `${view2?.name || view2?.email || "Account"} \xB7 ${adminRoleLabel(view2?.role)}`,
      outcome: `${back.actor?.name || "Administrator"} closed the admin view and returned to their own account`
    });
    save();
    return { ok: true };
  }
  function contractorById(id) {
    return get().roofing.contractors.find((c) => c.id === id) || null;
  }
  /* A partner can run more than one crew. The names the partner writes down are
     what they pick from when they bid, so a job records which crew was on it. */
  var partnerCrewNames = (c) => {
    const raw = Array.isArray(c?.crews) ? c.crews : [];
    const list2 = [];
    raw.forEach((x) => {
      const name = String(x || "").trim().slice(0, 40);
      if (name && !list2.some((y) => y.toLowerCase() === name.toLowerCase())) list2.push(name);
    });
    return list2.slice(0, 12);
  };
  /* The crew a job was won with, when the winning partner named one. */
  var crewOnJob = (w) => {
    const bids = w?.auction?.bids || [];
    const won = bids.find((b) => b.status === "won");
    return String((won || bids.find((b) => b.crewName))?.crewName || w?.auction?.crewName || "").trim();
  };
  /* Per-crew numbers, read from the work orders themselves: the units a crew
     installed are the days it logged against each job, so the totals can never
     drift away from the job file. Money is deliberately absent. */
  /* A weekly target is units installed across the last seven days, set per crew by the
     office on the partner card. Zero means no target has been set. */
  var crewTarget = (c, crew) => {
    if (!c) return 0;
    const key = String(crew || "").trim();
    const map = c.crewTargets && typeof c.crewTargets === "object" ? c.crewTargets : {};
    const own = Number(map[key]);
    if (Number.isFinite(own) && own > 0) return Math.round(own);
    const shared = Number(c.crewTarget);
    return Number.isFinite(shared) && shared > 0 ? Math.round(shared) : 0;
  };
  var crewTargetPct = (weekUnits, target) => {
    const t = Number(target) || 0;
    if (!t) return 0;
    return Math.min(999, Math.round((Number(weekUnits) || 0) / t * 100));
  };
  var crewStats = (partnerId = "") => {
    const s2 = get();
    const map = /* @__PURE__ */ new Map();
    const row2 = (name) => {
      if (!map.has(name)) map.set(name, { crew: name, units: 0, jobs: /* @__PURE__ */ new Set(), days: /* @__PURE__ */ new Set(), monthUnits: 0, weekUnits: 0, lastDay: "", reports: 0 });
      return map.get(name);
    };
    const monthKeyNow2 = todayISO().slice(0, 7);
    const weekStart = addDays(todayISO(), -6);
    const orders = s2.roofing?.workOrders || [];
    const addDay = (r, day, qty) => {
      const n4 = Number(qty) || 0;
      if (!n4) return;
      r.units += n4;
      r.days.add(day);
      if (!r.lastDay || String(day) > r.lastDay) r.lastDay = String(day);
      if (String(day).startsWith(monthKeyNow2)) r.monthUnits += n4;
      if (String(day) >= weekStart) r.weekUnits += n4;
    };
    orders.forEach((w) => {
      if (partnerId && String(w.auction?.winnerId || "") !== String(partnerId)) return;
      const won = crewOnJob(w);
      if (won) row2(won).jobs.add(w.id);
      const crewMap = w.crewInstalled && typeof w.crewInstalled === "object" ? w.crewInstalled : {};
      if (Object.keys(crewMap).length) {
        Object.entries(crewMap).forEach(([name, days]) => {
          const r = row2(String(name || "Unassigned"));
          r.jobs.add(w.id);
          Object.entries(days || {}).forEach(([day, qty]) => addDay(r, String(day), qty));
        });
      } else if (won) {
        /* Older jobs have a total per day on the job and no separate crew day
           log. Credit that work to the crew the job was won with, so a crew's
           graph and its totals always tell the same story. */
        const r = row2(won);
        Object.entries(w.installed || {}).forEach(([day, qty]) => addDay(r, String(day), qty));
      }
    });
    (s2.roofing?.crewLog || []).forEach((l) => {
      if (!l.crewName) return;
      if (partnerId) {
        const w = orders.find((x) => x.id === l.woId);
        if (!w || String(w.auction?.winnerId || "") !== String(partnerId)) return;
      }
      row2(l.crewName).reports += 1;
    });
    return [...map.values()].map((r) => ({
      crew: r.crew,
      units: r.units,
      monthUnits: r.monthUnits,
      weekUnits: r.weekUnits,
      jobCount: r.jobs.size,
      dayCount: r.days.size,
      lastDay: r.lastDay,
      reports: r.reports
    })).sort((a, b) => b.units - a.units);
  };
  /* Seven rolling windows for the crew graph: 7, 14, 30, 60, 120, 240 and 365
     days. Each window is compared with the same number of days just before it,
     so a longer rolling total is never mistaken for a jump in output. */
  var CREW_STAT_PERIODS = [7, 14, 30, 60, 120, 240, 365];
  var crewStatKey = (crew, key) => `${String(crew || "").trim()}::${String(key || "").trim()}`;
  var crewInstallDays = (partnerId, crewName) => {
    const s2 = get();
    const want = String(crewName || "").trim().toLowerCase();
    const days = /* @__PURE__ */ new Map();
    if (!want) return days;
    const add = (day, qty, job) => {
      const key = String(day || "").slice(0, 10);
      const n4 = Number(qty) || 0;
      if (!key || !(n4 > 0)) return;
      if (!days.has(key)) days.set(key, { bundles: 0, jobs: /* @__PURE__ */ new Map() });
      const rec = days.get(key);
      rec.bundles += n4;
      rec.jobs.set(job.id, (rec.jobs.get(job.id) || 0) + n4);
    };
    (s2.roofing?.workOrders || []).forEach((w) => {
      if (!w || (partnerId && String(w.auction?.winnerId || "") !== String(partnerId))) return;
      const job = { id: String(w.id || ""), title: String(w.title || ""), address: String(w.address || "") };
      const crewMap = w.crewInstalled && typeof w.crewInstalled === "object" ? w.crewInstalled : {};
      const entries = Object.entries(crewMap);
      if (entries.length) {
        entries.forEach(([name, log]) => {
          if (String(name || "").trim().toLowerCase() !== want) return;
          Object.entries(log || {}).forEach(([day, qty]) => add(day, qty, job));
        });
        return;
      }
      const won = String(crewOnJob(w) || "").trim().toLowerCase();
      if (won && won === want) Object.entries(w.installed || {}).forEach(([day, qty]) => add(day, qty, job));
    });
    return days;
  };
  var crewStatsSeries = (partnerId, crewName, today = todayISO()) => {
    const days = crewInstallDays(partnerId, crewName);
    const periods = CREW_STAT_PERIODS.map((n4) => {
      const start = addDays(today, -(n4 - 1));
      const prevStart = addDays(today, -(2 * n4 - 1));
      const prevEnd = addDays(today, -n4);
      let units = 0, previous = 0, activeDays = 0;
      let topDay = { day: "", units: 0 };
      const jobTotals = /* @__PURE__ */ new Map();
      days.forEach((rec, day) => {
        if (day >= start && day <= today) {
          units += rec.bundles;
          if (rec.bundles > 0) activeDays += 1;
          if (rec.bundles > topDay.units) topDay = { day, units: rec.bundles };
          rec.jobs.forEach((qty, jid) => jobTotals.set(jid, (jobTotals.get(jid) || 0) + qty));
        } else if (day >= prevStart && day <= prevEnd) {
          previous += rec.bundles;
        }
      });
      const delta = round2(units - previous);
      const pct = previous > 0 ? Math.round(delta / previous * 100) : units > 0 ? null : 0;
      const direction = units > previous ? "higher" : units < previous ? "lower" : "flat";
      const topJobs = [...jobTotals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, qty]) => {
        const w = (get().roofing?.workOrders || []).find((x) => x && String(x.id) === id);
        return { id, units: qty, address: w?.address || "", title: w?.title || "" };
      });
      return { days: n4, label: `${n4} days`, units: round2(units), previous: round2(previous), delta, pct, direction, activeDays, jobCount: jobTotals.size, topDay, topJobs };
    });
    const daily = Array.from({ length: 14 }, (_, i) => {
      const day = addDays(today, -(13 - i));
      const rec = days.get(day);
      return { day, units: rec ? round2(rec.bundles) : 0, jobCount: rec ? rec.jobs.size : 0 };
    });
    return { periods, daily, allTimeDays: days.size };
  };
  var crewStatsAnalysis = (partnerId, crewName, days) => {
    const n4 = Number(days) || 0;
    const series = crewStatsSeries(partnerId, crewName);
    const p = series.periods.find((x) => x.days === n4);
    if (!p) return "No period amount to compare yet.";
    const priorLabel = `the prior ${n4} days`;
    let lede;
    if (p.direction === "higher") lede = `Higher: ${numFmt(p.units)} bundles in the last ${n4} days, up ${numFmt(Math.abs(p.delta))} (${p.pct === null ? "new work" : `${p.pct >= 0 ? "+" : ""}${p.pct}%`}) from ${numFmt(p.previous)} in ${priorLabel}.`;
    else if (p.direction === "lower") lede = `Lower: ${numFmt(p.units)} bundles in the last ${n4} days, down ${numFmt(Math.abs(p.delta))} (${p.pct}%) from ${numFmt(p.previous)} in ${priorLabel}.`;
    else lede = `Level: ${numFmt(p.units)} bundles in the last ${n4} days, the same as ${numFmt(p.previous)} in ${priorLabel}.`;
    if (!p.units && !p.previous) return `${lede} No bundles were logged in either window yet.`;
    const bits = [lede];
    if (p.units > 0) {
      const perDay = round2(p.units / Math.max(1, p.activeDays));
      bits.push(`${p.activeDays} active day${p.activeDays === 1 ? "" : "s"} at ${numFmt(perDay)} bundles per active day across ${p.jobCount} job${p.jobCount === 1 ? "" : "s"}.`);
    }
    if (p.topJobs.length) bits.push(`Top job${p.topJobs.length === 1 ? "" : "s"}: ${p.topJobs.map((j) => `${j.id}${j.address ? ` (${j.address})` : ""} at ${numFmt(j.units)} bundles`).join("; ")}.`);
    if (p.topDay.day) bits.push(`Busiest day: ${fmtDate(p.topDay.day)} at ${numFmt(p.topDay.units)} bundles.`);
    return bits.join(" ");
  };
  var crewStatsDayInfo = (partnerId, crewName, day) => {
    const key = String(day || "").slice(0, 10);
    const days = crewInstallDays(partnerId, crewName);
    const rec = days.get(key);
    const units = rec ? round2(rec.bundles) : 0;
    const prevRec = days.get(addDays(key, -1));
    const prevUnits = prevRec ? round2(prevRec.bundles) : 0;
    let sum7 = 0;
    for (let i = 1; i <= 7; i += 1) {
      const r = days.get(addDays(key, -i));
      sum7 += r ? r.bundles : 0;
    }
    const avg7 = round2(sum7 / 7);
    const direction = units > prevUnits ? "higher" : units < prevUnits ? "lower" : "flat";
    const jobs = rec ? [...rec.jobs.entries()].map(([id, qty]) => {
      const w = (get().roofing?.workOrders || []).find((x) => x && String(x.id) === id);
      return { id, units: round2(qty), address: w?.address || "" };
    }).sort((a, b) => b.units - a.units) : [];
    let analysis;
    if (!units && !prevUnits) analysis = `No bundles logged on ${fmtDate(key)} or the day before.`;
    else if (direction === "higher") analysis = `Higher than the day before: ${numFmt(units)} bundles on ${fmtDate(key)} vs ${numFmt(prevUnits)} on ${fmtDate(addDays(key, -1))} (up ${numFmt(units - prevUnits)}).`;
    else if (direction === "lower") analysis = `Lower than the day before: ${numFmt(units)} bundles on ${fmtDate(key)} vs ${numFmt(prevUnits)} on ${fmtDate(addDays(key, -1))} (down ${numFmt(prevUnits - units)}).`;
    else analysis = `Level with the day before: ${numFmt(units)} bundles on ${fmtDate(key)}.`;
    analysis += ` Seven-day average before this day: ${numFmt(avg7)} bundles a day.`;
    if (jobs.length) analysis += ` Drivers: ${jobs.map((j) => `${j.id}${j.address ? ` (${j.address})` : ""} at ${numFmt(j.units)}`).join("; ")}.`;
    return { day: key, units, prevUnits, avg7, direction, jobs, analysis };
  };
  var crewStatsNote = (partnerId, crewName, key) => {
    const s2 = get();
    return (s2.roofing?.crewStatsNotes || []).find((r) => r && String(r.partnerId || "") === String(partnerId || "") && String(r.crew || "").trim() === String(crewName || "").trim() && String(r.key || "") === String(key || "")) || null;
  };
  function salesById(id) {
    return get().roofing.salesStaff.find((c) => c.id === id) || null;
  }
  function setWorkOrderRuns(id, runs = {}) {
    const w = workOrderById(id);
    if (!w || (w.trade || "roofing") !== "roofing") return null;
    const roof = withRuns(measureRoof(w), runs);
    if (!roof) return null;
    w.roof = roof;
    w.runs = { ...w.runs || {}, ...runs };
    const t = takeoff({ ...w, roof });
    w.matQty = { ...t.matQty };
    if (!w.matCost || !Object.keys(w.matCost).length) w.matCost = Object.fromEntries(MATERIALS.map((m) => [m.id, m.cost]));
    save();
    return w;
  }
  function setWorkOrderDimensions(id, patch = {}) {
    const w = workOrderById(id);
    if (!w || (w.trade || "roofing") !== "roofing") return null;
    const prev = measureRoof(w);
    const num3 = (v, def) => {
      const n4 = Number(v);
      return Number.isFinite(n4) ? n4 : def;
    };
    const areaSqft = clamp(Math.round(num3(patch.areaSqft, prev.areaSqft)), 100, 2e4);
    const type = ROOF_TYPES.some((t2) => t2.id === patch.type) ? patch.type : prev.type;
    const pitch = clamp(Math.round(num3(patch.pitch, prev.pitch) * 10) / 10, 2, 12);
    const penetrations = clamp(Math.round(num3(patch.penetrations, prev.penetrations)), 0, 80);
    const wastePct = clamp(Math.round(num3(patch.wastePct, w.wastePct ?? wasteFor(type) * 100)), 0, 40);
    const roof = withRuns({ ...roofFromArea(areaSqft, type, pitch, w.id || "WO"), penetrations }, w.runs || {});
    const t = takeoff({ ...w, areaSqft, roofType: type, pitch, wastePct, roof });
    w.areaSqft = areaSqft;
    w.roofType = type;
    w.pitch = pitch;
    w.wastePct = wastePct;
    w.roof = roof;
    w.squares = t.squares;
    w.bundles = t.bundles;
    w.matQty = { ...t.matQty };
    if (!w.matCost || !Object.keys(w.matCost).length) w.matCost = Object.fromEntries(MATERIALS.map((m) => [m.id, m.cost]));
    save();
    return w;
  }
  function workOrderById(id) {
    return get().roofing.workOrders.find((w) => w.id === id) || null;
  }
  function cardById(id) {
    return get().cards.find((c) => c.id === id) || null;
  }
  /* The office keeps one audit line for one reference and what it records.
     When another phone recorded the same line first, the office refuses this
     phone's line and answers with the line it kept. This phone drops its own
     copy (or, when the refused line was a change to a line the office already
     had, puts the office's copy back), takes the line the office kept, saves,
     draws the screen, and says so. */
  function applyAuditLock(locked) {
    const drops = Array.isArray(locked) ? locked : [];
    if (!drops.length) return 0;
    const s2 = get();
    s2.audit = Array.isArray(s2.audit) ? s2.audit : [];
    const list2 = s2.audit;
    const keyOf = (line) => String((line && (line.id || line.ref)) || "");
    const findOne = (id) => list2.findIndex((line) => keyOf(line) === id);
    drops.forEach((one) => {
      const id = String(one && one.id || "");
      if (!id) return;
      const at = findOne(id);
      if (one && one.oldLine && one.oldLine.id) {
        if (at >= 0) list2[at] = { ...one.oldLine };
        else list2.unshift({ ...one.oldLine });
        return;
      }
      if (at >= 0) list2.splice(at, 1);
      if (typeof rowRemoved === "function") rowRemoved("audit", id);
      const keep = one && one.line;
      if (keep && keep.id) {
        const at2 = findOne(String(keep.id));
        if (at2 >= 0) list2[at2] = { ...keep };
        else list2.unshift({ ...keep });
      }
    });
    save();
    if (typeof render === "function") render();
    else if (typeof rerender === "function") rerender();
    if (typeof toast === "function") {
      toast("Audit line saved on another phone", `Another phone recorded ${drops.length === 1 ? "this audit line" : `${drops.length} of these audit lines`} first. The office kept one line, and this phone took the office's copy.`, "warn");
    }
    return drops.length;
  }
  /* The office keeps one daily progress report for one job, one crew phone and
     one day. When another phone logged the same day first, the office refuses
     this phone's report and answers with the report it kept. This phone drops
     its own copy (or puts the office's copy of a refused correction back),
     takes the report the office kept, saves, draws the screen, and says so. */
  function applyProgressLock(locked) {
    const drops = Array.isArray(locked) ? locked : [];
    if (!drops.length) return 0;
    const s2 = get();
    s2.roofing = s2.roofing || {};
    if (!Array.isArray(s2.roofing.dailyProgress)) s2.roofing.dailyProgress = [];
    const list2 = s2.roofing.dailyProgress;
    const findOne = (id) => list2.findIndex((report) => report && String(report.id) === id);
    drops.forEach((one) => {
      const id = String(one && one.id || "");
      if (!id) return;
      const at = findOne(id);
      if (one && one.oldReport && one.oldReport.id) {
        if (at >= 0) list2[at] = { ...one.oldReport };
        else list2.unshift({ ...one.oldReport });
      } else if (at >= 0) {
        list2.splice(at, 1);
      }
      const keep = one && one.report;
      if (keep && keep.id) {
        const at2 = findOne(String(keep.id));
        if (at2 >= 0) list2[at2] = { ...keep };
        else list2.unshift({ ...keep });
      }
    });
    save();
    if (typeof render === "function") render();
    else if (typeof rerender === "function") rerender();
    if (typeof toast === "function") {
      toast("Progress report saved on another phone", `Another phone logged ${drops.length === 1 ? "this daily report" : `${drops.length} of these daily reports`} first. The office kept one report, and this phone took the office's copy.`, "warn");
    }
    return drops.length;
  }
  function addAudit({ actor, action, subject, outcome }) {
    const s2 = get();
    if (!Array.isArray(s2.audit)) s2.audit = [];
    let seq = Math.max(1042, Math.floor(Number(s2.auditSeq) || 1042)) + 1;
    const usedRefs = new Set(s2.audit.map((line) => line && line.ref).filter(Boolean));
    let ref = `AUD-${seq}`;
    while (usedRefs.has(ref)) {
      seq += 1;
      ref = `AUD-${seq}`;
    }
    s2.auditSeq = seq;
    let who = actor;
    if (!who) {
      try {
        who = currentPersona().name || "System";
      } catch (err) {
        who = "System";
      }
    }
    const actorPersona = currentPersona();
    const actorEmail = String(actorPersona.email || "").toLowerCase();
    const view2 = s2.adminView;
    const record = {
      ref,
      at: (/* @__PURE__ */ new Date()).toISOString(),
      /* Inside another portal, the action is still the target account's saved
         work, but the trail names the administrator who was holding the door. */
      actor: view2 && !who ? `${view2.by || "Administrator"} (admin view: ${actorPersona.name || view2.email})` : who || "System",
      actorEmail,
      actorRole: actorPersona.key || s2.role,
      viaAdmin: view2 ? { name: view2.by || "Administrator", email: view2.byEmail || "" } : null,
      action: action || "Action recorded",
      subject: subject || "\u2014",
      outcome: outcome || "\u2014"
    };
    const account = (s2.staffAccounts || []).find((a) => String(a.email || "").toLowerCase() === actorEmail) || (s2.customers || []).find((a) => String(a.email || "").toLowerCase() === actorEmail) || (s2.roofing?.contractors || []).find((a) => String(a.email || "").toLowerCase() === actorEmail) || (s2.roofing?.salesStaff || []).find((a) => String(a.email || "").toLowerCase() === actorEmail);
    if (account) {
      account.lastActiveAt = record.at;
      account.lastAction = record.action;
    }
    /* Every line is its own record in the cloud, so it carries an id no other
       device will pick for a different line: two phones can both be at AUD-1050
       and both lines still stay. The trail is never trimmed here; the office
       keeps two years and files the older lines before they go. */
    record.id = `${record.ref}-${Math.random().toString(36).slice(2, 6)}`;
    s2.audit.unshift(record);
    save();
    return record.ref;
  }
  function repairAuditTrail() {
    const s2 = get();
    if (!Array.isArray(s2.audit)) {
      s2.audit = [];
      return 0;
    }
    const now = Date.now();
    let fixed = 0;
    s2.audit.forEach((a) => {
      const t = new Date(a.at).getTime();
      if (!Number.isFinite(t)) {
        a.at = new Date(now).toISOString();
        fixed += 1;
      } else if (t > now + 6e4) {
        a.at = new Date(now - 9e4).toISOString();
        fixed += 1;
      }
      if (!a.actor) {
        a.actor = "System";
        fixed += 1;
      }
      if (!a.action) {
        a.action = "Action recorded";
        fixed += 1;
      }
      if (!a.subject) {
        a.subject = "\u2014";
        fixed += 1;
      }
      if (!a.outcome) {
        a.outcome = "\u2014";
        fixed += 1;
      }
    });
    const maxRef = s2.audit.reduce((n4, a) => Math.max(n4, Number(String(a.ref || "").replace(/\D/g, "")) || 0), 0);
    if ((s2.auditSeq || 0) < maxRef) {
      s2.auditSeq = maxRef;
      fixed += 1;
    }
    if (fixed) save();
    return fixed;
  }
  function addAlert({ tone = "info", title, body, icon: icon2 = "bell", link = "", roles = null, kind = "", contractorId = "", customerEmail = "", salesId = "", salesEmail = "", action = null, driverId = "" }) {
    const s2 = get();
    s2.alerts.unshift({ id: uid("AL"), tone, title, body, at: (/* @__PURE__ */ new Date()).toISOString(), read: false, icon: icon2, link, roles, kind, contractorId, customerEmail, salesId, salesEmail, action, driverId });
    save();
  }
  function addTransaction(tx) {
    const s2 = get();
    const record = {
      id: uid("TX"),
      at: (/* @__PURE__ */ new Date()).toISOString(),
      category: "Transfer",
      channel: "transfer",
      status: "posted",
      note: "",
      ...tx
    };
    if (!Array.isArray(s2.transactions)) s2.transactions = [];
    s2.transactions.unshift(record);
    save();
    return record;
  }
  function openCase({ kind = "Support", topic, priority: priority2 = "Normal", expectedInDays = 2, owner = "Client Care", message = "" }) {
    const s2 = get();
    const c = {
      id: caseNo(),
      kind,
      topic,
      status: "Open",
      priority: priority2,
      openedAt: (/* @__PURE__ */ new Date()).toISOString(),
      expected: addDays(todayISO(), expectedInDays),
      sla: `${expectedInDays} business day${expectedInDays === 1 ? "" : "s"}`,
      owner,
      messages: message ? [{ from: "customer", at: (/* @__PURE__ */ new Date()).toISOString(), body: message }] : [],
      records: ["Case intake record"]
    };
    s2.cases.unshift(c);
    save();
    return c;
  }
  var creditCompanyFunds = (amount, note = "", meta = {}) => {
    const s2 = get();
    s2.store = s2.store || { funds: 0, city: "Calgary", owned: [] };
    const delta = round2(Number(amount) || 0);
    const cash = meta.cash !== false;
    if (!delta && !meta.recordCharge) return Number(s2.store.funds) || 0;
    if (cash && delta) s2.store.funds = round2((Number(s2.store.funds) || 0) + delta);
    if (note) {
      const row2 = { at: (/* @__PURE__ */ new Date()).toISOString(), amount: cash ? delta : 0, note };
      if (meta.kind) row2.kind = meta.kind;
      if (meta.base != null) row2.base = round2(Number(meta.base) || 0);
      if (meta.gst != null) row2.gst = round2(Number(meta.gst) || 0);
      if (!cash) row2.cash = false;
      /* The ledger is what the books rebuild the bank from, so it cannot be
         trimmed to a screenful: dropping old rows would erase revenue and cash
         from the journal on the next rebuild. */
      s2.store.ledger = [row2, ...s2.store.ledger || []].slice(0, 4000);
    }
    save();
    return s2.store.funds;
  };
  var lifetimeBundles = () => {
    const r = get().roofing || {};
    return Math.max(0, Number(r.lifetimeBundles) || 0);
  };
  var bundleTotals = () => {
    const s2 = get();
    /* A customer session carries no office activity series, so this has to
       stay safe when the shell asks for company totals on their screens. */
    const series = Array.isArray(s2.roofing?.series?.bundles) ? s2.roofing.series.bundles : [];
    const day = series[series.length - 1]?.value || 0;
    const week = series.slice(-7).reduce((a, b) => a + b.value, 0);
    const month = series.reduce((a, b) => a + b.value, 0);
    const year = Math.round(month * 11.4);
    return { day, week, month, year };
  };
  var completedTotals = () => {
    const s2 = get();
    const jobs = s2.roofing.workOrders || [];
    const status2 = (w) => String(w.status || "").toLowerCase();
    const done = jobs.filter((w) => status2(w) === "completed" || status2(w) === "complete");
    const today2 = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
    const units = { roofing: 0, siding: 0, stone: 0, solar: 0, hvac: 0, electrical: 0, plumbing: 0, steam: 0, carpentry: 0, drywall: 0, welding: 0 };
    done.forEach((w) => {
      const t = units[w.trade || "roofing"] == null ? "roofing" : w.trade || "roofing";
      units[t] = round2((units[t] || 0) + (Number(w.bundles) || 0));
    });
    const totalUnits = round2(Object.values(units).reduce((n4, v) => n4 + v, 0));
    const finishedOn = (w) => String(w.completedAt || w.reportedAt || "").slice(0, 10);
    return {
      jobs: done.length,
      units,
      totalUnits,
      todayJobs: done.filter((w) => finishedOn(w) === today2).length,
      weekJobs: done.filter((w) => String(w.completedAt || w.reportedAt || "") >= weekAgo).length,
      todayUnits: round2(done.filter((w) => finishedOn(w) === today2).reduce((n4, w) => n4 + (Number(w.bundles) || 0), 0)),
      last: done.slice().sort((a, b) => new Date(b.completedAt || b.reportedAt || 0) - new Date(a.completedAt || a.reportedAt || 0))[0] || null
    };
  };
  /* How many photos the office asks for before a job is called finished, and the check
     that says whether this one has them. Read from the job's own photo list. */
  var PHOTO_MIN = 4;
  var photoCheck = (w) => {
    const list = Array.isArray(w?.crewPhotos) ? w.crewPhotos : [];
    const have = list.filter((p) => p && p.data).length;
    return {
      have,
      required: PHOTO_MIN,
      missing: Math.max(0, PHOTO_MIN - have),
      ok: have >= PHOTO_MIN,
      finished: String(w?.status || "") === "completed"
    };
  };
  var TICKET_STEPS = [
    { id: "quote", label: "Quote requested" },
    { id: "meeting", label: "Tiger Striped estimate meeting" },
    { id: "contract", label: "Customer contract signed & timeline given" },
    { id: "sold", label: "Sale of job \u2014 work order made" },
    { id: "materials", label: "Material order sent to supplier" },
    { id: "auction", label: "Job sent to auction" },
    { id: "progress", label: "Job progression \u2014 crew updates in portal" },
    { id: "complete", label: "Job complete & signed off" },
    { id: "satisfaction", label: "Customer satisfaction confirmed & sent to portal" },
    { id: "review", label: "Review of Tiger Striped & crew experience" },
    { id: "invoice", label: "Full invoice sent to customer portal" },
    { id: "payment", label: "Customer payment collected" },
    { id: "receipt", label: "Receipt sent to customer portal" }
  ];
  var ensureTicket = (w) => {
    if (!w.ticket || typeof w.ticket !== "object") w.ticket = { steps: {} };
    if (!w.ticket.steps || typeof w.ticket.steps !== "object") w.ticket.steps = {};
    return w.ticket;
  };
  var autoTicketStep = (w, id) => {
    const s2 = get();
    const auto = (date, by = "Tiger Striped") => ({ at: date || (/* @__PURE__ */ new Date()).toISOString(), by, auto: true });
    if (id === "quote" && w.createdAt) return auto(w.createdAt, w.createdBy || "Sales desk");
    if (id === "meeting" && w.quoteAcceptedAt) return auto(w.quoteAcceptedAt, w.quoteAcceptedBy || "Sales desk");
    if (id === "contract" && w.contract?.signedAt) return auto(w.contract.signedAt, w.contract.signedBy || "Customer");
    if (id === "sold" && String(w.status) !== "draft") return auto(w.createdAt, w.createdBy || "Sales desk");
    if (id === "materials" && w.materialOrderAt) return auto(w.materialOrderAt, w.materialOrderBy || "Sales desk");
    if (id === "auction" && w.auction && w.auction.status !== "draft" && w.auction.status !== void 0) return auto(w.auction.postedAt || w.auction.awardedAt, "Sales desk");
    if (id === "progress") {
      const rep = (s2.roofing?.dailyProgress || []).filter((r) => r.woId === w.id).sort((a, b) => new Date(b.at) - new Date(a.at))[0];
      if (rep) return auto(rep.at, "Crew");
    }
    if (id === "complete" && String(w.status) === "completed") return auto(w.completedAt || w.reportedAt, w.completedBy || "Crew");
    if (id === "satisfaction" && w.reviewedAt) return auto(w.reviewedAt, w.reviewBy || "Customer");
    if (id === "review" && w.reviewedAt) return auto(w.reviewedAt, w.reviewBy || "Customer");
    if (id === "invoice") {
      const inv = (s2.invoices || []).find((i) => i.woId === w.id);
      if (inv) return auto(inv.issued || inv.paidAt, "Tiger Striped office");
    }
    if (id === "payment") {
      const mine = (s2.invoices || []).filter((i) => i && i.woId === w.id);
      const paid = mine.filter((i) => i.status === "paid").sort((a, b) => new Date(b.paidAt || 0) - new Date(a.paidAt || 0));
      if (mine.length && paid.length === mine.length) return auto(paid[0]?.paidAt || mine[0].issued, "Customer");
    }
    if (id === "receipt") {
      const mine = (s2.invoices || []).filter((i) => i && i.woId === w.id);
      const paid = mine.filter((i) => i.status === "paid").sort((a, b) => new Date(b.paidAt || 0) - new Date(a.paidAt || 0));
      if (mine.length && paid.length === mine.length) return auto(paid[0]?.paidAt || mine[0].issued, "Tiger Striped office");
    }
    return null;
  };
  var ticketStep = (w, id) => {
    const t = ensureTicket(w);
    const rec2 = t.steps[id];
    if (rec2?.skipped) return null;
    if (rec2?.at) return rec2;
    return autoTicketStep(w, id);
  };
  var ticketProgress = (w) => {
    const done = TICKET_STEPS.filter((x) => ticketStep(w, x.id)).length;
    const next = TICKET_STEPS.find((x) => !ticketStep(w, x.id)) || null;
    return { done, total: TICKET_STEPS.length, next, pct: Math.round(done / TICKET_STEPS.length * 100) };
  };
  var markTicketStep = (w, id, by, note = "") => {
    const t = ensureTicket(w);
    t.steps[id] = { at: (/* @__PURE__ */ new Date()).toISOString(), by: by || "Sales desk", note };
    sendStepEmail(w, id, t.steps[id]);
    return t.steps[id];
  };
  var unmarkTicketStep = (w, id) => {
    const t = ensureTicket(w);
    t.steps[id] = { skipped: true, by: "Sales desk", at: (/* @__PURE__ */ new Date()).toISOString() };
  };
  /* The address on the customer's file, or the one they left on a quote
     request. Empty when neither is on file; nothing is made up here. */
  var customerEmailOnFile = (w) => {
    const s2 = get();
    const name = String(w?.customer || "").trim().toLowerCase();
    const acct2 = (s2.customers || []).find((c) => String(c.name || "").trim().toLowerCase() === name);
    if (acct2?.email) return String(acct2.email);
    const q = (s2.roofing?.quoteRequests || []).find((x) => String(x.name || "").trim().toLowerCase() === name);
    return String(q?.email || "");
  };
  var customerEmailFor = (w) => {
    const onFile = customerEmailOnFile(w);
    if (onFile) return onFile;
    const name = String(w.customer || "").trim().toLowerCase();
    const slug2 = name.replace(/[^a-z]+/g, ".").replace(/^\.+|\.+$/g, "") || "homeowner";
    return `${slug2}@example.com`;
  };
  /* Who pays the bill. A job is paid by the homeowner or by an insurance
     company. The insurer's name, address and claim sit on the job so the office
     can copy them on every message the customer gets. */
  var PAYERS = [
    { id: "customer", label: "The customer" },
    { id: "insurance", label: "The insurance company" }
  ];
  var payerOfJob = (w) => (String(w?.payer || "") === "insurance" ? "insurance" : "customer");
  var insurancePaysJob = (w) => payerOfJob(w) === "insurance";
  /* A supplement is extra scope or money asked for after the first scope of
     loss. Each one keeps its date, amount, status and a short note. */
  var INSURANCE_SUPP_STATUSES = [
    { id: "requested", label: "Requested" },
    { id: "approved", label: "Approved" },
    { id: "paid", label: "Paid" },
    { id: "denied", label: "Denied" }
  ];
  var insuranceSuppStatus = (value) => {
    const id = String(value || "").toLowerCase();
    return INSURANCE_SUPP_STATUSES.some((x2) => x2.id === id) ? id : "requested";
  };
  var insuranceSuppStatusLabel = (value) => (INSURANCE_SUPP_STATUSES.find((x2) => x2.id === insuranceSuppStatus(value)) || {}).label || "Requested";
  var insuranceSupplements = (w) => {
    const held = w && w.insurance && typeof w.insurance === "object" ? w.insurance : {};
    const list = Array.isArray(held.supplements) ? held.supplements : [];
    const out = [];
    list.forEach((raw3, i) => {
      const row = raw3 && typeof raw3 === "object" ? raw3 : {};
      const amount = round2(Math.max(0, Number(row.amount) || 0));
      const date = String(row.date || "").slice(0, 10);
      const note = String(row.note || "").trim().slice(0, 300);
      if (!(amount > 0) && !date && !note) return;
      out.push({
        id: String(row.id || `SUP-${i + 1}`),
        date,
        amount,
        status: insuranceSuppStatus(row.status),
        note,
        at: String(row.at || ""),
        by: String(row.by || "")
      });
    });
    return out;
  };
  var insuranceOnJob = (w) => {
    const held = w && w.insurance && typeof w.insurance === "object" ? w.insurance : {};
    return {
      company: String(held.company || "").trim(),
      email: String(held.email || "").trim().toLowerCase(),
      claim: String(held.claim || "").trim(),
      adjuster: String(held.adjuster || "").trim(),
      adjusterDate: String(held.adjusterDate || "").slice(0, 10),
      supplements: insuranceSupplements(w)
    };
  };
  var insuranceJobList = () => (get().roofing?.workOrders || []).filter((w) => w && insurancePaysJob(w));
  var STEP_EMAIL = {
    quote: (w) => ({
      subject: `Your quote request is open \u2014 ${w.id}`,
      lines: [
        `Thanks for asking Tiger Striped about ${w.address}, ${w.city}.`,
        "We have your request on file and a sales associate will call you to book the estimate meeting.",
        "Every step after this one is ticked in your portal and emailed to you the same day."
      ]
    }),
    meeting: (w) => ({
      subject: `Your estimate meeting \u2014 ${w.id}`,
      lines: [
        "Your estimate meeting is booked.",
        `We will walk ${w.address}, measure the work and price it in one visit. Nothing is ordered, booked or charged before you sign.`
      ]
    }),
    contract: (w) => ({
      subject: `Your contract and timeline \u2014 ${w.id}`,
      lines: [
        "Your contract is signed and the timeline we agreed is on file.",
        "A copy sits in your portal under contracts, with the start and finish dates we promised."
      ]
    }),
    sold: (w) => ({
      subject: `Your job is confirmed \u2014 ${w.id}`,
      lines: [
        `Your ${String(w.trade || "roofing")} work at ${w.address} is confirmed.`,
        "The work order is written with your price, the materials and the measurement. The office takes it from here."
      ]
    }),
    materials: (w) => ({
      subject: `Materials ordered for ${w.address}`,
      lines: [
        "The material order has gone to the supplier for your job.",
        "Everything is booked to arrive before the crew starts, so nobody is waiting on a delivery."
      ]
    }),
    auction: (w) => ({
      subject: `Your job is live in the auction \u2014 ${w.id}`,
      lines: [
        "Approved Alberta crews are bidding on your job right now.",
        "You can watch your own auction in the portal. You see your property and nothing else \u2014 bid amounts and pricing stay with Tiger Striped."
      ]
    }),
    progress: (w) => {
      /* The update email carries the savings with the pictures, so the homeowner
         sees the auction saving and the 4% and 3% money in the same message. */
      const saved2 = typeof customerReturnFor === "function" ? customerReturnFor(w) : null;
      const inv = (get().invoices || []).find((i) => i.woId === w.id);
      const rates = inv && inv.rateReturn != null ? round2(inv.rateReturn) : saved2?.rates || 0;
      const profit = inv && inv.profitShare != null ? round2(inv.profitShare) : saved2?.profit || 0;
      const auction = saved2?.auction || 0;
      const money2 = [];
      if (auction > 5e-3) money2.push(`Auction saving passed to you: ${money(auction)}`);
      if (rates > 5e-3) money2.push(`4% rate saving off your bill: ${money(rates)}`);
      if (profit > 5e-3) money2.push(`3% profit share off your bill: ${money(profit)}`);
      if (money2.length) {
        money2.push(`Total saved so far: ${money(round2(auction + rates + profit))}`);
      }
      return {
        subject: `Crew update on ${w.address}`,
        lines: [
          "The crew has sent an update from your job.",
          "The progress bar, the day's pictures and their note are in your portal now. If anything in a picture concerns you, call the office and quote the job number.",
          ...money2.length ? ["", "Money saved on this job:", ...money2] : []
        ]
      };
    },
    complete: (w) => ({
      subject: `Your job is signed off \u2014 ${w.address}`,
      lines: [
        "The crew has finished and the site is swept.",
        "Your walk-through is done, the job file is complete and the invoice comes next."
      ]
    }),
    satisfaction: (w) => ({
      subject: "Thank you from Tiger Striped",
      lines: [
        "Your satisfaction is recorded on the job file.",
        "If anything is not right, call the office before you pay \u2014 we would rather fix it now."
      ]
    }),
    review: (w) => ({
      subject: "How did we do?",
      lines: [
        "Your job is closed and your review is on file.",
        "It goes on the crew's card on the roster, and it is how the next homeowner knows who to trust."
      ]
    }),
    invoice: (w) => ({
      subject: `Your invoice \u2014 ${w.address}`,
      lines: [
        "Your full invoice is in your portal with the work, the GST and any balance shown.",
        "Pay it from the portal whenever you are ready \u2014 there is no rush and no late fee on the day it lands."
      ]
    }),
    payment: (w) => ({
      subject: "Payment received \u2014 thank you",
      lines: [
        "We have your payment in full and your balance is zero.",
        "Your receipt follows by email and is filed in the portal."
      ]
    }),
    receipt: (w) => ({
      subject: `Your receipt \u2014 ${w.id}`,
      lines: [
        "Your receipt is filed in the portal with the amount paid, the GST and the method.",
        "Keep it with your house papers."
      ]
    })
  };
  var stepEmailTemplate = (w, id) => {
    const t = STEP_EMAIL[id];
    if (t) return t(w);
    const label = (TICKET_STEPS.find((x) => x.id === id) || {}).label || id;
    return { subject: `${label} \u2014 ${w.id}`, lines: [`${label} is done on ${w.address}.`] };
  };
  var deliverRecordedEmail = (email, extraAttachments = null) => {
    if (!email || !email.to) return Promise.resolve(null);
    const job2 = emailJobInfo(email.woId ? workOrderById(email.woId) : null);
    const attachments = Array.isArray(extraAttachments) && extraAttachments.length ? extraAttachments : Array.isArray(email.attachments) && email.attachments.length ? email.attachments : void 0;
    return deliverEmail({ to: email.to, subject: email.subject, text: email.body, job: job2, attachments }).then((out) => {
      if (out?.ok) {
        email.delivered = out.id || true;
        email.providerId = typeof out.id === "string" ? out.id : null;
        email.simulated = false;
        email.deliveryError = null;
      } else {
        email.simulated = true;
        email.deliveryError = out?.reason || "not-configured";
      }
      save();
      return out;
    }).catch(() => null);
  };
  var sendStepEmail = (w, id, rec2) => {
    if (!w || !w.id) return null;
    const s2 = get();
    s2.roofing.emails = s2.roofing.emails || [];
    const key = `${w.id}|${id}`;
    if (s2.roofing.emails.some((e) => e.key === key)) return null;
    const tpl = stepEmailTemplate(w, id);
    const email = {
      id: uid("MAIL"),
      key,
      woId: w.id,
      step: id,
      stepLabel: (TICKET_STEPS.find((x) => x.id === id) || {}).label || id,
      to: customerEmailFor(w),
      customer: w.customer || "Homeowner",
      subject: tpl.subject,
      body: [`Hello ${w.customer || "there"},`, "", ...tpl.lines, "", "Tiger Striped", `${w.address}, ${w.city}, AB \xB7 job ${w.id}`].join("\n"),
      at: rec2?.at || (/* @__PURE__ */ new Date()).toISOString(),
      auto: Boolean(rec2?.auto) || /auto-sent/i.test(String(rec2?.by || "")),
      by: rec2?.by || "Tiger Striped",
      simulated: true
    };
    s2.roofing.emails.unshift(email);
    deliverRecordedEmail(email);
    /* The insurer gets the same words at the same time. A second message is
       kept for the insurer, so the office sees both copies in the email card. */
    if (insurancePaysJob(w)) {
      const ins = insuranceOnJob(w);
      if (ins.email) {
        const copy = {
          ...email,
          id: uid("MAIL"),
          key: `${key}|insurance`,
          to: ins.email,
          customer: `${w.customer || "Homeowner"} \xB7 ${ins.company || "insurance company"}`,
          subject: `[Insurer copy] ${tpl.subject}`,
          body: [`Hello ${ins.company || "Tiger Striped insurance desk"},`, "", `Copy of the note sent to ${w.customer || "the homeowner"} for job ${w.id}${ins.claim ? `, claim ${ins.claim}` : ""}.`, "", ...tpl.lines, "", "Tiger Striped", `${w.address}, ${w.city}, AB`].join("\n"),
          insuranceCopy: true
        };
        s2.roofing.emails.unshift(copy);
        deliverRecordedEmail(copy);
        s2.roofing.emails = s2.roofing.emails.slice(0, 500);
      }
    }
    return email;
  };
  /* One note, two emails: the customer and the insurance company are written to
     together and both copies stay on the job. */
  var sendInsuranceUpdate = (w, note, by = "Tiger Striped") => {
    if (!w || !w.id) return null;
    const text = String(note || "").trim();
    if (!text) return null;
    const s2 = get();
    s2.roofing.emails = s2.roofing.emails || [];
    const ins = insuranceOnJob(w);
    const at = (/* @__PURE__ */ new Date()).toISOString();
    const base = `${w.id}|insurer-update|${at}`;
    const writer = (to, who, copy) => ({
      id: uid("MAIL"),
      key: base + (copy ? "|insurance" : ""),
      woId: w.id,
      step: "insurer-update",
      stepLabel: copy ? "Insurance update \u2014 insurer copy" : "Insurance update \u2014 customer copy",
      to,
      customer: who,
      subject: `Job update \u2014 ${w.id}`,
      body: [`Hello ${who},`, "", text, "", `Job: ${w.id} \xB7 ${w.address}, ${w.city}`, ins.claim ? `Claim: ${ins.claim}` : "", ins.adjuster ? `Adjuster: ${ins.adjuster}` : "", ins.company ? `Insurance: ${ins.company}` : "", "", "Tiger Striped"].filter((line) => line !== "").join("\n"),
      at,
      by,
      simulated: true,
      insuranceCopy: copy
    });
    const customerMail = writer(customerEmailFor(w), w.customer || "Homeowner", false);
    s2.roofing.emails.unshift(customerMail);
    deliverRecordedEmail(customerMail);
    let insurerMail = null;
    if (ins.email) {
      insurerMail = writer(ins.email, ins.company || "Insurance company", true);
      s2.roofing.emails.unshift(insurerMail);
      deliverRecordedEmail(insurerMail);
    }
    s2.roofing.emails = s2.roofing.emails.slice(0, 500);
    save();
    return { customer: customerMail, insurer: insurerMail };
  };
  /* The claim update email lists the claim facts and every supplement on the
     job. The customer gets one copy and the insurer gets its own copy. */
  var claimUpdateLines = (w, note = "") => {
    const ins = insuranceOnJob(w);
    const supps = insuranceSupplements(w).slice().sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
    const total = round2(supps.reduce((n4, s) => n4 + (Number(s.amount) || 0), 0));
    const approved = round2(supps.filter((s) => ["approved", "paid"].includes(s.status)).reduce((n4, s) => n4 + (Number(s.amount) || 0), 0));
    const lines = [];
    const text = String(note || "").trim();
    if (text) lines.push(text, "");
    lines.push(`Job: ${w.id} \u00B7 ${w.address}, ${w.city}`);
    if (ins.company) lines.push(`Insurance company: ${ins.company}`);
    lines.push(`Claim number: ${ins.claim || "not set"}`);
    if (ins.adjuster) lines.push(`Adjuster: ${ins.adjuster}`);
    lines.push(`Adjuster date: ${ins.adjusterDate ? fmtDate(ins.adjusterDate, true) : "not set"}`);
    if (supps.length) {
      lines.push("", "Supplements:");
      supps.forEach((s) => {
        lines.push(`- ${s.date ? fmtDate(s.date, true) : "No date"} \u00B7 ${insuranceSuppStatusLabel(s.status)} \u00B7 ${money(s.amount)}${s.note ? ` \u00B7 ${s.note}` : ""}`);
      });
      lines.push(`Total supplements asked for: ${money(total)}`);
      if (approved !== total) lines.push(`Approved or paid so far: ${money(approved)}`);
    } else {
      lines.push("", "Supplements: none recorded yet.");
    }
    return lines;
  };
  var sendClaimUpdate = (w, note = "", by = "Tiger Striped") => {
    if (!w || !w.id) return null;
    const ins = insuranceOnJob(w);
    if (!insurancePaysJob(w) && !ins.claim && !ins.adjusterDate && !ins.supplements.length) return null;
    const s2 = get();
    s2.roofing.emails = s2.roofing.emails || [];
    const at = (/* @__PURE__ */ new Date()).toISOString();
    const base = `${w.id}|claim-update|${at}`;
    const shared = claimUpdateLines(w, note);
    const customerTo = customerEmailOnFile(w);
    const subject = `Claim update \u2014 ${w.id}${ins.claim ? ` \u00B7 claim ${ins.claim}` : ""}`;
    let customerMail = null;
    if (customerTo) {
      customerMail = {
        id: uid("MAIL"),
        key: base,
        woId: w.id,
        step: "claim-update",
        stepLabel: "Claim update \u2014 customer copy",
        to: customerTo,
        customer: w.customer || "Homeowner",
        subject,
        body: [`Hello ${w.customer || "there"},`, "", ...shared, "", "Tiger Striped"].join("\n"),
        at,
        by,
        simulated: true,
        insuranceCopy: false
      };
      s2.roofing.emails.unshift(customerMail);
      deliverRecordedEmail(customerMail);
    }
    let insurerMail = null;
    if (ins.email) {
      insurerMail = {
        id: uid("MAIL"),
        key: base + "|insurance",
        woId: w.id,
        step: "claim-update",
        stepLabel: "Claim update \u2014 insurer copy",
        to: ins.email,
        customer: `${w.customer || "Homeowner"} \u00B7 ${ins.company || "insurance company"}`,
        subject: `[Insurer copy] ${subject}`,
        body: [`Hello ${ins.company || "Tiger Striped insurance desk"},`, "", `Claim update for ${w.customer || "the homeowner"} (job ${w.id}${ins.claim ? `, claim ${ins.claim}` : ""}).`, "", ...shared, "", "Tiger Striped", `${w.address}, ${w.city}, AB`].join("\n"),
        at,
        by,
        simulated: true,
        insuranceCopy: true
      };
      s2.roofing.emails.unshift(insurerMail);
      deliverRecordedEmail(insurerMail);
    }
    if (!customerMail && !insurerMail) return null;
    s2.roofing.emails = s2.roofing.emails.slice(0, 500);
    save();
    return { customer: customerMail, insurer: insurerMail };
  };
  var sendQuoteAcceptedEmail = (e, c, signedBy, signedAt) => {
    if (!e || !c) return null;
    const s2 = get();
    s2.roofing.emails = s2.roofing.emails || [];
    const key = `${e.id}|quote-accepted`;
    const existing = s2.roofing.emails.find((m) => m.key === key);
    if (existing) return existing;
    const book = customerPriceBook(e.woId ? workOrderById(e.woId) : null, e);
    const total = book.total;
    const email = {
      id: uid("MAIL"),
      key,
      woId: e.woId || "",
      step: "quote-accepted",
      stepLabel: "Quote accepted",
      to: c.email,
      customer: c.name || "Homeowner",
      subject: `Quote accepted \u2014 ${e.quoteId || e.id}`,
      body: [
        `Hello ${c.name || "there"},`,
        "",
        `Thank you. We have your acceptance for ${e.quoteId || e.id} at ${e.address}, ${e.city}.`,
        `Signed by ${signedBy} on ${fmtDateTimeFull(signedAt)}.`,
        `Price: ${money(book.price)} + ${money(book.fees)} fees CAD, GST ${money(book.gst)}, total ${money(total)} including GST.`,
        "",
        "The office has been notified and your draft work order is in the portal. Nothing is charged by accepting the quote. A signed copy is available to download from your Quote portal.",
        "",
        "Tiger Striped",
        `${e.address}, ${e.city}, AB`
      ].join("\n"),
      at: signedAt,
      auto: false,
      by: "Tiger Striped",
      simulated: true
    };
    s2.roofing.emails.unshift(email);
    deliverRecordedEmail(email);
    return email;
  };
  var emailTicketSteps = () => {
    if (isManualMode()) return 0;
    const s2 = get();
    if (!s2.roofing) return 0;
    let sent = 0;
    (s2.roofing.workOrders || []).forEach((w) => {
      if (!Array.isArray(w.ticketEmailsSeeded)) {
        w.ticketEmailsSeeded = TICKET_STEPS.filter((step2) => ticketStep(w, step2.id)).map((step2) => step2.id);
        return;
      }
      if (["draft", "archived", "cancelled"].includes(String(w.status))) return;
      TICKET_STEPS.forEach((step2) => {
        if (w.ticketEmailsSeeded.includes(step2.id)) return;
        const rec2 = ticketStep(w, step2.id);
        if (!rec2?.at) return;
        if (sendStepEmail(w, step2.id, rec2)) {
          w.ticketEmailsSeeded.push(step2.id);
          sent += 1;
        }
      });
    });
    if (sent) save();
    return sent;
  };
  var ensureSoldBy = () => {
    const s2 = get();
    const roster2 = (s2.roofing?.salesStaff || []).filter((a) => a && a.name);
    const pickFor = (id) => {
      if (!roster2.length) return "Office";
      return roster2[[...String(id || "WO")].reduce((n4, ch) => n4 + ch.charCodeAt(0), 0) % roster2.length].name;
    };
    (s2.roofing?.workOrders || []).forEach((w) => {
      if (!w.soldBy) w.soldBy = pickFor(w.id);
      if (!w.createdBy || /^sales desk$/i.test(w.createdBy)) w.createdBy = w.soldBy;
    });
  };
  var salesLeaderboard = () => {
    const s2 = get();
    const rows = /* @__PURE__ */ new Map();
    SALES_TEAM.forEach((a) => rows.set(a.name, { name: a.name, id: a.id, home: a.home, sold: 0, value: 0, paidJobs: 0, net: 0, billed: 0, openJobs: 0 }));
    (s2.roofing?.salesStaff || []).forEach((a) => {
      if (rows.has(a.name)) return;
      rows.set(a.name, { name: a.name, id: a.id, home: a.region || "\u2014", sold: 0, value: 0, paidJobs: 0, net: 0, billed: 0, openJobs: 0 });
    });
    const rowFor = (name) => {
      if (!rows.has(name)) rows.set(name, { name, id: "\u2014", home: "\u2014", sold: 0, value: 0, paidJobs: 0, net: 0, billed: 0, openJobs: 0 });
      return rows.get(name);
    };
    (s2.roofing?.settledHistory || []).forEach((h) => {
      const row2 = rowFor(h.associate);
      row2.sold += 1;
      row2.value = round2(row2.value + (Number(h.saleValue) || 0));
      row2.paidJobs += 1;
      row2.billed = round2(row2.billed + (Number(h.saleValue) || 0));
      row2.net = round2(row2.net + (Number(h.net) || 0));
    });
    (s2.roofing?.workOrders || []).forEach((w) => {
      if (String(w.status) === "draft") return;
      const row2 = rowFor(w.soldBy || w.createdBy || "Sales desk");
      row2.sold += 1;
      row2.value = round2(row2.value + (Number(w.estimate) || 0));
      const inv = (s2.invoices || []).find((i) => i.woId === w.id);
      const paid = String(w.status) === "completed" && inv?.status === "paid";
      if (!paid) {
        row2.openJobs += 1;
        return;
      }
      row2.paidJobs += 1;
      row2.billed = round2(row2.billed + (Number(inv.amount) || 0));
      if (w.jobProfit != null) row2.net = round2(row2.net + (Number(w.jobProfit) || 0));
    });
    const list2 = [...rows.values()].map((r) => ({ ...r, avg: r.paidJobs ? round2(r.net / r.paidJobs) : 0 }));
    return {
      rows: list2,
      bySold: list2.slice().sort((a, b) => b.sold - a.sold || b.net - a.net || a.name.localeCompare(b.name)),
      byNet: list2.slice().sort((a, b) => b.net - a.net || b.paidJobs - a.paidJobs || a.name.localeCompare(b.name)),
      totals: {
        sold: list2.reduce((n4, r) => n4 + r.sold, 0),
        paidJobs: list2.reduce((n4, r) => n4 + r.paidJobs, 0),
        net: round2(list2.reduce((n4, r) => n4 + r.net, 0)),
        value: round2(list2.reduce((n4, r) => n4 + r.value, 0))
      }
    };
  };
  var CUSTOMER_RETURN_PCT = 0.04;
  var CUSTOMER_PROFIT_RETURN_PCT = 0.03;
  var customerReturnFor = (w) => {
    const inv = (get().invoices || []).find((i) => i.woId === w?.id);
    const sold = round2(Number(w?.estimate) || 0);
    const auction = round2(Number(w?.auction?.customerSaving) || 0);
    const rates = inv && inv.rateReturn != null ? round2(Number(inv.rateReturn) || 0) : round2(sold * CUSTOMER_RETURN_PCT);
    const profit = inv && inv.profitShare != null ? round2(Number(inv.profitShare) || 0) : round2(Math.max(0, Number(w?.jobProfit) || 0) * CUSTOMER_PROFIT_RETURN_PCT);
    return { sold, auction, rates, profit, total: round2(auction + rates + profit) };
  };
  var customerSavings = (jobs) => {
    const source = Array.isArray(jobs) ? jobs : (get().roofing?.workOrders || []);
    const done = source.filter((w) => w && w.status === "completed");
    const rows = done.map((w) => customerReturnFor(w));
    const sum8 = (k) => round2(rows.reduce((n4, r) => n4 + (Number(r[k]) || 0), 0));
    return {
      total: sum8("total"),
      auction: sum8("auction"),
      rates: sum8("rates"),
      profit: sum8("profit"),
      refunded: round2(done.reduce((n4, w) => {
        const e = (get().escrows || []).find((x) => x && x.woId === w.id);
        return n4 + (Number(e?.refundedAmount) || 0);
      }, 0)),
      jobs: rows.filter((r) => r.total > 0).length
    };
  };
  var emailsForJob = (woId) => (get().roofing?.emails || []).filter((e) => e.woId === woId);
  var emailsForCustomer = (woIds = []) => {
    const s2 = get();
    const me2 = String(s2.customerSession || "").trim().toLowerCase();
    return (s2.roofing?.emails || []).filter((e) => woIds.includes(e.woId) || !!me2 && String(e.to || "").trim().toLowerCase() === me2);
  };
  var salesTotals = () => {
    const s2 = get();
    const series = Array.isArray(s2.roofing?.series?.sales) ? s2.roofing.series.sales : [];
    return {
      day: series[series.length - 1]?.value || 0,
      week: series.slice(-7).reduce((a, b) => a + b.value, 0),
      month: series.reduce((a, b) => a + b.value, 0),
      year: Math.round(series.reduce((a, b) => a + b.value, 0) * 11.2)
    };
  };
  var normalizeInstalledProgress = (parsed) => {
    (parsed?.roofing?.workOrders || []).forEach((w) => {
      const entries = Object.entries(w.installed || {});
      const total = entries.reduce((n4, [, v]) => n4 + (Number(v) || 0), 0);
      const bundles = Math.max(1, Number(w.bundles) || 1);
      if (!entries.length || total <= bundles) return;
      if (["complete", "completed"].includes(String(w.status || "").toLowerCase())) return;
      const factor = Math.min(1, bundles * 0.8 / total);
      w.installed = entries.reduce((acc, [day, v]) => {
        acc[day] = Math.max(1, Math.round((Number(v) || 0) * factor));
        return acc;
      }, {});
    });
    return parsed;
  };
  var bundleProgress = (wo) => {
    const done = Object.values(wo.installed || {}).reduce((a, b) => a + b, 0);
    return { done, total: wo.bundles, pct: clamp(done / Math.max(1, wo.bundles) * 100, 0, 100) };
  };

