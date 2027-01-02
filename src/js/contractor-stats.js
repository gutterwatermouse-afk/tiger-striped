  // files/js/contractor-stats.js
  var TRADE_LABEL2 = { roofing: "Roofing", siding: "Siding", stone: "Masonry stone", solar: "Solar PV", hvac: "Heating & cooling", electrical: "Electrical", plumbing: "Plumbing", steam: "Steamfitting", carpentry: "Carpentry", drywall: "Drywall", welding: "Welding", windows: "Windows & doors", eavestrough: "Eavestrough", painting: "Painting", insulation: "Insulation & air sealing", concrete: "Concrete flatwork" };
  var TRADE_UNIT = { roofing: "bundles", siding: "squares", stone: "sq ft", solar: "kW", hvac: "tons", electrical: "circuits", plumbing: "fixtures", steam: "zones", carpentry: "sq ft", drywall: "sq ft", welding: "weld inches", windows: "openings", eavestrough: "linear ft", painting: "sq ft", insulation: "sq ft", concrete: "sq ft" };
  var tradeName2 = (t) => TRADE_LABEL2[t] || "Roofing";
  var tradeUnits = (t) => TRADE_UNIT[t] || "units";
  var contractorContact = (c) => {
    if (!c) return { email: "", phone: "" };
    const app = (get().contractorApplications || []).find((a) => a.contractorId && a.contractorId === c.id || a.email && c.email && String(a.email).toLowerCase() === String(c.email).toLowerCase() || a.company && c.company && a.company === c.company || a.contact && c.name && a.contact === c.name);
    return {
      email: String(c.email || app?.email || "").trim(),
      phone: String(c.phone || app?.phone || "").trim()
    };
  };
  var dayKey = (d) => String(d || "").slice(0, 10);
  var validDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || "")) && Number.isFinite(new Date(`${d}T12:00:00`).getTime());
  var sum7 = (obj) => Object.values(obj || {}).reduce((n4, v) => n4 + (Number(v) || 0), 0);
  var maxOf = (obj) => Object.entries(obj || {}).reduce((best, [date, v]) => (Number(v) || 0) > best.units ? { units: Number(v) || 0, date } : best, { units: 0, date: "" });
  var rolling = (daily, days) => {
    const keys = Object.keys(daily || {});
    if (!keys.length) return 0;
    const end = /* @__PURE__ */ new Date(`${todayISO()}T12:00:00`);
    let total = 0;
    for (let i = 0; i < days; i += 1) {
      const d = new Date(end.getTime() - i * 864e5).toISOString().slice(0, 10);
      total += Number(daily[d]) || 0;
    }
    return round2(total);
  };
  var bestWindow = (daily, days) => {
    const keys = Object.keys(daily || {}).sort();
    let best = 0;
    keys.forEach((end) => {
      if (!validDay(end)) return;
      const stop = (/* @__PURE__ */ new Date(`${end}T12:00:00`)).getTime();
      if (!Number.isFinite(stop)) return;
      let total = 0;
      for (let i = 0; i < days; i += 1) {
        const d = new Date(stop - i * 864e5).toISOString().slice(0, 10);
        total += Number(daily[d]) || 0;
      }
      if (total > best) best = total;
    });
    return round2(best);
  };
  var streakOf = (daily) => {
    let best = 0;
    let run = 0;
    let cursor = /* @__PURE__ */ new Date(`${todayISO()}T12:00:00`);
    for (let i = 0; i < 400; i += 1) {
      const d = cursor.toISOString().slice(0, 10);
      if ((Number(daily[d]) || 0) > 0) run += 1;
      else if (i > 0 || run > 0) {
        best = Math.max(best, run);
        run = 0;
      }
      cursor = new Date(cursor.getTime() - 864e5);
    }
    best = Math.max(best, run);
    return best;
  };
  var seededDaily = (c) => {
    const out = {};
    const perDay = Array.isArray(c.perDay) ? c.perDay : [];
    perDay.forEach((v, i) => {
      const offset = perDay.length - 1 - i;
      out[addDays(todayISO(), -offset)] = Number(v) || 0;
    });
    const known = perDay.reduce((a, b) => a + (Number(b) || 0), 0);
    const extra = Math.max(0, (Number(c.bundlesMonth) || 0) - known);
    const seedNum = String(c.id || "").split("").reduce((a, ch) => a + ch.charCodeAt(0), 0);
    for (let i = perDay.length; i < 30; i += 1) {
      const frac = (i * 2654435761 + seedNum * 7919) % 1e3 / 1e3;
      out[addDays(todayISO(), -i)] = frac > 0.84 ? 0 : Math.round(extra / Math.max(1, 30 - perDay.length) * (0.55 + frac * 1.4));
    }
    return out;
  };
  var liveDaily = (jobs) => {
    const out = {};
    jobs.forEach((w) => {
      Object.entries(w.installed || {}).forEach(([date, units]) => {
        const key = dayKey(date);
        if (!key || !validDay(key)) return;
        out[key] = round2((out[key] || 0) + (Number(units) || 0));
      });
    });
    return out;
  };
  var mergeDaily = (a, b) => {
    const out = { ...a };
    Object.entries(b).forEach(([k, v]) => {
      out[k] = round2((out[k] || 0) + v);
    });
    return out;
  };
  var contractorJobs = (id) => (get().roofing?.workOrders || []).filter((w) => w.auction?.winnerId === id);
  /* XP is read only from the work orders on file. The rules are exact:
     - Installed XP is 1 XP for each whole 10 bundles installed: the floor of the
       total installed bundles divided by 10, never rounded up.
     - Job-done XP uses the job's bundle count. Where the stated ranges share an
       endpoint, the higher band owns that number: 79 -> 20 XP, 100 -> 25,
       150 -> 30. The bands therefore do not overlap: 0-39 = 10, 40-78 = 15,
       79-99 = 20, 100-149 = 25, 150-300 = 30. A job over 300 stays at 30 XP
       as the top cap; no higher rate was given.
     - A done job is one with status completed/complete, or one whose installed
       bundles already reach 100% of its bundle count (the same rule the job
       screens use for a finished job).
     - Every work order keeps its trade's unit count in `bundles`, so the same
       field is read for every trade exactly as the rest of the partner card
       reads it. Seeded history is never used.
     - A crew's XP is separate from the partner's: it counts only the bundles
       that crew logged in `crewInstalled`, plus each done job it was named on
       (winning bid's crew) or logged at least one bundle on. A crew is never
       credited for another partner's job. */
  var XP_BUNDLES_PER_POINT = 10;
  var xpWhole = (value) => {
    const n4 = Number(value);
    return Number.isFinite(n4) && n4 > 0 ? n4 : 0;
  };
  var xpInstalledFor = (bundles) => Math.floor(round2(xpWhole(bundles)) / XP_BUNDLES_PER_POINT);
  var xpJobDoneFor = (bundles) => {
    const whole = Math.max(0, Math.round(xpWhole(bundles)));
    if (whole <= 39) return 10;
    if (whole <= 78) return 15;
    if (whole <= 99) return 20;
    if (whole <= 149) return 25;
    return 30;
  };
  var xpJobDone = (w) => {
    if (!w) return false;
    const status = String(w.status || "").toLowerCase();
    if (status === "completed" || status === "complete") return true;
    return Number(bundleProgress(w).pct) >= 100;
  };
  /* Time filters on the XP boards use rolling windows: this week is the last 7
     days including today, this month the last 30 days, and this year the last
     365 days. Installed XP uses the date on each installed day log. Job-done XP
     uses the job's completion date (completedAt/reportedAt), or the latest
     installed day on the job when no completion date is on file. A job with no
     usable date counts in All time only. */
  var XP_PERIOD_DAYS = { today: 1, week: 7, month: 30, year: 365 };
  var XP_PERIODS = [
    { id: "", label: "All time", hint: "every work order on file" },
    { id: "year", label: "This year", hint: "last 365 days" },
    { id: "month", label: "This month", hint: "last 30 days" },
    { id: "week", label: "This week", hint: "last 7 days" },
    { id: "today", label: "Today", hint: "today only" }
  ];
  var xpPeriodOf = (period) => Object.prototype.hasOwnProperty.call(XP_PERIOD_DAYS, String(period || "")) ? String(period) : "";
  var xpPeriodStart = (period) => {
    const key = xpPeriodOf(period);
    return key ? addDays(todayISO(), -(XP_PERIOD_DAYS[key] - 1)) : "";
  };
  var xpDayKey = (value) => {
    const raw = String(value || "").trim();
    if (!raw) return "";
    /* Date-only keys are already Alberta days. ISO timestamps must be read in
       the app time zone, or late-evening purchases land on tomorrow's date. */
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
    const local = typeof isoDate === "function" ? isoDate(raw) : "";
    if (local) return local;
    const t = Date.parse(raw);
    return Number.isFinite(t) ? new Date(t).toLocaleDateString("en-CA", { timeZone: "America/Edmonton" }) : "";
  };
  var xpJobDoneDay = (w) => {
    if (!w) return "";
    const direct = xpDayKey(w.completedAt) || xpDayKey(w.reportedAt);
    if (direct) return direct;
    const days = Object.keys(w.installed && typeof w.installed === "object" ? w.installed : {}).map(xpDayKey).filter(Boolean).sort();
    return days.length ? days[days.length - 1] : "";
  };
  var xpInPeriod = (day, since) => !since || Boolean(day) && day >= since && day <= todayISO();
  /* Buying and selling XP: 100 XP for each whole $333.33 spent. Part of a
     step pays nothing, so $666.66 pays 200 XP and $666.65 pays 100 XP. */
  var XP_TRADE_SPEND = 333.33;
  var XP_TRADE_POINTS = 100;
  var XP_TRADE_RATE_TEXT = `100 XP per $${XP_TRADE_SPEND} spent`;
  var xpTradeReward = (amount) => {
    const spent = round2(Math.max(0, Number(amount) || 0));
    if (!(spent > 0)) return 0;
    return Math.floor(spent / XP_TRADE_SPEND + 1e-9) * XP_TRADE_POINTS;
  };
  var xpTradeSteps = (amount) => Math.floor(round2(Math.max(0, Number(amount) || 0)) / XP_TRADE_SPEND + 1e-9);
  var xpEarnRows = (kind, partnerId, crew) => {
    const wantKind = String(kind || "");
    const wantPartner = String(partnerId || "");
    const wantCrew = xpCrewKey(crew);
    const list2 = get().roofing?.xpEarn;
    return (Array.isArray(list2) ? list2 : []).filter((row) => row && String(row.kind || "") === wantKind && String(row.partnerId || "") === wantPartner && (wantKind !== "crew" || xpCrewKey(row.crew || row.crewKey) === wantCrew));
  };
  var xpShopEarned = (kind, partnerId, crew, period, trade) => {
    if (String(trade || "")) return 0;
    const since = xpPeriodStart(period);
    return xpEarnRows(kind, partnerId, crew).filter((row) => xpInPeriod(xpDayKey(row.at), since)).reduce((sum, row) => sum + Math.max(0, Number(row.xp) || 0), 0);
  };
  var xpEarnCreate = ({ kind, partnerId, crew = "", area = "store", action = "buy", refId = "", name = "", amount = 0, meta = {} }) => {
    const k = String(kind || "");
    const pid = String(partnerId || "");
    const crewName = k === "crew" ? String(crew || "").trim() : "";
    if (!pid || !["partner", "crew", "sales"].includes(k) || (k === "crew" && !crewName)) return null;
    const spent = round2(Math.max(0, Number(amount) || 0));
    const xp = xpTradeReward(spent);
    if (!(xp > 0)) return null;
    const s2 = get();
    s2.roofing = s2.roofing || {};
    if (!Array.isArray(s2.roofing.xpEarn)) s2.roofing.xpEarn = [];
    const row = {
      id: `XPE-${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
      kind: k,
      partnerId: pid,
      crew: crewName,
      crewKey: k === "crew" ? xpCrewKey(crewName) : "",
      area: String(area || "store"),
      action: String(action || "buy"),
      refId: String(refId || ""),
      name: String(name || ""),
      amount: spent,
      xp,
      at: (/* @__PURE__ */ new Date()).toISOString(),
      ...meta
    };
    s2.roofing.xpEarn.unshift(row);
    return row;
  };
  var xpOwnerForEmail = (email, s2 = get()) => {
    const mail = String(email || "").trim().toLowerCase();
    if (!mail) return null;
    const acct = (s2.staffAccounts || []).find((a) => a && String(a.role || "") === "worker" && String(a.email || "").trim().toLowerCase() === mail);
    if (acct) {
      const pid = String(acct.refId || acct.contractorId || "");
      const crew = String(acct.crew || "").trim();
      const partner = pid && typeof contractorById === "function" ? contractorById(pid) : null;
      if (partner && crew) return { kind: "crew", partnerId: pid, crew };
    }
    const c = (s2.roofing?.contractors || []).find((row) => row && String(row.email || "").trim().toLowerCase() === mail);
    if (c && typeof contractorById === "function" && contractorById(c.id)) return { kind: "partner", partnerId: String(c.id), crew: "" };
    const seller = (s2.roofing?.salesStaff || []).find((row) => row && String(row.email || "").trim().toLowerCase() === mail);
    if (seller) return { kind: "sales", partnerId: String(seller.id || ""), crew: "" };
    return null;
  };
  var xpInstalledOf = (w, since) => {
    let total = 0;
    Object.entries(w && w.installed && typeof w.installed === "object" ? w.installed : {}).forEach(([date, value]) => {
      if (!xpInPeriod(xpDayKey(date), since)) return;
      total += xpWhole(value);
    });
    return round2(total);
  };
  var xpCrewKey = (name) => String(name || "").trim().toLowerCase();
  var xpCrewInstalledOf = (w, key, since) => {
    let total = 0;
    Object.entries(w && w.crewInstalled && typeof w.crewInstalled === "object" ? w.crewInstalled : {}).forEach(([name, days]) => {
      if (xpCrewKey(name) !== key) return;
      Object.entries(days || {}).forEach(([date, qty]) => {
        if (!xpInPeriod(xpDayKey(date), since)) return;
        total += xpWhole(qty);
      });
    });
    return round2(total);
  };
  var xpTradeOf = (w) => String(w && w.trade || "roofing");
  /* A crew's trades are read from the work orders it was named on or logged
     work on. No separate trade list has to be kept in step with the jobs. */
  var crewTradesOf = (partnerId, crewName) => {
    const key = xpCrewKey(crewName);
    if (!key) return [];
    const found = {};
    (get().roofing?.workOrders || []).forEach((w) => {
      if (!w || String(w?.auction?.winnerId || "") !== String(partnerId || "")) return;
      const named = xpCrewKey(crewOnJob(w)) === key;
      const logged = xpCrewInstalledOf(w, key) > 0;
      if (named || logged) found[xpTradeOf(w)] = true;
    });
    return Object.keys(TRADE_LABEL2).filter((t) => found[t]);
  };
  /* A partner's all-time rank on each trade board it has work in. The figures
     come from the same live XP boards as the XP leaderboard. */
  var partnerTradeRanks = (id) => {
    const partnerId = String(id || "");
    if (!partnerId) return [];
    const rows = [];
    Object.keys(TRADE_LABEL2).forEach((trade) => {
      const board = xpLeaderboardData(trade);
      const row = board.partners.find((r) => String(r.id) === partnerId);
      if (!row) return;
      rows.push({ trade, label: tradeName2(trade), unit: tradeUnits(trade), rank: row.rank, of: board.partners.length, xp: row.totalXp, installedBundles: row.installedBundles, doneJobs: row.doneJobs });
    });
    return rows.sort((a, b) => a.rank - b.rank || Object.keys(TRADE_LABEL2).indexOf(a.trade) - Object.keys(TRADE_LABEL2).indexOf(b.trade));
  };
  var contractorXp = (id, trade, period) => {
    const onlyTrade = String(trade || "");
    const since = xpPeriodStart(period);
    const jobs = (get().roofing?.workOrders || []).filter((w) => String(w?.auction?.winnerId || "") === String(id || "") && (!onlyTrade || xpTradeOf(w) === onlyTrade));
    let installed = 0;
    let doneJobs = 0;
    let doneXp = 0;
    let activeJobs = 0;
    jobs.forEach((w) => {
      const added = xpInstalledOf(w, since);
      installed += added;
      const done = xpJobDone(w) && xpInPeriod(xpJobDoneDay(w), since);
      if (done) {
        doneJobs += 1;
        doneXp += xpJobDoneFor(w.bundles);
      }
      if (added > 0 || done) activeJobs += 1;
    });
    installed = round2(installed);
    const installXp = xpInstalledFor(installed);
    const shopXp = xpShopEarned("partner", String(id || ""), "", period, onlyTrade);
    return { id: String(id || ""), jobs: jobs.length, activeJobs, installedBundles: installed, installXp, doneJobs, doneXp, shopXp, totalXp: installXp + doneXp + shopXp };
  };
  var crewXp = (partnerId, crewName, trade, period) => {
    const key = xpCrewKey(crewName);
    const onlyTrade = String(trade || "");
    const since = xpPeriodStart(period);
    const jobs = (get().roofing?.workOrders || []).filter((w) => String(w?.auction?.winnerId || "") === String(partnerId || "") && (!onlyTrade || xpTradeOf(w) === onlyTrade));
    let installed = 0;
    let doneJobs = 0;
    let doneXp = 0;
    let tradeJobs = 0;
    let activeJobs = 0;
    jobs.forEach((w) => {
      const crewAll = key ? xpCrewInstalledOf(w, key) : 0;
      const crewBundles = key ? xpCrewInstalledOf(w, key, since) : 0;
      installed += crewBundles;
      const named = key && xpCrewKey(crewOnJob(w)) === key;
      const involved = Boolean(key && (named || crewAll > 0));
      if (involved) tradeJobs += 1;
      const done = involved && xpJobDone(w) && xpInPeriod(xpJobDoneDay(w), since);
      if (done) {
        doneJobs += 1;
        doneXp += xpJobDoneFor(w.bundles);
      }
      if (crewBundles > 0 || done) activeJobs += 1;
    });
    installed = round2(installed);
    const installXp = xpInstalledFor(installed);
    const shopXp = xpShopEarned("crew", String(partnerId || ""), crewName, period, onlyTrade);
    return { partnerId: String(partnerId || ""), crew: String(crewName || "").trim(), jobs: tradeJobs, activeJobs, installedBundles: installed, installXp, doneJobs, doneXp, shopXp, totalXp: installXp + doneXp + shopXp };
  };
  /* Spendable XP. Points come from work orders and from buying and selling at
     the Tiger Striped Store and Tiger Market; a purchase records its cost once
     and lowers only the available balance for that owner (one partner, or one
     crew at one partner). Career XP and rank never go down from spending. */
  var XP_REWARDS = [
    { id: "gold", name: "Gold name", cost: 50, tone: "tiger", note: "Your name shows in gold on your XP cards and the crew board." },
    { id: "tiger", name: "Tiger badge", cost: 100, tone: "viking", note: "A Tiger badge shows beside your name on your cards." },
    { id: "crown", name: "Crown badge", cost: 200, tone: "tiger", note: "A Crown badge shows beside your name on your cards." }
  ];
  var xpRewardOf = (id) => XP_REWARDS.find((r) => r.id === String(id || "")) || null;
  /* XP tiers depend only on career XP, never on the spendable balance. */
  var XP_TIERS = [
    { id: "copper-cub", name: "Copper Cub", min: 0, reward: "Copper Cub badge + copper name", nameClass: "xp-tier-name-copper-cub" },
    { id: "copper-stripe", name: "Copper Stripe", min: 250, reward: "Copper Stripe badge + copper-stripe name", nameClass: "xp-tier-name-copper-stripe" },
    { id: "white-stripe", name: "White Stripe", min: 1000, reward: "White Stripe badge + white name", nameClass: "xp-tier-name-white-stripe" },
    { id: "gold-tiger", name: "Gold Tiger", min: 3000, reward: "Gold Tiger badge + gold name", nameClass: "xp-tier-name-gold-tiger" },
    { id: "white-tiger", name: "White Tiger", min: 10000, reward: "White Tiger badge + white-tiger name", nameClass: "xp-tier-name-white-tiger" },
    { id: "tiger-legend", name: "Tiger Legend", min: 25000, reward: "Tiger Legend badge + legend name", nameClass: "xp-tier-name-tiger-legend" }
  ];
  var xpTierFor = (xp) => {
    const total = Math.max(0, Number(xp) || 0);
    let index = 0;
    for (let i = 0; i < XP_TIERS.length; i += 1) {
      if (total >= XP_TIERS[i].min) index = i;
      else break;
    }
    const current = XP_TIERS[index];
    const next = XP_TIERS[index + 1] || null;
    const span = next ? Math.max(1, next.min - current.min) : 1;
    return {
      current,
      next,
      index,
      nextAt: next ? next.min : null,
      toNext: next ? Math.max(0, next.min - total) : 0,
      pct: next ? Math.min(100, Math.max(0, Math.round((total - current.min) / span * 100))) : 100,
      total
    };
  };
  var xpTierBadgeHtml = (xpOrTier) => {
    const tier = xpOrTier && typeof xpOrTier === "object" ? xpOrTier : xpTierFor(xpOrTier).current;
    return `<span class="badge xp-tier-badge xp-tier-${esc(tier.id)}" data-tier="${esc(tier.id)}" data-tier-reward="${esc(tier.reward || "")}" data-name-class="${esc(tier.nameClass || "")}" title="${esc(tier.reward || tier.name)}">${esc(tier.name)}</span>`;
  };
  var xpSpendRows = (kind, partnerId, crew) => {
    const wantKind = String(kind || "");
    const wantPartner = String(partnerId || "");
    const wantCrew = xpCrewKey(crew);
    const list2 = get().roofing?.xpSpend;
    return (Array.isArray(list2) ? list2 : []).filter((row) => row && String(row.kind || "") === wantKind && String(row.partnerId || "") === wantPartner && (wantKind !== "crew" || xpCrewKey(row.crew || row.crewKey) === wantCrew));
  };
  var xpRewardState = (kind, partnerId, crew, earned) => {
    const rows = xpSpendRows(kind, partnerId, crew).filter((row) => !row.undoneAt);
    const spent = rows.reduce((sum, row) => sum + (Number(row.cost) || 0), 0);
    const owned = XP_REWARDS.filter((r) => rows.some((row) => String(row.rewardId || "") === r.id));
    const ownedIds = owned.map((r) => r.id);
    const total = Math.max(0, Number(earned) || 0);
    return { earned: total, spent, available: Math.max(0, total - spent), ownedIds, owned };
  };
  var xpOwnedRewards = (kind, partnerId, crew) => xpRewardState(kind, partnerId, crew, 0).owned;
  var xpRewardCanBuy = (kind, partnerId, crew, rewardId, earned) => {
    const reward = xpRewardOf(rewardId);
    if (!reward) return { ok: false, reason: "missing", reward: null, earned: 0, spent: 0, available: 0, ownedIds: [], owned: [] };
    const st = xpRewardState(kind, partnerId, crew, earned);
    if (st.ownedIds.includes(reward.id)) return { ok: false, reason: "owned", reward, ...st };
    if (st.available < reward.cost) return { ok: false, reason: "short", reward, ...st };
    return { ok: true, reason: "", reward, ...st };
  };
  var xpCanSpend = (kind, partnerId, crew) => {
    const s2 = get();
    const pid = String(partnerId || "");
    if (!pid) return false;
    if (kind === "sales") {
      if (s2.role !== "sales") return false;
      const acct = typeof mySalesAssociate === "function" ? mySalesAssociate() : null;
      return Boolean(acct && String(acct.id || "") === pid);
    }
    if (kind === "partner") {
      const mine = typeof myContractor === "function" ? myContractor() : null;
      return s2.role === "contractor" && String(mine?.id || "") === pid;
    }
    if (kind === "crew") {
      const name = String(crew || "").trim();
      if (!name || s2.role !== "worker") return false;
      const acct = (s2.staffAccounts || []).find((a) => String(a.email || "").toLowerCase() === String(s2.staffSession || s2.auth?.email || "").toLowerCase());
      const signedPartner = String(s2.staffContractorId || acct?.refId || currentPersona()?.contractorId || "");
      const signedCrew = String(acct?.crew || currentPersona()?.crew || "").trim();
      return signedPartner === pid && xpCrewKey(signedCrew) === xpCrewKey(name);
    }
    return false;
  };
  /* Spending outside the profile shop. The same available XP (earned minus
     spent) pays for a TradeSbook boost or a Tiger Market XP discount, and every
     spend still leaves career XP and the leaderboard alone. */
  var XP_TRADESBOOK_BOOST = { id: "ts-boost", name: "TradeSbook boost", cost: 250, hours: 24 };
  var XP_MARKET_DISCOUNT = { id: "market-5", name: "Market 5% off", cost: 10000, pct: 0.05, maxPrice: 4000, maxDiscount: 200 };
  /* Super XP: a separate auction balance kept on each partner record. Partners
     buy Super XP with partner funds at the Store value of 200 Super XP for $1.
     $8.50 worth of Super XP is 1,700 Super XP and buys 2 super tokens (2 bids).
     A partner can also pay with regular available XP at 1,000 XP per super
     token. A token is worth 850 Super XP, so Tiger Striped keeps 150 XP per
     token as profit. One super token pays one auction bid fee. Super XP is not
     career XP and never counts on the XP leaderboard. */
  var SUPER_XP_PER_DOLLAR = 200;
  var SUPER_TOKEN_DEAL_DOLLARS = 8.5;
  var SUPER_TOKEN_BIDS = 2;
  var SUPER_TOKEN_VALUE = round2(SUPER_TOKEN_DEAL_DOLLARS / SUPER_TOKEN_BIDS);
  var SUPER_TOKEN_XP = Math.round(SUPER_TOKEN_VALUE * SUPER_XP_PER_DOLLAR);
  var SUPER_TOKEN_XP_PRICE = 1000;
  var SUPER_TOKEN_XP_MARGIN = SUPER_TOKEN_XP_PRICE - SUPER_TOKEN_XP;
  /* Super XP upgrade: an optional add-on to a regular XP spend in the Tiger
     Market, TradeSbook and the Tiger Striped Store. One super token (850 Super
     XP) upgrades the regular XP use. Partners buy super tokens with partner
     funds or regular XP; sales associates buy them with regular XP. Buying a
     token with XP keeps 150 XP per token for Tiger Striped. */
  var XP_MARKET_SUPER_UPGRADE = { id: "market-10-super", name: "Market 10% off upgrade", pct: 0.10, maxPrice: 4000, maxDiscount: 400, tokens: 1 };
  /* Market auctions. Every listing is a live auction where the highest dollar wins
     and bids are unlimited. One bid fee is paid per bid, in one of four tiers:
     XP (lowest), Super XP (middle), a super token (high) or money (top). Money
     is paid in Canadian dollars by Interac e-Transfer or Stripe card. Every XP
     tier pays the bidder a reward at once and leaves the rest with Tiger Striped
     as profit; a money bid pays no XP reward and leaves the fee with Tiger
     Striped. A higher tier beats a lower tier when two bids stand at the same dollar. */
  var MARKET_AUCTION_HOURS = 24;
  var MARKET_AUCTION_EXTEND_MINUTES = 2;
  var MARKET_MONEY_FEE = { base: 5, gst: 0.25, total: 5.25, currency: "CAD", etransferEmail: "office@tigerstriped.ca" };
  var MARKET_ETRANSFER_EMAIL = MARKET_MONEY_FEE.etransferEmail;
  var MARKET_BID_TIERS = [
    { id: "xp", label: "XP bid", tier: 1, tierLabel: "Lowest tier", payWith: "xp", cost: 250, costLabel: "250 XP", rewardXp: 50, rewardSuperXp: 0, profitXp: 200, profitSuperXp: 0, profitMoney: 0, profitLabel: "200 XP", blurb: "Pay with regular XP. The lowest tier." },
    { id: "super", label: "Super XP bid", tier: 2, tierLabel: "Middle tier", payWith: "super", cost: 425, costLabel: "425 Super XP", rewardXp: 0, rewardSuperXp: 75, profitXp: 0, profitSuperXp: 350, profitMoney: 0, profitLabel: "350 Super XP", blurb: "Pay with Super XP. Beats an XP bid at the same dollar." },
    { id: "token", label: "Token bid", tier: 3, tierLabel: "High tier", payWith: "token", cost: 850, tokens: 1, costLabel: "1 super token", rewardXp: 0, rewardSuperXp: 150, profitXp: 0, profitSuperXp: 700, profitMoney: 0, profitLabel: "700 Super XP", blurb: "Pay with 1 super token (850 Super XP). Beats every lower XP tier at the same dollar." },
    { id: "money", label: "Money bid", tier: 4, tierLabel: "Top tier", payWith: "money", cost: MARKET_MONEY_FEE.total, costBase: MARKET_MONEY_FEE.base, costGst: MARKET_MONEY_FEE.gst, tokens: 0, costLabel: "$5.25 CAD", rewardXp: 0, rewardSuperXp: 0, profitXp: 0, profitSuperXp: 0, profitMoney: MARKET_MONEY_FEE.base, profitLabel: "$5.00 CAD", blurb: "Pay $5.25 CAD ($5.00 + 5% GST) by Interac e-Transfer or Stripe card. Beats every lower tier at the same dollar." }
  ];
  var marketBidTier = (id) => MARKET_BID_TIERS.find((t) => t.id === String(id || "")) || null;
  /* Market auction floor and boosts. Every listing posts a floor: the lowest
     dollar a bid can start at. The seller can raise the floor once, before the
     first bid: XP +3%, Super XP +5.5%, or 1 token to the 8% maximum on floors
     under $2,000. A bidder can add one boost to a bid that outbids the current
     leader: XP +3%, Super XP +5.5%, or 2 tokens for +8% when the bid is under
     $2,000. One boost per bid, one floor boost per listing, never on your own
     bid, never after the first bid, and the fee is not refunded. */
  var MARKET_FLOOR_MAX = 100000;
  var MARKET_FLOOR_BOOSTS = [
    { id: "floor-xp", label: "XP floor boost", payWith: "xp", pct: 0.03, cost: 250, costLabel: "250 XP", blurb: "Raise the floor 3%." },
    { id: "floor-super", label: "Super XP floor boost", payWith: "super", pct: 0.055, cost: 425, costLabel: "425 Super XP", blurb: "Raise the floor 5.5%." },
    { id: "floor-token", label: "Token max floor boost", payWith: "token", pct: 0.08, cost: 850, tokens: 1, maxBase: 2000, costLabel: "1 super token", blurb: "Raise the floor to the 8% maximum. Floors under $2,000 only." }
  ];
  var MARKET_BID_BOOSTS = [
    { id: "bid-xp", label: "XP bid boost", payWith: "xp", pct: 0.03, cost: 250, costLabel: "250 XP", blurb: "Add 3% to this bid." },
    { id: "bid-super", label: "Super XP bid boost", payWith: "super", pct: 0.055, cost: 425, costLabel: "425 Super XP", blurb: "Add 5.5% to this bid." },
    { id: "bid-token", label: "2-token bid boost", payWith: "token", pct: 0.08, cost: 1700, tokens: 2, maxBase: 2000, costLabel: "2 super tokens", blurb: "Add 8% to this bid. Bids under $2,000 only." }
  ];
  var XP_TRADESBOOK_SUPER_BOOST = { id: "ts-boost-super", name: "TradeSbook Super boost", cost: 250, hours: 72, tokens: 1 };
  var XP_STORE_SUPER_UPGRADE = { id: "store-xp-super", name: "Store XP upgrade", pct: 0.10, tokens: 1 };
  var superXpBalance = (c) => Math.max(0, Math.floor(Number(c?.superXp) || 0));
  var superXpTokens = (superXp) => Math.floor(Math.max(0, Number(superXp) || 0) / SUPER_TOKEN_XP);
  var superTokensOf = (c) => superXpTokens(superXpBalance(c));
  var superXpHistoryOf = (c) => Array.isArray(c?.superXpHistory) ? c.superXpHistory : [];
  var superXpPrice = (tokens) => {
    const n = Math.max(0, Math.floor(Number(tokens) || 0));
    const base = round2(n * SUPER_TOKEN_VALUE);
    const gst = round2(base * 0.05);
    return { tokens: n, xp: n * SUPER_TOKEN_XP, base, gst, total: round2(base + gst) };
  };
  /* Regular XP price for the same super tokens. The extra XP per token stays
     with Tiger Striped as its profit on the sale. */
  var superXpXpPrice = (tokens) => {
    const n = Math.max(0, Math.floor(Number(tokens) || 0));
    return { tokens: n, superXp: n * SUPER_TOKEN_XP, xpCost: n * SUPER_TOKEN_XP_PRICE, marginXp: n * SUPER_TOKEN_XP_MARGIN };
  };
  var superTokensWord = (n) => `${Number(n) || 0} super token${Number(n) === 1 ? "" : "s"}`;
  /* Any signed-in account can buy super tokens. Other than partner funds and
     sales associate XP, each account has a small Super XP wallet keyed by role
     and email: crew members, customers and the owner/administrator. */
  var superWalletRoleLabel = (kind) => {
    const k = String(kind || "");
    return k === "worker" || k === "crew" ? "Crew member" : k === "customer" ? "Customer" : k === "admin" ? "Administrator" : "";
  };
  var superWalletList = () => {
    const s2 = get();
    s2.roofing = s2.roofing || {};
    if (!Array.isArray(s2.roofing.superWallets)) s2.roofing.superWallets = [];
    return s2.roofing.superWallets;
  };
  var superWalletFind = (kind, key) => {
    const k = String(kind || "");
    const kk = String(key || "").toLowerCase();
    return ((get().roofing?.superWallets || []).find((w) => w && String(w.kind || "") === k && String(w.key || "").toLowerCase() === kk) || null);
  };
  var superWalletMetaForKind = (kind, s2 = get()) => {
    const k = String(kind || "");
    if (!["worker", "customer", "admin"].includes(k)) return null;
    if (k === "worker") {
      if (s2.role !== "worker") return null;
      const mail = String(s2.staffSession || s2.auth?.email || "").trim().toLowerCase();
      const acct = (s2.staffAccounts || []).find((a) => a && String(a.email || "").trim().toLowerCase() === mail);
      const partner = typeof contractorById === "function" ? contractorById(String(s2.staffContractorId || acct?.refId || currentPersona()?.contractorId || "")) : null;
      const name = String(acct?.name || s2.profile?.name || currentPersona()?.name || "Crew member");
      return {
        kind: "worker", key: mail || `worker:${name.toLowerCase()}`, email: mail || String(acct?.email || ""), name,
        company: String(partner?.company || partner?.name || ""), partnerId: String(partner?.id || s2.staffContractorId || acct?.refId || ""),
        crew: String(acct?.crew || currentPersona()?.crew || "").trim()
      };
    }
    if (k === "customer") {
      if (s2.role !== "customer") return null;
      const mail = String(s2.customerSession || s2.auth?.email || "").trim().toLowerCase();
      const c = (s2.customers || []).find((x) => x && String(x.email || "").trim().toLowerCase() === mail);
      const name = String(c?.name || s2.profile?.name || currentPersona()?.name || "Customer");
      return { kind: "customer", key: mail || `customer:${name.toLowerCase()}`, email: mail || String(c?.email || ""), name, company: "", customerId: String(c?.id || "") };
    }
    if (s2.role !== "admin") return null;
    const mail = String(s2.auth?.email || s2.ownerEmail || s2.profile?.email || "").trim().toLowerCase();
    const name = String(s2.profile?.name || s2.ownerName || "Owner");
    return { kind: "admin", key: mail || "owner", email: mail, name, company: "Tiger Striped" };
  };
  var superWalletEnsure = (meta) => {
    if (!meta || !meta.kind) return null;
    let w = superWalletFind(meta.kind, meta.key);
    if (!w) {
      w = {
        id: uid("SW"), kind: meta.kind, key: meta.key, email: meta.email || "", name: meta.name || "", company: meta.company || "",
        partnerId: meta.partnerId || "", crew: meta.crew || "", roleLabel: superWalletRoleLabel(meta.kind),
        superXp: 0, superXpHistory: [], superTokensUsed: 0, superUpgradesUsed: 0, at: (/* @__PURE__ */ new Date()).toISOString()
      };
      superWalletList().unshift(w);
    }
    if (meta.email) w.email = meta.email;
    if (meta.name) w.name = meta.name;
    if (meta.company) w.company = meta.company;
    if (meta.partnerId) w.partnerId = meta.partnerId;
    if (meta.crew) w.crew = meta.crew;
    w.roleLabel = superWalletRoleLabel(meta.kind);
    return w;
  };
  var superWalletRecordForCurrent = (kind) => {
    const k = String(kind || "");
    const mk = k === "crew" || k === "worker" ? "worker" : k;
    const meta = superWalletMetaForKind(mk);
    if (!meta) return null;
    const w = superWalletFind(meta.kind, meta.key);
    return w ? { rec: w, meta } : null;
  };
  var superOwnerRecord = (kind, partnerId) => {
    const k = String(kind || "");
    const pid = String(partnerId || "");
    if (k === "sales") {
      if (!pid) return null;
      return (get().roofing?.salesStaff || []).find((a) => a && String(a.id) === pid) || null;
    }
    if (k === "partner") {
      if (!pid) return null;
      return typeof contractorById === "function" ? contractorById(pid) : null;
    }
    if (k === "crew" || k === "worker" || k === "customer" || k === "admin") {
      const found = superWalletRecordForCurrent(k);
      if (!found) return null;
      if ((k === "crew" || k === "worker") && pid && found.meta.partnerId && String(found.meta.partnerId) !== pid) return null;
      return found.rec;
    }
    return null;
  };
  /* How many super tokens an owner can spend on an upgrade. */
  var superUpgradeTokens = (kind, partnerId) => {
    const rec = superOwnerRecord(kind, partnerId);
    return rec ? superTokensOf(rec) : 0;
  };
  /* The Super XP upgrade fields saved on spend rows, store orders, market
     listings and boosted posts. Pass the upgrade result ({ row }) or the row. */
  var superUpgradeMeta = (upgrade) => {
    const on = Boolean(upgrade);
    const row = on ? (upgrade.row || upgrade) : null;
    return { superUpgrade: on, superTokens: on ? 1 : 0, superXpSpent: on ? SUPER_TOKEN_XP : 0, superUpgradeId: on && row && row.id ? String(row.id) : "" };
  };
  var superTokenChipHtml = (kind, partnerId, id = "") => {
    const k = String(kind || "");
    if (!["partner", "sales", "crew", "worker", "customer", "admin"].includes(k)) return "";
    let c = superOwnerRecord(k, partnerId);
    if (!c) {
      if (!["crew", "worker", "customer", "admin"].includes(k)) return "";
      const mk = k === "crew" || k === "worker" ? "worker" : k;
      if (!superWalletMetaForKind(mk)) return "";
      c = { superXp: 0, superXpHistory: [] };
    }
    const xp = superXpBalance(c);
    const tokens = superXpTokens(xp);
    return `<span class="badge viking super-token-chip"${id ? ` id="${esc(id)}"` : ""} data-tokens="${tokens}" data-super-xp="${xp}" title="Super tokens pay auction bid fees and upgrade regular XP in the Tiger Market, TradeSbook and the Tiger Striped Store. 1 super token = 1 bid = ${numFmt(SUPER_TOKEN_XP)} Super XP">${icon("star")}${superTokensWord(tokens)} \xB7 ${numFmt(xp)} Super XP</span>`;
  };
  var superXpHistoryAll = () => {
    const rows = [];
    (get().roofing?.contractors || []).forEach((c) => {
      if (!c) return;
      superXpHistoryOf(c).forEach((row) => rows.push({ ...row, partnerId: c.id, company: String(c.company || c.name || c.id) }));
    });
    (get().roofing?.salesStaff || []).forEach((a) => {
      if (!a) return;
      superXpHistoryOf(a).forEach((row) => rows.push({ ...row, partnerId: a.id, kind: "sales", salesId: a.id, company: `${String(a.name || a.id)} \xB7 Sales associate` }));
    });
    (get().roofing?.superWallets || []).forEach((w) => {
      if (!w) return;
      superXpHistoryOf(w).forEach((row) => rows.push({ ...row, partnerId: w.id, kind: w.kind, accountId: w.id, company: `${String(w.name || w.email || w.id)} \xB7 ${superWalletRoleLabel(w.kind)}` }));
    });
    return rows.sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
  };
  var superXpRowHtml = (row, opts = {}) => {
    const tokens = Number(row?.tokens) || 0;
    const xp = Number(row?.superXp) || 0;
    const buy = String(row?.type || "") === "buy" || String(row?.type || "") === "wheel";
    const plus = buy ? "+" : "\u2212";
    const paidXp = Number(row?.xpSpent) > 0 || String(row?.paidWith || "") === "xp";
    const marginXp = Number(row?.marginXp) || 0;
    const paidLine = paidXp
      ? `${numFmt(Number(row?.xpSpent) || Math.abs(tokens) * SUPER_TOKEN_XP_PRICE)} XP${marginXp > 0 ? ` \xB7 ${numFmt(marginXp)} XP profit for Tiger Striped` : ""}`
      : row?.amount ? `${money(Number(row.amount) || 0)} ${row?.method ? `\xB7 ${row.method}` : "from partner funds"}` : "";
    const paidWith = paidXp ? "xp" : row?.paidWith ? String(row.paidWith) : "funds";
    return `<div class="between super-xp-row" style="padding:8px 0;border-top:1px solid rgba(255,255,255,.07)" data-type="${esc(row?.type || "")}" data-tokens="${tokens}" data-super-xp="${xp}" data-paid-with="${esc(paidWith)}" data-xp-spent="${paidXp ? Number(row?.xpSpent) || 0 : 0}" data-margin-xp="${marginXp}">
      <div><div class="small">${esc(row?.label || (buy ? "Bought Super XP" : "Super token bid fee"))}${opts.showOwner && row?.company ? ` <span class="tiny dim">\xB7 ${esc(row.company)}</span>` : ""}</div><div class="tiny dim">${esc(fmtDateTime(row?.at || ""))}${paidLine ? ` \xB7 ${esc(paidLine)}` : ""}</div></div>
      <div class="num small right" style="color:${buy ? "var(--ok)" : "var(--text)"}">${Math.abs(tokens) > 0 ? `${plus}${Math.abs(tokens)} token${Math.abs(tokens) === 1 ? "" : "s"}${Math.abs(xp) > 0 ? " \xB7 " : ""}` : ""}${Math.abs(xp) > 0 || Math.abs(tokens) === 0 ? `${plus}${numFmt(Math.abs(xp))} Super XP` : ""}</div>
    </div>`;
  };
  /* Spend one super token (850 Super XP) to upgrade a regular XP use in the
     Tiger Market, TradeSbook or the Tiger Striped Store. The token comes off
     the owner's Super XP balance (partner or sales associate) and the ledger
     row keeps the area, the item and the reference. */
  var superXpUpgradeSpend = (kind, partnerId, { area = "", itemId = "", name = "", refId = "", label = "" } = {}) => {
    const rec = superOwnerRecord(kind, partnerId);
    if (!rec) return { ok: false, error: "Use a partner, sales associate or crew account to upgrade with Super XP." };
    if (superTokensOf(rec) < 1) return { ok: false, error: `You need 1 super token (${numFmt(SUPER_TOKEN_XP)} Super XP) for the upgrade.` };
    const at = (/* @__PURE__ */ new Date()).toISOString();
    const row = {
      id: `SXP-${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
      at,
      type: "upgrade",
      tokens: -1,
      superXp: -SUPER_TOKEN_XP,
      area: String(area || ""),
      itemId: String(itemId || ""),
      refId: String(refId || ""),
      label: String(label || name || "Super XP upgrade"),
      by: (typeof currentPersona === "function" ? currentPersona()?.name : "") || ""
    };
    rec.superXp = superXpBalance(rec) - SUPER_TOKEN_XP;
    rec.superUpgradesUsed = (Number(rec.superUpgradesUsed) || 0) + 1;
    rec.superXpHistory = [row, ...superXpHistoryOf(rec)].slice(0, 200);
    const refTxt = refId && !String(row.label).includes(String(refId)) ? ` \xB7 ${refId}` : "";
    addAudit({ action: "Super XP upgrade", subject: String(rec.id || partnerId || ""), outcome: `1 super token \xB7 ${numFmt(SUPER_TOKEN_XP)} Super XP \xB7 ${row.label}${refTxt} \xB7 ${superXpBalance(rec)} Super XP left` });
    return { ok: true, row, tokens: 1, superXpSpent: SUPER_TOKEN_XP };
  };
  /* Buy super tokens with regular available XP at 1,000 XP per token. This is
     the only way a sales associate buys Super XP: no partner funds move. */
  var superXpBuyWithXp = (kind, rec, tokens) => {
    const k = String(kind || "partner");
    const ownerId = String(rec?.id || "");
    if (!rec || !ownerId) return { ok: false, errorTitle: "No Super XP account", error: "Sign in as a partner or sales associate to buy Super XP." };
    const xpPrice = superXpXpPrice(tokens);
    const earned = k === "sales" ? xpSalesEarned(ownerId) : contractorXp(ownerId).totalXp;
    const availXp = xpRewardState(k, ownerId, "", earned).available;
    if (availXp + 1e-3 < xpPrice.xpCost) {
      return { ok: false, errorTitle: "Not enough XP", error: `${superTokensWord(xpPrice.tokens)} cost ${numFmt(xpPrice.xpCost)} XP (${numFmt(SUPER_TOKEN_XP_PRICE)} XP per token). You have ${numFmt(availXp)} XP available, so you need ${numFmt(xpPrice.xpCost - availXp)} more XP. ${k === "sales" ? "Earn more XP at the Tiger Market or Tiger Striped Store, or buy fewer tokens." : "Pay with partner funds instead, or earn more XP."}` };
    }
    const spendRow = xpSpendCreate({
      kind: k,
      partnerId: ownerId,
      area: "super-xp",
      itemId: "super-xp",
      name: `Super XP \xB7 ${superTokensWord(xpPrice.tokens)}`,
      cost: xpPrice.xpCost,
      meta: { tokens: xpPrice.tokens, superXp: xpPrice.superXp, marginXp: xpPrice.marginXp, paidWith: "xp" }
    });
    rec.superXp = superXpBalance(rec) + xpPrice.superXp;
    rec.superXpHistory = [{
      id: uid("SXP"),
      at: (/* @__PURE__ */ new Date()).toISOString(),
      type: "buy",
      tokens: xpPrice.tokens,
      superXp: xpPrice.superXp,
      amount: 0,
      paidWith: "xp",
      xpSpent: xpPrice.xpCost,
      marginXp: xpPrice.marginXp,
      xpSpendId: spendRow.id,
      label: `Bought ${superTokensWord(xpPrice.tokens)} with XP`,
      by: (typeof currentPersona === "function" ? currentPersona()?.name : "") || ""
    }, ...superXpHistoryOf(rec)].slice(0, 200);
    addAudit({ action: "Super XP bought with XP", subject: ownerId, outcome: `${superTokensWord(xpPrice.tokens)} \xB7 ${numFmt(xpPrice.superXp)} Super XP \xB7 ${numFmt(xpPrice.xpCost)} XP spent \xB7 ${numFmt(xpPrice.marginXp)} XP profit for Tiger Striped \xB7 ${superTokensWord(superTokensOf(rec))} left${k === "sales" ? " \xB7 sales associate" : ""}` });
    save();
    return { ok: true, xpPrice };
  };
  var xpSpendCreate = ({ kind, partnerId, crew = "", area = "profile", itemId = "", name = "", cost = 0, meta = {} }) => {
    const s2 = get();
    s2.roofing = s2.roofing || {};
    if (!Array.isArray(s2.roofing.xpSpend)) s2.roofing.xpSpend = [];
    const row = {
      id: `XPS-${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
      kind: String(kind || ""),
      partnerId: String(partnerId || ""),
      crew: kind === "crew" ? String(crew || "").trim() : "",
      crewKey: kind === "crew" ? xpCrewKey(crew) : "",
      area: String(area || "profile"),
      rewardId: String(itemId || ""),
      name: String(name || ""),
      cost: Math.max(0, Number(cost) || 0),
      at: (/* @__PURE__ */ new Date()).toISOString(),
      ...meta
    };
    s2.roofing.xpSpend.unshift(row);
    return row;
  };
  var xpSpendIsReward = (row) => Boolean(row && xpRewardOf(row.rewardId) && (!row.area || row.area === "profile"));
  var xpSpendAreaLabel = (row) => row?.area === "market" ? "Tiger Market" : row?.area === "tradesbook" ? "TradeSbook" : row?.area === "store" ? "Tiger Striped Store" : row?.area === "super-xp" ? "Super XP" : row?.area === "wheel" ? "XP Spin Wheel" : xpSpendIsReward(row) ? "Profile reward" : "XP spend";
  var xpPortalRole = (s2 = get()) => ["admin", "sales", "contractor", "worker"].includes(String(s2?.role || ""));
  var xpSpendUndoable = (row) => Boolean(xpSpendIsReward(row) && !row.undoneAt);
  var xpSpendOwnerLabel = (row) => {
    if (String(row?.kind || "") === "sales") {
      const seller = (get().roofing?.salesStaff || []).find((a) => a && String(a.id) === String(row?.partnerId || ""));
      return `${String(seller?.name || row?.partnerId || "Sales associate").trim()} \xB7 Sales associate`;
    }
    const partner = typeof contractorById === "function" ? contractorById(row?.partnerId) : null;
    const company = String(partner?.company || partner?.name || row?.partnerId || "Partner");
    return String(row?.kind || "") === "crew" ? `${String(row?.crew || "Crew").trim()} \xB7 ${company}` : company;
  };
  var xpSpendHistoryAll = () => {
    const list2 = get().roofing?.xpSpend;
    return (Array.isArray(list2) ? list2 : []).filter(Boolean).slice().sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
  };
  var xpEarnHistoryAll = () => {
    const list2 = get().roofing?.xpEarn;
    return (Array.isArray(list2) ? list2 : []).filter(Boolean).slice().sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
  };
  var xpEarnHistoryFor = (kind, partnerId, crew = "") => xpEarnRows(kind, partnerId, crew).slice().sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
  var xpEarnAreaLabel = (row) => row?.area === "market" ? "Tiger Market" : row?.area === "store" ? "Tiger Striped Store" : row?.area === "wheel" ? "XP Spin Wheel" : "Buying and selling";
  var xpEarnOwnerLabel = (row) => {
    if (String(row?.kind || "") === "sales") {
      const seller = (get().roofing?.salesStaff || []).find((a) => a && String(a.id) === String(row?.partnerId || ""));
      return `${String(seller?.name || row?.partnerId || "Sales associate").trim()} \xB7 Sales associate`;
    }
    const partner = typeof contractorById === "function" ? contractorById(row?.partnerId) : null;
    const company = String(partner?.company || partner?.name || row?.partnerId || "Partner");
    return String(row?.kind || "") === "crew" ? `${String(row?.crew || "Crew").trim()} \xB7 ${company}` : company;
  };
  var xpEarnRowHtml = (row, { showOwner = false } = {}) => {
    const kind = String(row?.action || "buy");
    const action = kind === "sell" ? "Sale" : kind === "bid" ? "Bid reward" : kind === "spin" ? "Wheel win" : "Purchase";
    const amount = round2(Math.max(0, Number(row?.amount) || 0));
    const xp = Math.max(0, Number(row?.xp) || 0);
    return `<div class="xp-history-row xp-earn-row" data-earn-id="${esc(row?.id || "")}" data-area="${esc(row?.area || "")}" data-action="${esc(row?.action || "buy")}" data-amount="${amount}" data-xp="${xp}">
      <div class="xp-history-main">
        <b>${esc(row?.name || "Tiger Striped item")}</b>
        ${showOwner ? `<span class="tiny dim">${esc(xpEarnOwnerLabel(row))}</span>` : ""}
        <span class="tiny dim">${esc(action)} \xB7 ${esc(xpEarnAreaLabel(row))} \xB7 ${esc(fmtDate(row?.at))}</span>
      </div>
      <div class="xp-history-side">
        <b class="xp-history-gain">+${numFmt(xp)} XP</b>
        <span class="tiny dim">${kind === "bid" ? "Bid reward" : kind === "spin" ? "XP Spin Wheel" : `$${amount.toFixed(2)} ${action === "Sale" ? "sold" : "spent"} \xB7 ${numFmt(xpTradeSteps(amount))} step${xpTradeSteps(amount) === 1 ? "" : "s"}`}</span>
      </div>
    </div>`;
  };
  var xpEarnListHtml = (rows, opts = {}) => rows.map((row) => xpEarnRowHtml(row, opts)).join("");
  var xpHistoryRowHtml = (row, { showOwner = false, canUndo = false } = {}) => {
    const reward = xpRewardOf(row?.rewardId);
    const label = String(row?.name || reward?.name || xpSpendAreaLabel(row));
    const cost = Math.max(0, Number(row?.cost) || 0);
    const undone = Boolean(row?.undoneAt);
    const undoable = Boolean(canUndo && xpSpendUndoable(row));
    return `<div class="xp-history-row" data-spend-id="${esc(row?.id || "")}" data-area="${esc(row?.area || (xpSpendIsReward(row) ? "profile" : ""))}" data-reward="${esc(row?.rewardId || "")}" data-cost="${cost}" data-undone="${undone ? "1" : "0"}">
      <div class="xp-history-main">
        <b>${esc(label)}</b>
        ${showOwner ? `<span class="tiny dim">${esc(xpSpendOwnerLabel(row))}</span>` : ""}
        <span class="tiny dim">${esc(xpSpendAreaLabel(row))} \xB7 ${esc(fmtDate(row?.at))}</span>
      </div>
      <div class="xp-history-side">
        <b class="xp-history-cost${undone ? " undone" : ""}">-${numFmt(cost)} XP</b>
        ${undone
          ? `<span class="tiny dim">Undone${row.undoneBy ? ` by ${esc(row.undoneBy)}` : ""}${row.undoneAt ? ` \xB7 ${esc(fmtDate(row.undoneAt))}` : ""}</span>`
          : undoable
            ? `<button type="button" class="btn xs ghost" data-action="xp-spend-undo-open" data-spend-id="${esc(row?.id || "")}">${icon("x")}Undo</button>`
            : `<span class="tiny dim">Spent</span>`}
      </div>
    </div>`;
  };
  var xpHistoryListHtml = (rows, opts = {}) => rows.map((row) => xpHistoryRowHtml(row, opts)).join("");
  var xpTopRewardsHtml = (s2 = get()) => {
    if (!xpPortalRole(s2) || !["contractor", "worker"].includes(String(s2?.role || ""))) return "";
    const owner = xpSpender(s2);
    if (!owner) return "";
    const tier = xpTierFor(owner.earned).current;
    const rewards = xpOwnedRewards(owner.kind, owner.partnerId, owner.crew);
    const parts = [`${tier.name} tier`, tier.reward, ...rewards.map((r) => r.name)];
    return `<div class="xp-top-rewards" id="xp-top-rewards" data-tier="${esc(tier.id)}" data-tier-reward="${esc(tier.reward)}" data-tier-name-class="${esc(tier.nameClass)}" data-rewards="${esc(rewards.map((r) => r.id).join(","))}" data-xp="${owner.earned}" data-available="${owner.available}" title="Your XP tier and rewards">${icon("star")}<span class="xp-top-stripe">${esc(parts.join(" \xB7 "))}</span></div>`;
  };
  var xpSalesEarned = (id) => xpEarnRows("sales", String(id || ""), "").reduce((sum, row) => sum + Math.max(0, Number(row.xp) || 0), 0);
  var xpOwnerEarned = (kind, partnerId, crew = "") => {
    const k = String(kind || "");
    if (k === "crew") return crewXp(String(partnerId || ""), String(crew || "").trim()).totalXp;
    if (k === "sales") return xpSalesEarned(String(partnerId || ""));
    return contractorXp(String(partnerId || "")).totalXp;
  };
  var xpOwnerFor = (kind, partnerId, crew = "") => {
    const k = String(kind || "");
    const pid = String(partnerId || "");
    const name = k === "crew" ? String(crew || "").trim() : "";
    if (!pid || !["partner", "crew", "sales"].includes(k) || (k === "crew" && !name)) return null;
    if (k === "sales") {
      const acct = (get().roofing?.salesStaff || []).find((a) => a && String(a.id) === pid);
      if (!acct) return null;
      const earned = xpSalesEarned(pid);
      const st = xpRewardState("sales", pid, "", earned);
      return { kind: "sales", partnerId: pid, crew: "", partner: acct, earned: st.earned, spent: st.spent, available: st.available };
    }
    const partner = typeof contractorById === "function" ? contractorById(pid) : null;
    if (!partner) return null;
    const earned = k === "crew" ? crewXp(pid, name).totalXp : contractorXp(pid).totalXp;
    const st = xpRewardState(k, pid, name, earned);
    return { kind: k, partnerId: pid, crew: name, partner, earned: st.earned, spent: st.spent, available: st.available };
  };
  var xpSpender = (s2 = get()) => {
    if (s2.role === "sales") {
      const acct = typeof mySalesAssociate === "function" ? mySalesAssociate() : null;
      if (!acct || !acct.id || !xpCanSpend("sales", acct.id, "")) return null;
      return xpOwnerFor("sales", acct.id, "");
    }
    if (s2.role === "contractor") {
      const mine = typeof myContractor === "function" ? myContractor() : null;
      const pid = String(mine?.id || "");
      if (!pid || !xpCanSpend("partner", pid, "")) return null;
      return xpOwnerFor("partner", pid, "");
    }
    if (s2.role === "worker") {
      const acct = (s2.staffAccounts || []).find((a) => String(a.email || "").toLowerCase() === String(s2.staffSession || s2.auth?.email || "").toLowerCase());
      const pid = String(s2.staffContractorId || acct?.refId || currentPersona()?.contractorId || "");
      const crew = String(acct?.crew || currentPersona()?.crew || "").trim();
      if (!pid || !crew || !xpCanSpend("crew", pid, crew)) return null;
      return xpOwnerFor("crew", pid, crew);
    }
    return null;
  };
  var xpShopHtml = ({ kind, partnerId, crew = "", earned = 0, shopId = "" }) => {
    if (!xpCanSpend(kind, partnerId, crew)) return "";
    const st = xpRewardState(kind, partnerId, crew, earned);
    const who = kind === "crew" ? "crew" : kind === "sales" ? "sales associate" : "partner";
    return `<div class="card mb18 xp-shop" id="${esc(shopId)}" data-kind="${esc(kind)}" data-partner-id="${esc(partnerId)}" data-crew="${esc(crew)}" data-available="${st.available}" data-spent="${st.spent}">
      <div class="card-head"><h3>${icon("star")}Spend XP</h3><div class="right flex gap8 wrap">${xpTierBadgeHtml(st.earned)}${badge(`${numFmt(st.available)} XP available`, "tiger")}</div></div>
      <div class="small muted">${kind === "sales" ? "Spending lowers only the available balance for this sales associate. Career XP and rank stay the same." : `Career XP and rank stay on the leaderboard. Spending lowers only the available balance for this ${who}.`}</div>
      <div class="xp-shop-grid mt12">
        ${XP_REWARDS.map((r) => {
      const owned = st.ownedIds.includes(r.id);
      const short = !owned && st.available < r.cost;
      return `<div class="xp-shop-item" data-reward="${esc(r.id)}" data-cost="${r.cost}" data-owned="${owned ? "1" : "0"}">
            <div class="between wrap" style="gap:6px"><b>${esc(r.name)}</b>${badge(`${numFmt(r.cost)} XP`, owned ? "muted" : "tiger")}</div>
            <div class="tiny dim mt6">${esc(r.note)}</div>
            <div class="mt8">${owned ? badge("Owned", "ok") : short ? badge(`Need ${numFmt(r.cost - st.available)} more XP`, "muted") : `<button class="btn sm primary" type="button" data-action="xp-reward-open" data-kind="${esc(kind)}" data-partner-id="${esc(partnerId)}" data-crew="${esc(crew)}" data-reward="${esc(r.id)}">${icon("star")}Spend ${numFmt(r.cost)} XP</button>`}</div>
          </div>`;
    }).join("")}
      </div>
      <div class="tiny dim mt10">Spent ${numFmt(st.spent)} XP in all. No money, fees or pay are involved.</div>
      ${(() => {
        const rows = xpSpendRows(kind, partnerId, crew).slice().sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
        return `<div class="xp-history mt14" id="${esc(shopId)}-history">
          <div class="between wrap" style="gap:8px"><b>${icon("clock")}Spend history</b><a class="btn xs ghost" href="#/xp-leaderboard">${icon("file")}All spend history</a></div>
          ${rows.length ? `<div class="xp-history-list mt8">${xpHistoryListHtml(rows, { canUndo: true })}</div>` : `<div class="tiny dim mt6">No XP spent yet.</div>`}
        </div>`;
      })()}
      ${(() => {
        const rows = xpEarnHistoryFor(kind, partnerId, crew);
        return `<div class="xp-history mt14" id="${esc(shopId)}-earn-history">
          <div class="between wrap" style="gap:8px"><b>${icon("star")}XP earnings history</b><span class="tiny dim">${esc(XP_TRADE_RATE_TEXT)}</span></div>
          ${rows.length ? `<div class="xp-history-list mt8">${xpEarnListHtml(rows)}</div>` : `<div class="tiny dim mt6">No buying or selling XP yet. Each whole $333.33 spent adds 100 XP.</div>`}
        </div>`;
      })()}
    </div>`;
  };
  /* Two leaderboards, built from the same live XP totals. Partners and crews
     never share a rank: a partner is ranked against partners by the partner
     total, and each crew is ranked against crews by its own total. Equal XP
     shares a rank; the tie is listed by installed bundles, then done jobs, then
     name. A crew belongs to its partner, so two crews with the same name at two
     partners stay two separate rows. */
  var xpLeaderboardData = (trade, period) => {
    const s2 = get();
    const contractors = s2.roofing?.contractors || [];
    const onlyTrade = TRADE_LABEL2[String(trade || "")] ? String(trade) : "";
    const onlyPeriod = xpPeriodOf(period);
    const partners = contractors.map((c) => {
      const xp = contractorXp(c.id, onlyTrade, onlyPeriod);
      const rewards = xpRewardState("partner", c.id, "", xp.totalXp);
      return { ...xp, id: c.id, name: String(c.name || ""), company: String(c.company || ""), city: String(c.city || ""), rewards: rewards.owned, rewardIds: rewards.ownedIds, tier: xpTierFor(xp.totalXp).current, superXp: superXpBalance(c), superTokens: superTokensOf(c) };
    }).filter((r) => (!onlyTrade || r.jobs > 0) && (!onlyPeriod || r.activeJobs > 0 || r.shopXp > 0)).sort((a, b) => b.totalXp - a.totalXp || b.installedBundles - a.installedBundles || b.doneJobs - a.doneJobs || a.name.localeCompare(b.name) || String(a.id).localeCompare(String(b.id)));
    let lastPartnerXp = null;
    let lastPartnerRank = 0;
    partners.forEach((row, i) => {
      const rank = i > 0 && row.totalXp === lastPartnerXp ? lastPartnerRank : i + 1;
      row.rank = rank;
      lastPartnerXp = row.totalXp;
      lastPartnerRank = rank;
    });
    const crews = [];
    contractors.forEach((c) => {
      const names = [];
      const addName = (raw) => {
        const name = String(raw || "").trim();
        if (!name) return;
        const key = xpCrewKey(name);
        if (names.some((one) => xpCrewKey(one) === key)) return;
        names.push(name);
      };
      partnerCrewNames(c).forEach(addName);
      crewStats(c.id).forEach((r) => addName(r.crew));
      names.forEach((crew) => {
        const xp = crewXp(c.id, crew, onlyTrade, onlyPeriod);
        if (onlyTrade && !xp.jobs) return;
        if (onlyPeriod && !xp.activeJobs && !(xp.shopXp > 0)) return;
        const rewards = xpRewardState("crew", c.id, crew, xp.totalXp);
        crews.push({ ...xp, crew, partnerId: c.id, name: String(c.name || ""), company: String(c.company || ""), city: String(c.city || ""), rewards: rewards.owned, rewardIds: rewards.ownedIds, tier: xpTierFor(xp.totalXp).current });
      });
    });
    crews.sort((a, b) => b.totalXp - a.totalXp || b.installedBundles - a.installedBundles || b.doneJobs - a.doneJobs || a.name.localeCompare(b.name) || a.crew.localeCompare(b.crew) || String(a.partnerId).localeCompare(String(b.partnerId)));
    let lastCrewXp = null;
    let lastCrewRank = 0;
    crews.forEach((row, i) => {
      const rank = i > 0 && row.totalXp === lastCrewXp ? lastCrewRank : i + 1;
      row.rank = rank;
      lastCrewXp = row.totalXp;
      lastCrewRank = rank;
    });
    return { partners, crews, trade: onlyTrade, period: onlyPeriod };
  };
  var contractorStats = (id) => {
    const r = get().roofing || {};
    const c = (r.contractors || []).find((x) => x.id === id);
    if (!c) return null;
    const jobs = contractorJobs(id);
    const wonBids = [];
    jobs.forEach((w) => {
      const bid = (w.auction?.bids || []).find((b) => b.status === "won") || (w.auction?.bids || []).find((b) => b.contractorId === id);
      if (bid) wonBids.push(bid);
    });
    const bidsPlaced = (r.workOrders || []).reduce((n4, w) => n4 + (w.auction?.bids || []).filter((b) => b.contractorId === id).length, 0);
    const completed = jobs.filter((w) => w.status === "completed");
    const active = jobs.filter((w) => w.status !== "completed");
    const seed2 = seededDaily(c);
    const live2 = liveDaily(jobs);
    const daily = mergeDaily(seed2, live2);
    const best = maxOf(daily);
    const liveDays = Object.keys(live2).length;
    const byTrade = Object.keys(TRADE_LABEL2).map((trade) => {
      const list2 = jobs.filter((w) => (w.trade || "roofing") === trade);
      const units = round2(sum7(liveDaily(list2)));
      return {
        trade,
        label: tradeName2(trade),
        unit: tradeUnits(trade),
        jobs: list2.length,
        completed: list2.filter((w) => w.status === "completed").length,
        units,
        biggest: list2.reduce((n4, w) => Math.max(n4, sum7(w.installed || {})), 0),
        active: list2.filter((w) => w.status !== "completed").length
      };
    }).filter((x) => x.jobs);
    const contractValue2 = round2(wonBids.reduce((n4, b) => n4 + (Number(b.amount) || 0), 0));
    const paid = round2(jobs.reduce((n4, w) => n4 + (Number(w.contractorPaidCash != null ? w.contractorPaidCash : w.contractorPaidAmount) || 0), 0));
    const holdbackHeld = round2(jobs.reduce((n4, w) => n4 + (w.contractorHoldbackReleasedAt ? 0 : Number(w.contractorHoldback) || 0), 0));
    const monthUnits = rolling(daily, 30);
    const weekUnits = rolling(daily, 7);
    const dayUnits = round2(Number(daily[todayISO()]) || 0);
    const monthsElapsed = Math.max(1, Number(todayISO().slice(5, 7)) || 1);
    const ytdStart = `${todayISO().slice(0, 4)}-01-01`;
    const ytdUnits = round2(Object.entries(daily).filter(([d]) => d >= ytdStart && d <= todayISO()).reduce((n4, [, v]) => n4 + (Number(v) || 0), 0));
    const totalUnits = round2(Object.values(daily).reduce((n4, v) => n4 + (Number(v) || 0), 0));
    const careerJobs = (Number(c.jobsDone) || 0) + jobs.length;
    const paceJobs = (days) => Math.max(0, Math.round(careerJobs * (days / 365)));
    const windowJobs = (days) => jobs.filter((w) => Object.keys(w.installed || {}).some((d) => {
      const t = (/* @__PURE__ */ new Date(`${dayKey(d)}T12:00:00`)).getTime();
      return Number.isFinite(t) && t >= Date.now() - days * 864e5;
    })).length;
    const jobsDay = Math.max(windowJobs(0.5), paceJobs(1));
    const jobsWeek = Math.max(windowJobs(7), paceJobs(7));
    const jobsMonth = Math.max(windowJobs(30), paceJobs(30));
    const ytdJobs = Math.max(windowJobs(365), paceJobs(monthsElapsed * 30));
    const seats = seatCountForContractor(c);
    return {
      c,
      jobs,
      completed,
      active,
      wonBids,
      bidsPlaced,
      bidWinRate: bidsPlaced ? jobs.length / bidsPlaced * 100 : 0,
      daily,
      bestDay: best,
      streak: streakOf(daily),
      liveDays,
      dayUnits,
      weekUnits,
      monthUnits,
      ytdUnits,
      bestWeek: bestWindow(daily, 7),
      bestMonth: bestWindow(daily, 30),
      totalUnits,
      jobsDone: (Number(c.jobsDone) || 0) + jobs.length,
      jobsLive: jobs.length,
      perJob: jobs.length ? round2(sum7(live2) / jobs.length) : 0,
      contractValue: contractValue2,
      paid,
      holdback: holdbackHeld,
      feesPaid: round2(Number(c.bidFeesPaid) || 0),
      jobsDay,
      jobsWeek,
      jobsMonth,
      ytdJobs,
      seats,
      seatCost: round2(partnerMonthlyFee(c)),
      onTime: Number(c.onTime) || 0,
      rating: Number(c.rating) || 0,
      reviews: Number(c.reviews) || 0,
      safety: c.safety || "A",
      crew: Number(c.crew) || 0,
      byTrade,
      lastJobs: jobs.slice().sort((a, b) => new Date(b.auction?.awardedAt || b.createdAt || 0) - new Date(a.auction?.awardedAt || a.createdAt || 0)).slice(0, 8)
    };
  };
  var contractorTradeStats = (id, trade) => {
    const s2 = contractorStats(id);
    if (!s2) return null;
    const t = TRADE_LABEL2[trade] ? trade : "roofing";
    const actual = s2.jobs.filter((w) => (w.trade || "roofing") === t);
    const daily = mergeDaily(tradeSeedDaily(s2, t), liveDaily(actual));
    const share2 = tradeShare(id, t);
    const monthsElapsed = Math.max(1, Number(todayISO().slice(5, 7)) || 1);
    const monthUnits = rolling(daily, 30);
    const rating2 = s2.rating ? Math.min(5, Math.max(0, round2(s2.rating + (share2 - 0.42) * 0.8))) : 0;
    return {
      c: s2.c,
      trade: t,
      rating: rating2,
      reviews: s2.reviews ? Math.max(1, Math.round(s2.reviews * (0.4 + share2 * 0.5))) : 0,
      jobsDone: Math.round((Number(s2.c.jobsDone) || 0) * (0.5 + share2 * 0.7)) + actual.length,
      ytdUnits: round2(Object.entries(daily).filter(([d]) => d >= `${todayISO().slice(0, 4)}-01-01` && d <= todayISO()).reduce((n4, [, v]) => n4 + (Number(v) || 0), 0)),
      monthUnits,
      weekUnits: rolling(daily, 7),
      dayUnits: round2(Number(daily[todayISO()]) || 0),
      bestDay: maxOf(daily),
      safety: s2.safety,
      crew: s2.crew,
      seats: s2.seats,
      jobsLive: actual.length
    };
  };
  var board = (list2, pick3) => {
    let best = null;
    list2.forEach((s2) => {
      const value = pick3(s2);
      if (!best || value > best.value) best = { value, s: s2 };
    });
    return best;
  };
  var rec = (id, label, value, display, holder, holderId, detail2) => ({ id, label, value, display, holder, holderId, detail: detail2 });
  var tradeShare = (id, trade) => {
    const key = `${id}:${trade}`;
    let h = 2166136261;
    for (let i = 0; i < key.length; i += 1) {
      h ^= key.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const frac = (h >>> 0) % 1e3 / 1e3;
    return (trade === "roofing" ? 0.34 : 0.2) + frac * 0.34;
  };
  var tradeSeedDaily = (s2, trade) => {
    const base = seededDaily(s2.c);
    const factor = tradeShare(s2.c.id, trade);
    const out = {};
    Object.entries(base).forEach(([d, v]) => {
      out[d] = round2(v * factor);
    });
    return out;
  };
  var recordsForTrade = (all, trade) => {
    const field2 = all.filter((s2) => (s2.byTrade || []).some((t) => t.trade === trade));
    if (!field2.length) return { trade, records: [], field: 0 };
    const unit = tradeUnits(trade);
    const dailyOf = (s2) => mergeDaily(tradeSeedDaily(s2, trade), liveDaily(s2.jobs.filter((w) => (w.trade || "roofing") === trade)));
    const rows = [];
    const dayBoard = board(field2, (s2) => maxOf(dailyOf(s2)).units);
    if (dayBoard && dayBoard.value > 0) {
      const when = maxOf(dailyOf(dayBoard.s)).date;
      rows.push(rec("day", `Most ${unit} installed in one day`, dayBoard.value, `${Math.round(dayBoard.value).toLocaleString("en-CA")} ${unit}`, dayBoard.s.c.company, dayBoard.s.c.id, when));
    }
    const weekBoard = board(field2, (s2) => rolling(dailyOf(s2), 7));
    if (weekBoard && weekBoard.value > 0) rows.push(rec("week", `Most ${unit} in a week`, weekBoard.value, `${Math.round(weekBoard.value).toLocaleString("en-CA")} ${unit}`, weekBoard.s.c.company, weekBoard.s.c.id, "last seven days"));
    const jobBoard = board(field2, (s2) => Math.max(0, ...s2.jobs.filter((w) => (w.trade || "roofing") === trade).map((w) => sum7(w.installed || {}))));
    if (jobBoard && jobBoard.value > 0) rows.push(rec("job", `Biggest single job (${unit})`, jobBoard.value, `${Math.round(jobBoard.value).toLocaleString("en-CA")} ${unit}`, jobBoard.s.c.company, jobBoard.s.c.id, "one work order"));
    const jobsBoard = board(field2, (s2) => s2.jobs.filter((w) => (w.trade || "roofing") === trade).length);
    if (jobsBoard && jobsBoard.value > 1) rows.push(rec("jobs", "Most jobs won", jobsBoard.value, `${jobsBoard.value}`, jobsBoard.s.c.company, jobsBoard.s.c.id, "live work orders"));
    const doneBoard = board(field2, (s2) => s2.jobs.filter((w) => (w.trade || "roofing") === trade && w.status === "completed").length);
    if (doneBoard && doneBoard.value > 1) rows.push(rec("done", "Most jobs completed", doneBoard.value, `${doneBoard.value}`, doneBoard.s.c.company, doneBoard.s.c.id, "closed out"));
    const ratingBoard = board(field2, (s2) => s2.rating);
    if (ratingBoard && ratingBoard.value > 0) rows.push(rec("rating", "Best customer rating", ratingBoard.value, ratingBoard.value.toFixed(2), ratingBoard.s.c.company, ratingBoard.s.c.id, `${ratingBoard.s.reviews} reviews`));
    const streakBoard = board(field2, (s2) => s2.streak);
    if (streakBoard && streakBoard.value > 0) rows.push(rec("streak", "Longest install streak", streakBoard.value, `${streakBoard.value} days`, streakBoard.s.c.company, streakBoard.s.c.id, "consecutive days on site"));
    return { trade, records: rows, field: field2.length };
  };
  var recordBook = () => {
    const all = (get().roofing?.contractors || []).map((c) => contractorStats(c.id)).filter(Boolean);
    const trades = Object.keys(TRADE_LABEL2).map((t) => recordsForTrade(all, t));
    const overall = [
      (() => {
        const b = board(all, (s2) => s2.bestDay.units);
        return b ? rec("o-day", "Most units in one day (all trades)", b.value, `${Math.round(b.value).toLocaleString("en-CA")}`, b.s.c.company, b.s.c.id, b.s.bestDay.date) : null;
      })(),
      (() => {
        const b = board(all, (s2) => s2.weekUnits);
        return b ? rec("o-week", "Most units in a week (all trades)", b.value, `${Math.round(b.value).toLocaleString("en-CA")}`, b.s.c.company, b.s.c.id, "seven days") : null;
      })(),
      (() => {
        const b = board(all, (s2) => s2.monthUnits);
        return b ? rec("o-month", "Most units in a month (all trades)", b.value, `${Math.round(b.value).toLocaleString("en-CA")}`, b.s.c.company, b.s.c.id, "thirty days") : null;
      })(),
      (() => {
        const b = board(all, (s2) => s2.jobsDone);
        return b ? rec("o-jobs", "Most jobs on the books", b.value, `${Math.round(b.value).toLocaleString("en-CA")}`, b.s.c.company, b.s.c.id, "career") : null;
      })()
    ].filter(Boolean);
    return { overall, trades };
  };
  var recordsHeldBy = (id) => {
    const book = recordBook();
    return [...book.overall, ...book.trades.flatMap((t) => t.records.map((x) => ({ ...x, trade: t.trade })))].filter((x) => x.holderId === id);
  };
  var initialsOf = (name) => String(name || "?").split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  var initials2 = initialsOf;
  /* The crew installation graph: seven rolling windows per crew member and a
     fourteen day strip. Every bar and every day opens a note so a higher or
     lower amount can be explained while it is fresh. */
  var crewStatsGraphsHtml = (partnerId, crewNames = [], opts = {}) => {
    const pid = String(partnerId || "").trim();
    const names = [...new Set((crewNames || []).map((n) => String(n || "").trim()).filter(Boolean))];
    if (!pid) return "";
    const head = `<div class="card-head"><h3>${icon("chart")}Installation bundles by crew \xB7 7 to 365 days</h3><div class="right">${badge(`${names.length} crew${names.length === 1 ? "" : "s"}`, names.length ? "viking" : "muted")}</div></div>`;
    if (!names.length) {
      return `<div class="card mb18" id="crew-stats-graphs" data-partner="${esc(pid)}" data-crews="">${head}<div class="small muted">Name a crew on this partner and its bundle graph appears here. Each bar is a rolling total ending today, and every bar can carry a note on why it went higher or lower.</div></div>`;
    }
    return `<div class="card mb18" id="crew-stats-graphs" data-partner="${esc(pid)}" data-crews="${esc(names.join("|"))}">${head}
      <div class="small muted">Rolling bundle totals ending today for each crew member. Each window is compared with the same number of days just before it. Tap any bar or any day amount to write why it went higher or lower.</div>
      <div class="crew-graph-grid mt12">
        ${names.map((name) => {
      const series = crewStatsSeries(pid, name);
      const peak = Math.max(1, ...series.periods.map((p) => p.units));
      const dayPeak = Math.max(1, ...series.daily.map((d) => d.units));
      const mine = opts.highlightCrew && String(opts.highlightCrew).trim() === name;
      const savedNotes = series.periods.filter((p) => crewStatsNote(pid, name, `period:${p.days}`)).length + series.daily.filter((d) => crewStatsNote(pid, name, `day:${d.day}`)).length;
      return `<div class="crew-graph${mine ? " crew-graph-mine" : ""}" data-crew="${esc(name)}" data-partner="${esc(pid)}">
            <div class="between wrap" style="gap:6px"><b>${esc(name)}</b><span class="flex wrap gap6">${mine ? badge("You", "tiger") : ""}${badge(`7 days: ${numFmt(series.periods[0].units)}`, "tiger")}${savedNotes ? badge(`${savedNotes} note${savedNotes === 1 ? "" : "s"}`, "ok") : ""}</span></div>
            <div class="crew-graph-bars" role="group" aria-label="${esc(name)} installation bundles by rolling period">
              ${series.periods.map((p) => {
        const h = Math.max(4, Math.min(100, Math.round(p.units / peak * 100)));
        const note = crewStatsNote(pid, name, `period:${p.days}`);
        const change = p.direction === "higher" ? (p.pct === null ? "new" : `+${p.pct}%`) : p.direction === "lower" ? `${p.pct}%` : "level";
        return `<button type="button" class="crew-bar ${p.direction}" data-action="crew-note-open" data-partner="${esc(pid)}" data-crew="${esc(name)}" data-key="period:${p.days}" data-days="${p.days}" data-label="Last ${p.days} days" title="${esc(`${name} \xB7 last ${p.days} days: ${numFmt(p.units)} bundles, ${change} vs prior ${p.days} days. Tap to add a note.`)}">
                  <span class="crew-bar-amt">${numFmt(p.units)}</span>
                  <span class="crew-bar-track"><span class="crew-bar-fill ${p.direction}" style="height:${h}%"></span></span>
                  <span class="crew-bar-label">${p.days}d</span>
                  <span class="crew-bar-dir ${p.direction}">${esc(change)}</span>
                  ${note ? `<span class="crew-bar-note" aria-label="Note saved">${icon("file")}</span>` : ""}
                </button>`;
      }).join("")}
            </div>
            <div class="tiny dim crew-graph-analysis">${esc(crewStatsAnalysis(pid, name, 7))}</div>
            <div class="crew-day-head tiny dim">Daily bundles \xB7 tap a day to note why</div>
            <div class="crew-day-strip" role="group" aria-label="${esc(name)} daily bundles last 14 days">
              ${series.daily.map((d) => {
        const note = crewStatsNote(pid, name, `day:${d.day}`);
        const h = d.units ? Math.max(8, Math.min(100, Math.round(d.units / dayPeak * 100))) : 0;
        return `<button type="button" class="crew-day${d.units ? " has-units" : ""}${note ? " has-note" : ""}" data-action="crew-note-open" data-partner="${esc(pid)}" data-crew="${esc(name)}" data-key="day:${d.day}" data-day="${d.day}" data-label="${esc(fmtDate(d.day, true))}" title="${esc(`${name} \xB7 ${fmtDate(d.day, true)}: ${numFmt(d.units)} bundles. Tap to add a note.`)}">
                  <span class="crew-day-amt">${d.units ? numFmt(d.units) : "0"}</span>
                  <span class="crew-day-track"><span class="crew-day-fill" style="height:${h}%"></span></span>
                  <span class="crew-day-label">${esc(String(d.day).slice(5).replace("-", "/"))}</span>
                </button>`;
      }).join("")}
            </div>
          </div>`;
    }).join("")}
      </div>
      <div class="tiny dim mt10">Amounts are bundles logged on the crew's own day logs. Older jobs without a crew day log credit the job's day totals to the crew the job was won with. Notes belong to one crew and one exact day or rolling window; nothing here shows pay or rates.</div>
    </div>`;
  };

