  // files/js/views/contractors.js
  var n2 = (x) => numFmt(round2(Number(x) || 0));
  var u = (trade) => tradeUnits(trade);
  var recordTable = (records, trade) => {
    if (!records.length) return `<div class="small muted">No records posted in ${tradeName2(trade)} yet.</div>`;
    return `<div class="rb">${records.map((r) => `<div class="rb-row">
    <div style="min-width:0">
      <div class="small" style="font-weight:600">${esc(r.label)}</div>
      <div class="tiny"><a href="#/contractor/${esc(r.holderId)}">${esc(r.holder)}</a></div>
    </div>
    <div class="right" style="flex:none">
      <div class="num" style="font-weight:700">${esc(r.display)}</div>
      ${r.detail ? `<div class="tiny dim">${esc(r.detail)}</div>` : ""}
    </div>
  </div>`).join("")}</div>`;
  };
  function contractorsRoster(param, query) {
    const s2 = get();
    const selectedTrade = TRADE_IDS.includes(String(param || "")) ? String(param) : "roofing";
    const selectedLabel = tradeName2(selectedTrade);
    const periodAsked = new URLSearchParams(String(query || "")).get("period") || "";
    const selectedPeriod = xpPeriodOf(periodAsked);
    const periodMeta = XP_PERIODS.find((p) => p.id === selectedPeriod) || XP_PERIODS[0];
    const periodLabel = periodMeta.label;
    const periodNote = periodMeta.hint;
    const xpBoard = xpLeaderboardData(selectedTrade, selectedPeriod || undefined);
    const xpById = new Map(xpBoard.partners.map((r) => [String(r.id), r]));
    const book = recordBook();
    const cards = (s2.roofing?.contractors || []).map((c) => contractorTradeStats(c.id, selectedTrade)).filter(Boolean).filter((c) => !selectedPeriod || xpById.has(String(c.c.id))).sort((a, b) => b.rating * 100 + b.jobsDone - (a.rating * 100 + a.jobsDone)).slice(0, 50);
    const holders = {};
    [...book.overall, ...book.trades.flatMap((t) => t.records)].forEach((r) => {
      holders[r.holderId] = (holders[r.holderId] || 0) + 1;
    });
    const totalUnits = cards.reduce((x, c) => x + c.ytdUnits, 0);
    return {
      title: "Partner cards",
      eyebrow: "Partner stats",
      html: `
      <div class="page-head">
        <div>
          <div class="flex wrap gap8 mb6">${badge("Top 50", "viking")}${badge(selectedLabel, "tiger")}${badge(periodLabel, selectedPeriod ? "tiger" : "muted")}</div>
          <h1>Partner cards</h1>
          <div class="lede">The top 50 crews in ${esc(selectedLabel)}, ranked by their rating and jobs in that trade. Each card carries the numbers behind the crew: jobs done, ${esc(u(selectedTrade))} installed this year, this month and this week, the best single day they have posted, and the records they hold. Pick another trade or time range to see the cards and XP for that view; a time range shows only partners with work in that range.</div>
        </div>
        <div class="actions"><a class="btn primary" href="#/xp-leaderboard${selectedTrade ? `/${esc(selectedTrade)}` : ""}${selectedPeriod ? `?period=${esc(selectedPeriod)}` : ""}">${icon("star")}XP leaderboard</a>${rowsMoreButton("roofingContractors")}<a class="btn ghost" href="#/auction-portal">${icon("gavel")}Auction portal</a></div>
      </div>

      ${outsidePartnerWall()}

      <div class="tabs mb10" id="card-trade-tabs" data-trade="${esc(selectedTrade)}">
        ${TRADE_IDS.map((t) => `<a href="#/contractors/${t}${selectedPeriod ? `?period=${esc(selectedPeriod)}` : ""}" class="${t === selectedTrade ? "active" : ""}" data-trade="${esc(t)}">${esc(tradeName2(t))}</a>`).join("")}
      </div>
      <div class="tabs mb18" id="card-period-tabs" data-period="${esc(selectedPeriod)}" role="tablist" aria-label="Time range">
        ${XP_PERIODS.map((p) => `<a href="#/contractors/${esc(selectedTrade)}${p.id ? `?period=${esc(p.id)}` : ""}" class="${p.id === selectedPeriod ? "active" : ""}" data-period="${esc(p.id)}" title="${esc(p.hint)}">${esc(p.label)}</a>`).join("")}
      </div>

      <div class="grid g4 mb18">
        ${stat({ k: "Top crews", v: String(cards.length), s: `in ${selectedLabel}` })}
        ${stat({ k: "Units this year", v: n2(totalUnits), s: selectedLabel })}
        ${stat({ k: "Jobs on file", v: n2(cards.reduce((x, c) => x + c.jobsDone, 0)), s: `${selectedLabel} career total` })}
        ${stat({ k: "Records standing", v: String(book.trades.find((t) => t.trade === selectedTrade)?.records.length || 0), s: `${selectedLabel} record book` })}
      </div>

      ${phoneDeck(cards.map((c, i) => ({
        tags: `${badge(`#${i + 1}`, i < 3 ? "tiger" : "muted")}${badge(selectedLabel, "tiger")}`,
        title: esc(c.c.name),
        sub: [esc(c.c.company), esc(c.c.city)].filter(Boolean).join(" \xB7 "),
        value: `${c.rating.toFixed(2)}\u2605`,
        valueKey: "Rating",
        meta: `${n2(c.ytdUnits)} ${esc(u(selectedTrade))}`,
        metaKey: "Units this year",
        href: `#/contractor/${esc(c.c.id)}`
      })), `Swipe for the next ${selectedLabel} crew`)}

      <div class="flex between mb10"><h2 style="font-size:20.8px;margin:0">Top 50 \u2014 ${esc(selectedLabel)}${selectedPeriod ? ` \xB7 ${esc(periodLabel)}` : ""}</h2><span class="tiny dim">${cards.length} crew${cards.length === 1 ? "" : "s"} \xB7 ranked by ${esc(selectedLabel)} rating${selectedPeriod ? ` \xB7 XP for ${esc(periodNote)}` : ""}</span></div>
      <div class="grid g3 mb18">
        ${cards.map((c, i) => {
        const xp = xpById.get(String(c.c.id)) || contractorXp(c.c.id, selectedTrade, selectedPeriod || undefined);
        return `<a class="player-card" href="#/contractor/${esc(c.c.id)}" data-partner-xp="${xp.totalXp}" data-xp-rank="${xp.rank || ""}" data-period="${esc(selectedPeriod)}">
          <div class="pc-top">
            <div class="pc-avatar">${esc(initials2(c.c.name))}</div>
            <div style="min-width:0">
              <div class="pc-name">${esc(c.c.name)}</div>
              <div class="pc-team">${esc(c.c.company)}</div>
              <div class="pc-city">${esc(c.c.city)}, AB \xB7 ${c.crew} worker${Number(c.crew) === 1 ? "" : "s"} \xB7 ${esc(typeof partnerSeatPlanText === "function" ? partnerSeatPlanText(c.c) : "partner crew seats")}</div>
            </div>
            <div class="pc-rating">${c.rating.toFixed(2)}<span>\u2605</span></div>
          </div>
          <div class="pc-line">
            <div><span>Jobs</span><b>${n2(c.jobsDone)}</b></div>
            <div><span>YTD ${esc(u(selectedTrade))}</span><b>${n2(c.ytdUnits)}</b></div>
            <div><span>Best day</span><b>${n2(c.bestDay.units)}</b></div>
          </div>
          <div class="pc-foot">
            ${badge(`${n2(xp.totalXp)} XP`, "tiger")}
            ${xp.rank ? badge(`XP #${xp.rank} of ${xpBoard.partners.length}`, xp.rank <= 3 ? "tiger" : "muted") : ""}
            ${badge(`#${i + 1} ${esc(selectedLabel)}`, i < 3 ? "tiger" : "muted")}
            ${badge(`${c.reviews} reviews`, "muted")}
            ${holders[c.c.id] ? badge(`${holders[c.c.id]} record${holders[c.c.id] === 1 ? "" : "s"}`, "tiger") : badge(`Safety ${c.safety}`, "viking")}
            <span class="tiny dim" style="margin-left:auto">View card ${icon("chart")}</span>
          </div>
        </a>`;
      }).join("") || `<div class="card">${selectedPeriod ? emptyState(`No ${selectedLabel} cards in this range`, `No partner has ${selectedLabel} work in the ${periodNote}. Pick another time range or All time.`, { icon: "users" }) : emptyState("No partners yet", "Approve a partner and their card appears here.", { icon: "users", href: "#/contractor-apply", label: "Invite your first partner" })}</div>`}
      </div>

      <div class="card mb18">
        <div class="card-head"><h3>Record book \u2014 all trades</h3><div class="right">${badge("Live", "ok")}</div></div>
        ${recordTable(book.overall, "roofing")}
        <div class="tiny dim mt10">Records count every logged trade unit \u2014 bundles, squares, sq ft, kW, tons, circuits, fixtures, zones, weld inches, openings and linear ft. A record moves the moment somebody beats it.</div>
      </div>

      <div class="grid g2 mb18">
        ${book.trades.map((t) => `<div class="card">
          <div class="card-head"><h3>${esc(tradeName2(t.trade))} record book</h3><div class="right">${badge(`${t.field} crews`, "muted")}</div></div>
          ${recordTable(t.records, t.trade)}
          <div class="tiny dim mt10">Measured in ${esc(u(t.trade))}.</div>
        </div>`).join("")}
      </div>`
    };
  }
  function xpLeaderboard(param, query) {
    const selectedTrade = TRADE_IDS.includes(String(param || "")) ? String(param) : "";
    const selectedLabel = selectedTrade ? tradeName2(selectedTrade) : "All trades";
    const periodAsked = new URLSearchParams(String(query || "")).get("period") || "";
    const selectedPeriod = xpPeriodOf(periodAsked);
    const periodMeta = XP_PERIODS.find((p) => p.id === selectedPeriod) || XP_PERIODS[0];
    const periodLabel = periodMeta.label;
    const periodNote = periodMeta.hint;
    const installedLabel = selectedTrade ? tradeUnits(selectedTrade) : "units";
    const data = xpLeaderboardData(selectedTrade || undefined, selectedPeriod || undefined);
    const boardsHref = (tradeId, periodId) => `#/xp-leaderboard${tradeId ? `/${esc(tradeId)}` : ""}${periodId ? `?period=${esc(periodId)}` : ""}`;
    const topPartner = data.partners[0] || null;
    const topCrew = data.crews[0] || null;
    /* Crew logins read the boards but do not open partner cards, so names are
       plain text for them and no link leads to a restricted screen. */
    const canOpenCards = get().role !== "worker";
    const portal = xpPortalRole(get());
    const myOwner = xpSpender();
    const myTierId = myOwner ? xpTierFor(myOwner.earned).current.id : "";
    const allSpendRows = xpSpendHistoryAll();
    const allEarnRows = xpEarnHistoryAll();
    const superRows = superXpHistoryAll();
    const isOffice = ["admin", "sales"].includes(get().role);
    const superOwners = [
      ...(get().roofing?.contractors || []).filter(Boolean).map((c2) => ({ rec: c2, id: c2.id, name: String(c2.company || c2.name || c2.id), person: String(c2.name || "") })),
      ...(get().roofing?.salesStaff || []).filter(Boolean).map((a2) => ({ rec: a2, id: a2.id, name: String(a2.name || a2.id), person: "Sales associate" })),
      ...(get().roofing?.superWallets || []).filter(Boolean).map((w2) => ({ rec: w2, id: w2.id, name: String(w2.name || w2.email || w2.id), person: String(w2.roleLabel || superWalletRoleLabel(w2.kind)) }))
    ];
    const superPartners = superOwners.map((o) => {
      const hist = superXpHistoryOf(o.rec);
      const xp2 = superXpBalance(o.rec);
      const used = hist.filter((r) => r && r.type === "bid").reduce((n4, r) => n4 + Math.abs(Number(r.tokens) || 0), 0);
      const upgrades = hist.filter((r) => r && r.type === "upgrade").reduce((n4, r) => n4 + Math.abs(Number(r.tokens) || 0), 0);
      const bought = hist.filter((r) => r && r.type === "buy").reduce((n4, r) => n4 + Math.abs(Number(r.superXp) || 0), 0);
      const xpBuys = hist.filter((r) => r && r.type === "buy" && String(r.paidWith || "") === "xp");
      const xpProfit = xpBuys.reduce((n4, r) => n4 + (Number(r.marginXp) || Math.abs(Number(r.tokens) || 0) * SUPER_TOKEN_XP_MARGIN), 0);
      return { id: o.id, name: o.name, person: o.person, xp: xp2, tokens: superXpTokens(xp2), used, upgrades, bought, xpProfit };
    }).filter((r) => r.xp > 0 || r.used > 0 || r.upgrades > 0 || r.bought > 0 || r.xpProfit > 0).sort((a, b) => b.xp - a.xp || a.name.localeCompare(b.name) || String(a.id).localeCompare(String(b.id)));
    const rewardBadges = (r) => {
      const tier = r.tier || xpTierFor(r.totalXp).current;
      return `${(r.rewards || []).map((rw) => badge(rw.name, rw.tone)).join("")}${xpTierBadgeHtml(tier)}<span class="xp-tier-reward" data-tier-reward="${esc(tier.reward || "")}">${esc(tier.reward || "")}</span>`;
    };
    const partnerRows = data.partners.map((r) => {
      const gold = (r.rewardIds || []).includes("gold");
      const nameClass = gold ? "xp-gold-name" : (r.tier?.nameClass || "");
      return `<tr data-partner-id="${esc(r.id)}" data-rank="${r.rank}" data-xp="${r.totalXp}" data-tier="${esc(r.tier?.id || "")}" data-tier-reward="${esc(r.tier?.reward || "")}" data-rewards="${esc((r.rewardIds || []).join(","))}">
      <td>${badge(`#${r.rank}`, r.rank <= 3 ? "tiger" : "muted")}</td>
      <td>${canOpenCards ? `<a href="#/contractor/${esc(r.id)}"><b class="${nameClass}" data-tier-name-class="${esc(r.tier?.nameClass || "")}">${esc(r.name || r.id)}</b></a>` : `<b class="${nameClass}" data-tier-name-class="${esc(r.tier?.nameClass || "")}">${esc(r.name || r.id)}</b>`}<div class="tiny dim">${esc(r.company || "")}${r.city ? ` \xB7 ${esc(r.city)}` : ""}</div><div class="flex wrap gap6 mt4 xp-lb-rewards">${rewardBadges(r)}</div></td>
      <td class="r num"><b>${n2(r.totalXp)}</b></td>
      <td class="r num">${n2(r.installedBundles)}</td>
      <td class="r num">${n2(r.installXp)}</td>
      <td class="r num">${n2(r.doneJobs)}</td>
      <td class="r num">${n2(r.doneXp)}</td>
      <td class="r num">${n2(r.shopXp || 0)}</td>
    </tr>`;
    }).join("");
    const crewRows = data.crews.map((r) => {
      const gold = (r.rewardIds || []).includes("gold");
      const nameClass = gold ? "xp-gold-name" : (r.tier?.nameClass || "");
      return `<tr data-partner-id="${esc(r.partnerId)}" data-crew="${esc(r.crew)}" data-rank="${r.rank}" data-xp="${r.totalXp}" data-tier="${esc(r.tier?.id || "")}" data-tier-reward="${esc(r.tier?.reward || "")}" data-rewards="${esc((r.rewardIds || []).join(","))}">
      <td>${badge(`#${r.rank}`, r.rank <= 3 ? "tiger" : "muted")}</td>
      <td>${canOpenCards ? `<a href="#/contractor/${esc(r.partnerId)}"><b class="${nameClass}" data-tier-name-class="${esc(r.tier?.nameClass || "")}">${esc(r.crew)}</b></a>` : `<b class="${nameClass}" data-tier-name-class="${esc(r.tier?.nameClass || "")}">${esc(r.crew)}</b>`}${(() => { const cr = typeof crewRatingFor === "function" ? crewRatingFor(r.partnerId, r.crew) : { rating: 0, reviews: 0 }; return cr.reviews ? ` <span class="badge tiger" data-crew-rating="${cr.rating}">${cr.rating.toFixed(2)} \u2605 \xB7 ${cr.reviews} rating${cr.reviews === 1 ? "" : "s"}</span>` : ""; })()}<div class="flex wrap gap6 mt4 xp-lb-rewards">${rewardBadges(r)}</div></td>
      <td>${canOpenCards ? `<a href="#/contractor/${esc(r.partnerId)}">${esc(r.company || r.name || r.partnerId)}</a>` : `${esc(r.company || r.name || r.partnerId)}`}${r.name ? `<div class="tiny dim">${esc(r.name)}</div>` : ""}</td>
      <td class="r num"><b>${n2(r.totalXp)}</b></td>
      <td class="r num">${n2(r.installedBundles)}</td>
      <td class="r num">${n2(r.installXp)}</td>
      <td class="r num">${n2(r.doneJobs)}</td>
      <td class="r num">${n2(r.doneXp)}</td>
      <td class="r num">${n2(r.shopXp || 0)}</td>
    </tr>`;
    }).join("");
    const tradeTabs = `<div class="tabs mb10" id="xp-trade-tabs" data-trade="${esc(selectedTrade)}" role="tablist" aria-label="Trade">
      <a href="${boardsHref("", selectedPeriod)}" class="${selectedTrade ? "" : "active"}" data-trade="">All trades</a>
      ${TRADE_IDS.map((t) => `<a href="${boardsHref(t, selectedPeriod)}" class="${t === selectedTrade ? "active" : ""}" data-trade="${esc(t)}">${esc(tradeName2(t))}</a>`).join("")}
    </div>`;
    const periodTabs = `<div class="tabs mb18" id="xp-period-tabs" data-period="${esc(selectedPeriod)}" role="tablist" aria-label="Time range">
      ${XP_PERIODS.map((p) => `<a href="${boardsHref(selectedTrade, p.id)}" class="${p.id === selectedPeriod ? "active" : ""}" data-period="${esc(p.id)}" title="${esc(p.hint)}">${esc(p.label)}</a>`).join("")}
    </div>`;
    const periodWords = selectedPeriod ? ` ${periodLabel.toLowerCase()}` : "";
    const emptyPartner = selectedPeriod
      ? `<div class="empty"><b>No ${selectedTrade ? `${esc(selectedLabel)} ` : ""}partner XP${esc(periodWords)}</b>No contractor partner has a contributing work order in the ${esc(periodNote)}.</div>`
      : selectedTrade
        ? `<div class="empty"><b>No ${esc(selectedLabel)} partner work yet</b>No contractor partner has a ${esc(selectedLabel)} work order on file yet.</div>`
        : `<div class="empty"><b>No contractor partners yet</b>A partner appears here once one is on the roster.</div>`;
    const emptyCrew = selectedPeriod
      ? `<div class="empty"><b>No ${selectedTrade ? `${esc(selectedLabel)} ` : ""}crew XP${esc(periodWords)}</b>No crew has a contributing job or day log in the ${esc(periodNote)}.</div>`
      : selectedTrade
        ? `<div class="empty"><b>No ${esc(selectedLabel)} crew work yet</b>No crew has a ${esc(selectedLabel)} job or day log on file yet.</div>`
        : `<div class="empty"><b>No crews yet</b>A named crew or a crew with day logs appears here once a partner has one.</div>`;
    return {
      title: "XP leaderboard",
      eyebrow: "XP",
      html: `
      <div class="page-head">
        <div>
          <div class="flex wrap gap8 mb6">${badge("Contractor partners", "tiger")}${badge("Crews separate", "viking")}${badge(selectedLabel, selectedTrade ? "viking" : "muted")}${badge(periodLabel, selectedPeriod ? "tiger" : "muted")}</div>
          <h1>XP leaderboard</h1>
          <div class="lede">Who has the most XP. Pick a trade and a time range to see the top contractor partners and crews for that view, or stay on All trades and All time. Each trade board counts only the work orders in that trade, and each time range counts only work dated in the range: a partner's XP covers the jobs that partner won, and a crew's XP counts only that crew's own day logs and done jobs. Buying and selling at the Tiger Striped Store and Tiger Market also earn 100 XP for each whole $333.33 spent and count on the All trades board.</div>
        </div>
        <div class="actions"><button class="btn primary" type="button" data-action="xp-share">${icon("send")}Share</button>${canOpenCards ? `<a class="btn ghost" href="#/contractors">${icon("chart")}Partner cards</a>` : ""}</div>
      </div>

      ${tradeTabs}
      ${periodTabs}

      ${(() => {
        const salesAcct = get().role === "sales" && typeof mySalesAssociate === "function" ? mySalesAssociate() : null;
        const salesOwner = salesAcct ? xpOwnerFor("sales", salesAcct.id, "") : null;
        if (!salesOwner) return "";
        return `<div class="card mb18" id="sales-xp-desk" data-partner-id="${esc(salesOwner.partnerId)}" data-available="${salesOwner.available}" data-earned="${salesOwner.earned}">
        <div class="card-head"><h3>${icon("star")}Your sales desk XP</h3><div class="right flex gap8 wrap">${badge(`${n2(salesOwner.available)} XP available`, "tiger")}${superTokenChipHtml("sales", salesOwner.partnerId, "sales-super-tokens")}<button class="btn xs primary" type="button" data-action="super-xp-open" id="sales-super-xp-open">${icon("star")}Buy Super XP</button></div></div>
        <div class="small muted">As ${esc(salesAcct.name || "a sales associate")} you earn ${esc(XP_TRADE_RATE_TEXT)} on Tiger Market and Tiger Striped Store buying and selling, just like a partner or crew. Spend available XP on profile rewards, TradeSbook boosts, Tiger Market discounts and Tiger Striped Store items. Add 1 super token (${n2(SUPER_TOKEN_XP)} Super XP) to a regular XP spend in the Tiger Market, TradeSbook or the Tiger Striped Store to upgrade it: Tiger Striped covers 10% at the market (up to ${money(XP_MARKET_SUPER_UPGRADE.maxDiscount)}), a post stays pinned for ${XP_TRADESBOOK_SUPER_BOOST.hours} hours with a Super Boosted badge, or 10% comes off the XP total at the store. Buy super tokens with available XP at ${n2(SUPER_TOKEN_XP_PRICE)} XP per token; Tiger Striped keeps ${n2(SUPER_TOKEN_XP_MARGIN)} XP per token as profit.</div>
      </div>
      ${xpShopHtml({ kind: "sales", partnerId: salesOwner.partnerId, earned: salesOwner.earned, shopId: "sales-xp-shop" })}`;
      })()}

      <div class="grid g4 mb18">
        ${stat({ k: "Contractor partners", v: String(data.partners.length), s: topPartner ? `${topPartner.name} leads at ${n2(topPartner.totalXp)} XP` : "no partners in this view yet" })}
        ${stat({ k: `Top partner XP${selectedTrade ? ` \xB7 ${selectedLabel}` : ""}${selectedPeriod ? ` \xB7 ${periodLabel}` : ""}`, v: topPartner ? n2(topPartner.totalXp) : "0", s: topPartner ? `${topPartner.company || topPartner.name} \xB7 ${n2(topPartner.installedBundles)} ${installedLabel}` : "no XP yet", tone: "accent" })}
        ${stat({ k: "Crews", v: String(data.crews.length), s: topCrew ? `${topCrew.crew} leads at ${n2(topCrew.totalXp)} XP` : "no crews in this view yet" })}
        ${stat({ k: `Top crew XP${selectedTrade ? ` \xB7 ${selectedLabel}` : ""}${selectedPeriod ? ` \xB7 ${periodLabel}` : ""}`, v: topCrew ? n2(topCrew.totalXp) : "0", s: topCrew ? `${topCrew.crew} \xB7 ${topCrew.company || topCrew.name}` : "no XP yet", tone: "accent" })}
      </div>

      <div class="grid g2 mb18">
        <div class="card" id="partner-xp-board" data-trade="${esc(selectedTrade)}" data-period="${esc(selectedPeriod)}">
          <div class="card-head"><h3>${icon("star")}Contractor partner leaderboard${selectedTrade ? ` \u2014 ${esc(selectedLabel)}` : ""}${selectedPeriod ? ` \xB7 ${esc(periodLabel)}` : ""}</h3><div class="right">${badge(`${data.partners.length} partner${data.partners.length === 1 ? "" : "s"}`, "tiger")}</div></div>
          ${partnerRows ? `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>#</th><th>Contractor partner</th><th class="r">XP</th><th class="r">${esc(installedLabel)} installed</th><th class="r">Installed XP</th><th class="r">Jobs done</th><th class="r">Job-done XP</th><th class="r">Buy/sell XP</th></tr></thead><tbody>${partnerRows}</tbody></table></div>` : emptyPartner}
          <div class="tiny dim mt10">Ranked by total partner XP${selectedTrade ? ` in ${esc(selectedLabel)}` : ""}${selectedPeriod ? ` for ${esc(periodLabel.toLowerCase())} (${esc(periodNote)})` : ""}. Equal XP shares the same rank; the list breaks ties by installed units, then done jobs, then name.</div>
        </div>

        <div class="card" id="crew-xp-board" data-trade="${esc(selectedTrade)}" data-period="${esc(selectedPeriod)}">
          <div class="card-head"><h3>${icon("users")}Crew leaderboard${selectedTrade ? ` \u2014 ${esc(selectedLabel)}` : ""}${selectedPeriod ? ` \xB7 ${esc(periodLabel)}` : ""}</h3><div class="right">${badge(`${data.crews.length} crew${data.crews.length === 1 ? "" : "s"}`, "viking")}</div></div>
          ${crewRows ? `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>#</th><th>Crew</th><th>Contractor partner</th><th class="r">XP</th><th class="r">${esc(installedLabel)} installed</th><th class="r">Installed XP</th><th class="r">Jobs done</th><th class="r">Job-done XP</th><th class="r">Buy/sell XP</th></tr></thead><tbody>${crewRows}</tbody></table></div>` : emptyCrew}
          <div class="tiny dim mt10">Ranked by each crew's own total XP${selectedTrade ? ` in ${esc(selectedLabel)}` : ""}${selectedPeriod ? ` for ${esc(periodLabel.toLowerCase())} (${esc(periodNote)})` : ""}, separate from the partner board. The same crew name at two partners is two separate rows. Equal XP shares the same rank; the list breaks ties by installed units, then done jobs, then partner and crew name.</div>
        </div>
      </div>

      <div class="card mb18" id="xp-tiers">
        <div class="card-head"><h3>${icon("star")}XP tiers</h3><div class="right">${badge("Career XP only", "muted")}</div></div>
        <div class="xp-tier-grid">
          ${XP_TIERS.map((t, i) => {
            const next = XP_TIERS[i + 1];
            const range = next ? `${numFmt(t.min)}\u2013${numFmt(next.min - 1)} XP` : `${numFmt(t.min)}+ XP`;
            return `<div class="xp-tier-item${myTierId === t.id ? " current" : ""}" data-tier="${esc(t.id)}" data-min="${t.min}" data-tier-reward="${esc(t.reward)}"><div class="flex wrap gap6" style="align-items:center">${xpTierBadgeHtml(t)}<span class="tiny dim">${range}</span>${myTierId === t.id ? badge("Your tier", "ok") : ""}</div><span class="xp-tier-reward">${esc(t.reward)}</span></div>`;
          }).join("")}
        </div>
        <div class="tiny dim mt10">Tiers go up with career XP only: Copper Cub (0), Copper Stripe (250), White Stripe (1,000), Gold Tiger (3,000), White Tiger (10,000) and Tiger Legend (25,000). Each tier gives a tier badge and a name colour, shown beside each name on the boards and in the top reward line. Spending available XP does not change your tier or leaderboard rank.</div>
      </div>

      ${isOffice ? `      <div class="card mb18" id="xp-super-partners">
        <div class="card-head"><h3>${icon("star")}Super XP by partner, associate or account</h3><div class="right">${badge(`${superPartners.length} account${superPartners.length === 1 ? "" : "s"}`, superPartners.length ? "viking" : "muted")}        </div>${get().role === "admin" ? `<div class="flex gap8 wrap mt8" id="admin-super-xp">${superTokenChipHtml("admin", "", "admin-super-tokens")}<button class="btn xs primary" type="button" data-action="super-xp-open" data-id="account" id="admin-super-xp-open">${icon("star")}Buy Super XP</button></div>` : ""}</div>
        ${superPartners.length ? `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Partner or associate</th><th class="r">Super XP</th><th class="r">Super tokens</th><th class="r">Bids paid</th><th class="r">XP upgrades</th><th class="r">Super XP bought</th><th class="r" title="XP kept by Tiger Striped on Super XP bought with XP">XP profit</th></tr></thead><tbody>
          ${superPartners.map((r) => `<tr data-partner-id="${esc(r.id)}" data-super-xp="${r.xp}" data-tokens="${r.tokens}" data-tokens-used="${r.used}" data-upgrades="${r.upgrades}" data-xp-profit="${r.xpProfit}"><td><b>${esc(r.name)}</b>${r.person && r.person !== r.name ? `<div class="tiny dim">${esc(r.person)}</div>` : ""}</td><td class="r num"><b>${n2(r.xp)}</b></td><td class="r num">${r.tokens}</td><td class="r num">${r.used}</td><td class="r num">${r.upgrades}</td><td class="r num">${n2(r.bought)}</td><td class="r num" title="${n2(r.xpProfit)} XP profit to Tiger Striped from Super XP bought with XP">${n2(r.xpProfit)}</td></tr>`).join("")}
        </tbody></table></div>` : `<div class="small muted">No partner, associate or account has bought Super XP yet. $8.50 + GST buys 2 super tokens (1,700 Super XP), one token per bid.</div>`}
        ${superRows.length ? `<details class="mt10" id="xp-super-history" open><summary class="small" style="cursor:pointer">Super XP history (${superRows.length})</summary><div class="mt8">${superRows.slice(0, 25).map((row) => superXpRowHtml(row, { showOwner: true })).join("")}</div></details>` : ""}
        <div class="tiny dim mt10">Super XP is a separate balance kept on each partner record, sales associate record and member account. It never counts on the XP leaderboard. 1 super token = 1 bid = ${n2(SUPER_TOKEN_XP)} Super XP; $8.50 + GST buys 2 super tokens (1,700 Super XP). A partner or crew member can pay by card or Interac e-Transfer; a partner or sales associate can also pay with XP at ${n2(SUPER_TOKEN_XP_PRICE)} XP per super token. Tiger Striped keeps ${n2(SUPER_TOKEN_XP_MARGIN)} XP per token as profit. A super token also upgrades a regular XP spend in the Tiger Market, TradeSbook or Tiger Striped Store; each upgrade is listed in the history below.</div>
      </div>` : ""}

      <div class="card mb18" id="xp-earn-history">
        <div class="card-head"><h3>${icon("star")}XP earnings history</h3><div class="right">${badge(`${allEarnRows.length} line${allEarnRows.length === 1 ? "" : "s"}`, "muted")}</div></div>
        ${allEarnRows.length ? `<div class="xp-history-list">${xpEarnListHtml(allEarnRows, { showOwner: true })}</div>` : `<div class="small muted">No buying or selling XP yet. Each whole $333.33 spent at the Tiger Striped Store or Tiger Market adds 100 XP.</div>`}
        <div class="tiny dim mt10">Buying and selling XP is 100 XP for each whole $333.33 spent. A partial step pays nothing. A market sale earns XP for the buyer on the amount paid and for the seller on the sale price. This XP counts on the All trades board.</div>
      </div>

      <div class="card mb18" id="xp-spend-history">
        <div class="card-head"><h3>${icon("clock")}XP spend history</h3><div class="right">${badge(`${allSpendRows.length} line${allSpendRows.length === 1 ? "" : "s"}`, "muted")}</div></div>
        ${allSpendRows.length ? `<div class="xp-history-list">${xpHistoryListHtml(allSpendRows, { showOwner: true, canUndo: portal })}</div>` : `<div class="small muted">No XP has been spent yet. Reward buys, TradeSbook boosts and market discounts appear here.</div>`}
        <div class="tiny dim mt10">${portal ? "Any signed-in portal role can undo a profile reward spend. The XP goes back to the owner's available balance and the reward comes off; the line stays marked Undone." : "Spend history is read-only for this login."} Market and TradeSbook spends stay as spent.</div>
      </div>

      <div class="card mb18">
        <div class="card-head"><h3>How XP is counted</h3><div class="right">${badge("Same rules as the partner card", "muted")}</div></div>
        <div class="small muted">Installed XP is 1 XP for each whole 10 units installed (the floor of total installed units \xF7 10, never rounded up); each trade counts its own unit (bundles, squares, sq ft, kW and so on). Job-done XP uses the job's unit count with a shared boundary going to the higher band: 0\u201339 = 10 \xB7 40\u201378 = 15 \xB7 79\u201399 = 20 \xB7 100\u2013149 = 25 \xB7 150\u2013300 = 30, and a job over 300 stays at 30 XP. Buying and selling at the Tiger Striped Store and Tiger Market earn 100 XP for each whole $333.33 spent and show on the All trades board. Time filters use rolling ranges: This year = last 365 days, This month = last 30 days, This week = last 7 days. Installed XP counts day logs dated in the range; job-done XP counts a done job completed in the range (or its latest installed day when no completion date is on file). ${selectedTrade ? `This board counts only ${esc(selectedLabel)} work orders.` : "All trades are added together on this view; pick one trade to see that trade alone."} ${selectedPeriod ? `This board counts work dated in the ${esc(periodNote)}.` : "All dates are included on this view; pick a time range to narrow it."} Another partner's work orders never count for this partner or its crews. No pay, fees, payouts or books appear on this page.</div>
      </div>`
    };
  }
  function contractorProfile(param, query) {
    /* A partner who opens the card link with no id gets their own card. */
    const asked = String(param || "").split("/").pop();
    const own = ["contractor", "worker"].includes(get().role) ? String(currentCrewId() || "") : "";
    const id = asked || own;
    const st = contractorStats(id);
    const back = `<div class="actions">${mainPartnerActive(contractorById(id)) ? `<a class="btn primary" href="#/main-partner/${esc(id)}">${icon("star")}Main partner page</a>` : ""}<a class="btn ghost" href="#/xp-leaderboard">${icon("star")}XP leaderboard</a><a class="btn ghost" href="#/contractors">${icon("chart")}All partner cards</a>${get().role === "admin" ? `<a class="btn primary" href="#/messenger/new-contractor-${esc(id)}">${icon("chat")}Message</a>` : ""}</div>`;
    if (!st) {
      return {
        title: "Partner",
        eyebrow: "Partner stats",
        html: `<div class="page-head"><div><h1>Partner not found</h1><div class="lede">That card could not be found on the roster.</div></div>${back}</div>`
      };
    }
    const c = st.c;
    const crews = partnerCrewNames(c);
    const crewTotals = crewStats(c.id);
    const crewRows = [...crews, ...crewTotals.map((r) => r.crew).filter((name) => !crews.includes(name))].map((name) => crewTotals.find((r) => r.crew === name) || { crew: name, units: 0, monthUnits: 0, weekUnits: 0, jobCount: 0, dayCount: 0, lastDay: "", reports: 0 });
    const xp = contractorXp(c.id);
    const crewXpRows = new Map(crewRows.map((r) => [r.crew, crewXp(c.id, r.crew)]));
    const crewTradesRows = new Map(crewRows.map((r) => [r.crew, crewTradesOf(c.id, r.crew)]));
    const tradeRanks = partnerTradeRanks(c.id);
    /* The crew XP cards can be narrowed by trade and time range. */
    const cardParams = new URLSearchParams(String(query || ""));
    const cardTradeAsked = cardParams.get("trade") || "";
    const cardPeriodAsked = cardParams.get("period") || "";
    const cardTradeIds = TRADE_IDS.filter((t) => (get().roofing?.workOrders || []).some((w) => w && String(w.auction?.winnerId || "") === String(c.id) && w.status !== "draft" && String(w.trade || "roofing") === t));
    const cardTrade = cardTradeIds.includes(cardTradeAsked) ? cardTradeAsked : "";
    const cardPeriod = xpPeriodOf(cardPeriodAsked);
    const cardPeriodMeta = XP_PERIODS.find((p) => p.id === cardPeriod) || XP_PERIODS[0];
    const cardFiltered = Boolean(cardTrade || cardPeriod);
    const cardBoard = cardFiltered ? xpLeaderboardData(cardTrade, cardPeriod || undefined) : null;
    const cardBoardByKey = new Map((cardBoard ? cardBoard.crews : []).filter((r) => String(r.partnerId) === String(c.id)).map((r) => [xpCrewKey(r.crew), r]));
    const cardCrewRows = crewRows.map((r) => {
      const xr = cardFiltered ? cardBoardByKey.get(xpCrewKey(r.crew)) : null;
      const cx = cardFiltered ? crewXp(c.id, r.crew, cardTrade, cardPeriod || undefined) : (crewXpRows.get(r.crew) || { totalXp: 0, installedBundles: 0, installXp: 0, doneJobs: 0, doneXp: 0 });
      return { r, cx, xr };
    }).filter((x) => !cardFiltered || x.xr);
    const cardHref = (tradeId, periodId) => {
      const parts = [];
      if (tradeId) parts.push(`trade=${tradeId}`);
      if (periodId) parts.push(`period=${periodId}`);
      return `#/contractor/${encodeURIComponent(String(c.id))}${parts.length ? `?${parts.join("&")}` : ""}`;
    };
    const myPartner = typeof myContractor === "function" ? myContractor() : null;
    const canEditCrews = get().role === "admin" || Boolean(myPartner && String(myPartner.id) === String(c.id));
    const held = recordsHeldBy(c.id);
    const partnerRewards = xpRewardState("partner", c.id, "", xp.totalXp);
    const partnerGold = partnerRewards.ownedIds.includes("gold");
    const canBuySuper = Boolean(myPartner && String(myPartner.id) === String(c.id)) && (get().role === "contractor" || adminDemoBidder());
    const canSeeSuper = canBuySuper || ["admin", "sales"].includes(get().role);
    const superXpNow = superXpBalance(c);
    const superTokensNow = superXpTokens(superXpNow);
    const superRows = superXpHistoryOf(c);
    const recentReviews = reviewsForContractor(c.id, 3);
    const bests = [
      { label: "Best single day", value: `${n2(st.bestDay.units)} units`, detail: st.bestDay.date ? fmtDate(st.bestDay.date) : "no installs logged" },
      { label: "Best seven days", value: `${n2(st.bestWeek)} units`, detail: "best week on the record" },
      { label: "Best thirty days", value: `${n2(st.bestMonth)} units`, detail: "best month on the record" },
      { label: "This week", value: `${n2(st.weekUnits)} units`, detail: "last seven days" },
      { label: "This month", value: `${n2(st.monthUnits)} units`, detail: "last thirty days" },
      { label: "Longest streak", value: `${st.streak} days`, detail: "consecutive days on site" },
      ...st.byTrade.length ? [
        { label: "Biggest job", value: `${n2(Math.max(0, ...st.byTrade.map((t) => t.biggest)))} units`, detail: "biggest single work order" },
        { label: "Average per job", value: `${n2(st.perJob)} units`, detail: "across live work orders" }
      ] : []
    ];
    return {
      title: `${c.name} \xB7 partner card`,
      eyebrow: "Partner card",
      html: `
      <div class="page-head">
        <div><div class="flex gap8 mb6">${mainPartnerActive(c) ? badge("Main partner", "tiger") : ""}${badge("Partner card", "viking")}${held.length ? badge(`${held.length} record${held.length === 1 ? "" : "s"} held`, "tiger") : badge("On the roster", "muted")}</div>
        <h1 class="${partnerGold ? "xp-gold-name" : ""}">${esc(c.name)}</h1>
        <div class="lede">${esc(c.company)} \xB7 ${esc(c.city)}, Alberta \xB7 ${st.crew} worker${st.crew === 1 ? "" : "s"} \xB7 ${esc(typeof partnerSeatPlanText === "function" ? partnerSeatPlanText(c) : "partner crew seats")} \xB7 joined ${fmtDate(c.joined)}</div></div>${back}</div>

      <div class="card mb18 xp-card" id="partner-xp" data-xp="${xp.totalXp}" data-installed="${xp.installedBundles}" data-install-xp="${xp.installXp}" data-done-jobs="${xp.doneJobs}" data-done-xp="${xp.doneXp}" data-shop-xp="${xp.shopXp}" data-tier="${esc(xpTierFor(xp.totalXp).current.id)}">
        <div class="card-head"><h3>${icon("star")}Contractor partner XP</h3><div class="right flex gap8 wrap">${xpTierBadgeHtml(xp.totalXp)}${badge(`${n2(xp.totalXp)} XP`, "tiger")}${canSeeSuper ? superTokenChipHtml("partner", c.id, "partner-xp-tokens") : ""}</div></div>
        <div class="xp-grid">
          <div class="xp-main">
            <div class="tiny dim">Total partner XP \xB7 ${esc(c.company || c.name || c.id)}</div>
            <div class="xp-number" id="partner-xp-total">${n2(xp.totalXp)} XP</div>
            <div class="tiny dim" id="partner-xp-available" data-available="${partnerRewards.available}" data-spent="${partnerRewards.spent}">${n2(partnerRewards.available)} XP available to spend \xB7 ${n2(partnerRewards.spent)} XP spent</div>
            ${canSeeSuper ? `<div class="flex wrap gap8 mt6" id="partner-super-xp" data-super-xp="${superXpNow}" data-tokens="${superTokensNow}">
              ${superTokenChipHtml("partner", c.id, "partner-xp-tokens-line")}
              ${canBuySuper ? `<button class="btn xs primary" type="button" data-action="super-xp-open">${icon("star")}Buy Super XP</button>` : ""}
            </div>
                         <div class="tiny dim mt4">Super XP is separate from career XP: 1 super token = 1 bid = ${n2(SUPER_TOKEN_XP)} Super XP. $8.50 + GST buys 2 bids (2 super tokens), or pay ${n2(SUPER_TOKEN_XP_PRICE)} XP per super token.</div>
            ${superRows.length ? `<details class="mt8" id="partner-super-xp-history"><summary class="small" style="cursor:pointer">Super XP history (${superRows.length})</summary><div class="mt8">${superRows.slice(0, 10).map((row) => superXpRowHtml(row)).join("")}</div></details>` : ""}` : ""}
            <div class="tiny dim">Contractor partner \xB7 separate from every crew below</div>
            <div class="tiny dim" id="partner-xp-buysell">Buy/sell XP: ${n2(xp.shopXp)} XP \xB7 100 XP per whole $333.33 spent</div>
            <div class="flex wrap gap8 mt8" id="partner-xp-rewards" data-rewards="${esc(partnerRewards.ownedIds.join(","))}">${partnerRewards.owned.map((rw) => badge(rw.name, rw.tone)).join("")}</div>
          </div>
          <div class="xp-part">
            <div class="tiny dim">Installed XP</div>
            <div class="xp-part-num" id="partner-xp-install">${n2(xp.installXp)} XP</div>
            <div class="tiny dim">${n2(xp.installedBundles)} bundles installed \xB7 1 XP per whole 10</div>
          </div>
          <div class="xp-part">
            <div class="tiny dim">Job-done XP</div>
            <div class="xp-part-num" id="partner-xp-jobs">${n2(xp.doneXp)} XP</div>
            <div class="tiny dim">${n2(xp.doneJobs)} job${xp.doneJobs === 1 ? "" : "s"} done</div>
          </div>
        </div>
        <div class="tiny dim mt10 xp-rule">Installed XP is 1 XP for each whole 10 bundles installed: ${n2(xp.installedBundles)} bundles = ${n2(xp.installXp)} XP. Job-done XP by the job's bundle count, with a shared boundary going to the higher band: 0\u201339 = 10 \xB7 40\u201378 = 15 \xB7 79\u201399 = 20 \xB7 100\u2013149 = 25 \xB7 150\u2013300 = 30. A job over 300 stays at 30 XP. Buying and selling at the Tiger Striped Store and Tiger Market earn 100 XP for each whole $333.33 spent.</div>
      </div>

      ${xpShopHtml({ kind: "partner", partnerId: c.id, earned: xp.totalXp, shopId: "partner-xp-shop" })}

      <div class="card mb18" id="partner-trade-ranks">
        <div class="card-head"><h3>${icon("chart")}Partner rank by trade</h3><div class="right">${badge(tradeRanks.length ? `${tradeRanks.length} trade${tradeRanks.length === 1 ? "" : "s"}` : "No trade ranks yet", tradeRanks.length ? "viking" : "muted")}</div></div>
        ${tradeRanks.length ? `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Trade</th><th class="r">Rank</th><th class="r">Partners</th><th class="r">XP</th></tr></thead><tbody>
          ${tradeRanks.map((r) => `<tr data-trade="${esc(r.trade)}" data-rank="${r.rank}" data-of="${r.of}"><td>${esc(r.label)}</td><td class="r num"><b>#${r.rank}</b></td><td class="r num">of ${r.of}</td><td class="r num">${n2(r.xp)}</td></tr>`).join("")}
        </tbody></table></div>` : `<div class="small muted">No trade work on file yet.</div>`}
        <div class="tiny dim mt10">All-time rank on each trade board, from the same live XP totals as the XP leaderboard. A partner appears for each trade it has work in.</div>
      </div>

      <div class="player-card hero mb18">
        <div class="pc-top">
          <div class="pc-avatar big">${esc(initials2(c.name))}</div>
          <div style="min-width:0">
            <div class="pc-name">${esc(c.name)}</div>
            <div class="pc-team">${esc(c.company)}</div>
            <div class="pc-city">${esc(c.city)}, AB \xB7 ${esc(c.accountType || "TSF business account")} \xB7 \u2022\u2022\u2022\u2022 ${esc(c.last4 || "0000")}${mainPartnerActive(c) ? ` \xB7 ${money(MAIN_PARTNER_FEE)}/mo main partner` : ""}</div>
            <div class="pc-chips mt8">
              ${badge(`${st.rating.toFixed(2)} \u2605 \xB7 ${n2(st.reviews)} reviews`, "tiger")}
              ${badge(`Safety ${st.safety}`, "viking")}
              ${badge(`${st.onTime}% on time`, st.onTime >= 95 ? "ok" : "warn")}
              ${badge(`Crew ${st.crew}`, "muted")}
            </div>
            <div class="tiny dim mt8">On-time stat: ${Number(c.arrivalStats?.logged) ? `${Number(c.arrivalStats.logged)} logged arrival${Number(c.arrivalStats.logged) === 1 ? "" : "s"} \xB7 ${Number(c.arrivalStats.lateMinutes) || 0} late min total` : "no logged arrivals yet"} \xB7 set by the first crew check-in on site against the crew start the partner boss sets on the job.</div>
          </div>
          <div class="pc-bignums">
            <div><span>Year to date</span><b>${n2(st.ytdUnits)}</b><span>units installed</span></div>
            <div><span>Career jobs</span><b>${n2(st.jobsDone)}</b><span>on the books</span></div>
          </div>
        </div>
      </div>

      <div class="card mb18" id="crew-xp">
        <div class="card-head"><h3>${icon("users")}Crew XP</h3><div class="right flex gap8 wrap">${cardFiltered ? badge(`${cardCrewRows.length} of ${crewRows.length} crew${crewRows.length === 1 ? "" : "s"}`, "muted") : badge(`${crewRows.length} crew${crewRows.length === 1 ? "" : "s"}`, "muted")}${cardFiltered ? badge(`${cardTrade ? tradeName2(cardTrade) : "All trades"} \xB7 ${cardPeriodMeta.label}`, "tiger") : ""}</div></div>
        ${crewRows.length ? `<div class="tabs mb10" id="crew-card-trades" data-trade="${esc(cardTrade)}" role="tablist" aria-label="Trade">
          <a href="${cardHref("", cardPeriod)}" class="${cardTrade ? "" : "active"}" data-trade="">All trades</a>
          ${cardTradeIds.map((t) => `<a href="${cardHref(t, cardPeriod)}" class="${cardTrade === t ? "active" : ""}" data-trade="${esc(t)}">${esc(tradeName2(t))}</a>`).join("")}
        </div>
        <div class="tabs mb18" id="crew-card-period" data-period="${esc(cardPeriod)}" role="tablist" aria-label="Time range">
          ${XP_PERIODS.map((p) => `<a href="${cardHref(cardTrade, p.id)}" class="${p.id === cardPeriod ? "active" : ""}" data-period="${esc(p.id)}" title="${esc(p.hint)}">${esc(p.label)}</a>`).join("")}
        </div>
        ${cardCrewRows.length ? `<div class="xp-grid">
          ${cardCrewRows.map(({ r, cx, xr }) => {
        const trades = crewTradesRows.get(r.crew) || [];
        const xpTotal = xr ? xr.totalXp : cx.totalXp;
        const xpRank = xr ? xr.rank : "";
        const crewRewards = xpRewardState("crew", c.id, r.crew, cx.totalXp);
        const crewGold = crewRewards.ownedIds.includes("gold");
        const crewRating = typeof crewRatingFor === "function" ? crewRatingFor(c.id, r.crew) : { rating: 0, reviews: 0 };
        return `<div class="xp-crew-card" data-crew="${esc(r.crew)}" data-trades="${esc(trades.join(","))}" data-xp="${xpTotal}" data-xp-rank="${xpRank}" data-rewards="${esc(crewRewards.ownedIds.join(","))}" data-installed="${cx.installedBundles}" data-install-xp="${cx.installXp}" data-done-jobs="${cx.doneJobs}" data-done-xp="${cx.doneXp}" data-shop-xp="${cx.shopXp || 0}">
            <div class="between wrap" style="gap:6px"><b class="${crewGold ? "xp-gold-name" : ""}">${esc(r.crew)}</b><span class="flex gap6 wrap">${xpTierBadgeHtml(xpTotal)}${badge(`${n2(xpTotal)} XP`, "viking")}${crewRating.reviews ? badge(`${crewRating.rating.toFixed(2)} \u2605 \xB7 ${crewRating.reviews} rating${crewRating.reviews === 1 ? "" : "s"}`, "tiger") : ""}</span></div>
            ${xpRank ? `<div class="tiny dim" data-xp-rank-text>Rank #${xpRank} of ${cardBoard.crews.length} crews${cardFiltered ? ` \xB7 ${esc(cardTrade ? tradeName2(cardTrade) : "All trades")} \xB7 ${esc(cardPeriodMeta.label)}` : ""}</div>` : ""}
            <div class="tiny dim" data-crew-trades="${esc(trades.join(","))}">${trades.length ? `Trades: ${esc(trades.map((t) => tradeName2(t)).join(" \xB7 "))}` : "No trade work logged yet"}</div>
            <div class="flex wrap gap8 mt8" data-crew-rewards="${esc(crewRewards.ownedIds.join(","))}">${crewRewards.owned.map((rw) => badge(rw.name, rw.tone)).join("")}</div>
            <div class="xp-crew-num">${n2(xpTotal)} XP</div>
            <div class="tiny dim">${n2(cx.installedBundles)} bundles installed \xB7 ${n2(cx.installXp)} XP install \xB7 ${n2(cx.doneJobs)} job${cx.doneJobs === 1 ? "" : "s"} done \xB7 ${n2(cx.doneXp)} XP job done \xB7 ${n2(cx.shopXp || 0)} XP buy/sell</div>
          </div>`;
      }).join("")}
        </div>` : `<div class="small muted">No crew XP${cardTrade ? ` for ${esc(tradeName2(cardTrade))}` : ""}${cardPeriod ? ` in ${esc(cardPeriodMeta.hint)}` : ""}. Pick another trade or time range.</div>`}` : `<div class="small muted">No crews named yet \u2014 name each crew above and its separate XP appears here as work is logged.</div>`}
        <div class="tiny dim mt10 xp-rule">Crew XP is separate from the contractor partner XP. Installed XP counts whole 10-bundle blocks on that crew's own day logs. Job-done XP is counted once for each done job the crew was named on or logged work on, using the job's bundle size and the same bands: 0\u201339 = 10 \xB7 40\u201378 = 15 \xB7 79\u201399 = 20 \xB7 100\u2013149 = 25 \xB7 150\u2013300 = 30, and over 300 stays at 30 XP. Buying and selling at the Tiger Striped Store and Tiger Market earn 100 XP for each whole $333.33 spent.</div>
      </div>

      <div class="card mb18" id="partner-crews">
        <div class="card-head"><h3>${icon("users")}Crews</h3><div class="right btn-row">${badge(crews.length ? `${crews.length} crews` : "No crews named", crews.length ? "ok" : "muted")}${canEditCrews ? `<button class="btn sm subtle" data-action="partner-crews-edit" data-id="${esc(c.id)}">Edit crews</button>` : ""}</div></div>
        ${crews.length ? `<div class="flex wrap gap8">${crews.map((name) => {
        const trades = crewTradesRows.get(name) || [];
        const cx = crewXpRows.get(name) || { totalXp: 0 };
        const rewards = xpOwnedRewards("crew", c.id, name);
        const gold = rewards.some((rw) => rw.id === "gold");
        return `<span style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap" data-crew="${esc(name)}" data-crew-trades="${esc(trades.join(","))}" data-crew-xp="${cx.totalXp}" data-crew-rewards="${esc(rewards.map((rw) => rw.id).join(","))}"><span class="badge ${cx.totalXp ? "viking" : "muted"}${gold ? " xp-gold-name" : ""}">${esc(`${name} \xB7 ${n2(cx.totalXp)} XP`)}</span>${(() => { const cr = typeof crewRatingFor === "function" ? crewRatingFor(c.id, name) : { rating: 0, reviews: 0 }; return cr.reviews ? `<span class="badge tiger" data-crew-rating="${cr.rating}">${cr.rating.toFixed(2)} \u2605 \xB7 ${cr.reviews} rating${cr.reviews === 1 ? "" : "s"}</span>` : ""; })()}${rewards.map((rw) => badge(rw.name, rw.tone)).join("")}<span class="tiny dim">${trades.length ? esc(trades.map((t) => tradeName2(t)).join(" \xB7 ")) : "No trade work yet"}</span></span>`;
      }).join("")}</div>
        <div class="tiny dim mt10">A partner with more than one crew writes each one down here, picks the crew when bidding, and the job file shows which crew is doing the work. Each crew's trades come from the jobs it was named on or logged work on.</div>` : `<div class="small muted">${canEditCrews ? "Write down each crew this partner runs \u2014 Crew A, Crew B, Crew C \u2014 then pick one when bidding. The job shows which crew is on it." : "This partner has not written down any crews yet."}</div>`}
        ${(() => {
        const logins = (get().staffAccounts || []).filter((a) => a.role === "worker" && String(a.refId || "") === String(c.id));
        if (!logins.length && !canEditCrews) return "";
        return `<div class="between wrap mt14"><div class="small" style="font-weight:650">Worker portal accounts</div><span class="tiny dim">${logins.length} hire${logins.length === 1 ? "" : "s"} \xB7 one account each \xB7 boss-managed</span></div>
        <div class="tbl-wrap mt6"><table class="tbl compact"><thead><tr><th>Worker</th><th>Crew</th><th>Worker door login</th><th></th></tr></thead><tbody>
          ${logins.map((a) => `<tr><td><b>${esc(a.name || a.email)}</b><div class="tiny dim">worker portal \xB7 sold price hidden \xB7 no partner boss screens or Tiger Striped books</div></td><td>${esc(a.crew || "\u2014")}</td><td class="small">${esc(a.email)}</td><td class="right">${canEditCrews ? `<button class="btn xs ghost" data-action="qr-login" data-id="${esc(a.email)}">${icon("target")}Code</button> <button class="btn xs ghost" data-action="partner-worker-remove" data-id="${esc(a.email)}">Remove</button>` : ""}</td></tr>`).join("") || `<tr><td colspan="4" class="tiny dim">No worker accounts yet. Create one for each hire.</td></tr>`}
        </tbody></table></div>
        ${canEditCrews ? `<div class="btn-row mt10"><button class="btn sm subtle" data-action="partner-worker-add" data-id="${esc(c.id)}">${icon("plus")}Create worker account</button></div><div class="tiny dim mt8">Each hire gets their own Worker portal account. The worker signs in through the Worker door with this email and temporary password. As the partner boss you create, reset and remove the accounts for your own hires; the worker sees your jobs, work orders and check-in, while the sold price, your partner boss area and the Tiger Striped accounting and books stay hidden.${canEditCrews && get().role === "contractor" ? " Only you can manage these accounts." : ""}</div>` : ""}`;
      })()}
      </div>

      <div class="card mb18">
        <div class="card-head"><h3>${icon("chart")}Crew stats</h3><div class="right">${badge(`${crewRows.length} crew${crewRows.length === 1 ? "" : "s"}`, "muted")}</div></div>
        ${crewRows.length ? `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Crew</th><th class="r">Jobs</th><th class="r">Units installed</th><th class="r">This week</th><th class="r">Weekly target</th><th class="r">Of target</th><th class="r">This month</th><th class="r">Days on site</th><th class="r">Day logs</th><th>Last day</th></tr></thead><tbody>
          ${crewRows.map((r) => {
          const target = crewTarget(c, r.crew);
          const pct = crewTargetPct(r.weekUnits, target);
          return `<tr><td><b>${esc(r.crew)}</b>${(() => { const cr = typeof crewRatingFor === "function" ? crewRatingFor(c.id, r.crew) : { rating: 0, reviews: 0 }; return cr.reviews ? ` <span class="badge tiger" data-crew-rating="${cr.rating}">${cr.rating.toFixed(2)} \u2605 \xB7 ${cr.reviews} rating${cr.reviews === 1 ? "" : "s"}</span>` : ""; })()}</td><td class="r num">${r.jobCount}</td><td class="r num">${n2(r.units)}</td><td class="r num">${n2(r.weekUnits)}</td><td class="r num">${target ? n2(target) : "\u2014"}</td><td class="r num">${target ? `${pct}%` : "\u2014"}</td><td class="r num">${n2(r.monthUnits)}</td><td class="r num">${r.dayCount}</td><td class="r num">${r.reports}</td><td class="tiny dim">${r.lastDay ? fmtDate(r.lastDay) : "\u2014"}</td></tr>`;
        }).join("")}
        </tbody></table></div>` : `<div class="small muted">No crews named yet \u2014 use Edit crews above and the numbers appear as the work is logged.</div>`}
        <div class="tiny dim mt10">Every figure comes from the day logs on the work orders: a crew's units are the days it logged and its jobs are the jobs it won. Nothing here is money, so a crew can read its own line.</div>
        ${canEditCrews ? `<div class="btn-row mt10"><button class="btn sm subtle" data-action="partner-crew-targets-edit" data-id="${esc(c.id)}">${icon("chart")}Weekly targets</button><span class="tiny dim">${crews.length ? "One target per crew, in units a week." : "Set one target for this partner's crew."}</span></div>` : ""}
      </div>

      ${crewRows.length ? crewStatsGraphsHtml(c.id, crewRows.map((r) => r.crew)) : ""}

      <div class="grid g4 mb18">
        ${stat({ k: "This month", v: n2(st.monthUnits), s: "units installed" })}
        ${stat({ k: "This week", v: n2(st.weekUnits), s: "units installed" })}
        ${stat({ k: "Today", v: n2(st.dayUnits), s: "units logged" })}
        ${stat({ k: "Best day ever", v: n2(st.bestDay.units), s: st.bestDay.date ? fmtDate(st.bestDay.date) : "no installs yet", tone: "accent" })}
      </div>

      <div class="card mb18">
        <div class="card-head"><h3>The stat line</h3><div class="right">${badge("All trades", "muted")}</div></div>
        <div class="grid g4" style="gap:12px">
          ${[
        ["Live jobs", `${st.jobsLive}`],
        ["Completed", `${st.completed.length}`],
        ["In progress", `${st.active.length}`],
        ["Units on file", n2(st.totalUnits)],
        ["Bids placed", `${st.bidsPlaced}`],
        ["Win rate", `${st.bidWinRate.toFixed(0)}%`],
        ["Bid fees paid", money(st.feesPaid)],
        ["Holdback held", money(st.holdback)],
        ["Partner subscription", `${money(partnerMonthlyFee(c))}/mo`],
        ["Subscription cost", `${money(st.seatCost)}/mo`]
      ].map(([k, v]) => `<div style="border:1px solid var(--line);border-radius:12px;padding:10px 12px">
            <div class="tiny dim">${esc(k)}</div>
            <div class="num" style="font-weight:700;font-size:20.8px">${esc(v)}</div>
          </div>`).join("")}
        </div>
      </div>

      <div class="card mb18">
        <div class="card-head"><h3>${icon("star")}What homeowners said</h3><div class="right">${badge(`${n2(st.reviews)} reviews`, "tiger")}</div></div>
        ${recentReviews.length ? `<div class="col gap12">${recentReviews.map((rev) => `<div style="border-left:2px solid var(--tiger);padding-left:12px">
          <div class="between wrap" style="gap:8px"><span class="rev-stars" style="color:var(--tiger);font-size:16.9px">${"\u2605".repeat(rev.stars)}${"\u2606".repeat(5 - rev.stars)}</span><span class="tiny dim">${fmtDate(rev.at)}</span></div>
          <div class="small" style="font-weight:650;margin-top:3px">${esc(rev.title)}</div>
          <div class="small muted mt4" style="line-height:1.6">${esc(rev.body)}</div>
          <div class="tiny dim mt4">${esc(rev.customer)} \xB7 ${esc(rev.city)} \xB7 <a href="#/job/${esc(rev.woId)}">${esc(rev.woId)}</a></div>
        </div>`).join("")}</div>` : '<div class="small muted">No customer reviews on this card yet. The first review appears here before the homeowner pays.</div>'}
        <div class="btn-row mt12"><a class="btn ghost sm" href="#/reviews">${icon("star")}Read every review</a></div>
      </div>

      <div class="grid g2 mb18">
        <div class="card">
          <div class="card-head"><h3>Season splits</h3><div class="right">${badge("Units installed", "viking")}</div></div>
          <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Period</th><th class="r">Units</th><th class="r">Jobs</th><th class="r">Units / job</th></tr></thead><tbody>
            ${[
        ["Today", st.dayUnits, st.jobsDay],
        ["Last 7 days", st.weekUnits, st.jobsWeek],
        ["Last 30 days", st.monthUnits, st.jobsMonth],
        ["Year to date", st.ytdUnits, st.ytdJobs],
        ["All time", st.totalUnits, st.jobsDone]
      ].map(([label, units, jobs]) => `<tr><td>${esc(label)}</td><td class="r num">${n2(units)}</td><td class="r num">${jobs ? n2(jobs) : "\u2014"}</td><td class="r num">${jobs ? n2(units / jobs) : "\u2014"}</td></tr>`).join("")}
          </tbody></table></div>
          <div class="tiny dim mt10">A bundle on a roof, a square of siding, a square foot of stone and a kilowatt of solar each count as one unit; the trade table below splits them out. Year to date counts dated units installed in this calendar year; all time counts every dated unit on file.</div>
        </div>

        <div class="card">
          <div class="card-head"><h3>By trade</h3><div class="right">${badge(`${st.byTrade.length} trades`, "muted")}</div></div>
          ${st.byTrade.length ? `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Trade</th><th class="r">Jobs</th><th class="r">Units</th><th class="r">Biggest</th><th class="r">Active</th></tr></thead><tbody>
            ${st.byTrade.map((t) => `<tr><td>${esc(t.label)}<div class="tiny dim">measured in ${esc(t.unit)}</div></td><td class="r num">${t.jobs}</td><td class="r num">${n2(t.units)}</td><td class="r num">${n2(t.biggest)}</td><td class="r num">${t.active}</td></tr>`).join("")}
          </tbody></table></div>` : `<div class="small muted">No work orders won yet.</div>`}
          <div class="tiny dim mt10">Jobs won at auction are counted from the moment they are awarded, not when they are completed.</div>
        </div>
      </div>

      <div class="grid g2 mb18">
        <div class="card">
          <div class="card-head"><h3>Personal bests</h3><div class="right">${badge("Career", "viking")}</div></div>
          <div class="col gap8">
            ${bests.map((b) => `<div class="between" style="border-bottom:1px solid rgba(255,255,255,.06);padding-bottom:6px">
              <div><div class="small" style="font-weight:600">${esc(b.label)}</div><div class="tiny dim">${esc(b.detail)}</div></div>
              <div class="num" style="font-weight:700">${esc(b.value)}</div>
            </div>`).join("")}
          </div>
        </div>

        <div class="card">
          <div class="card-head"><h3>Records held</h3><div class="right">${held.length ? badge(`${held.length} standing`, "tiger") : badge("None yet", "muted")}</div></div>
          ${held.length ? `<div class="col gap8">${held.map((r) => `<div class="between" style="border-bottom:1px solid rgba(255,255,255,.06);padding-bottom:6px">
            <div><div class="small" style="font-weight:600">${esc(r.label)}</div><div class="tiny dim">${r.trade ? `${esc(tradeName2(r.trade))} \xB7 ` : ""}${esc(r.detail || "")}</div></div>
            <div class="num" style="font-weight:700;color:var(--tiger)">${esc(r.display)}</div>
          </div>`).join("")}</div>` : `<div class="small muted">No platform records yet. The record book is on the <a href="#/contractors">partner cards</a> page.</div>`}
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h3>Recent work orders</h3><div class="right">${badge(`${st.jobsLive} won`, "muted")}</div></div>
        ${st.lastJobs.length ? `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Job</th><th>Trade</th><th>Address</th><th class="r">Units done</th><th>Status</th></tr></thead><tbody>
          ${st.lastJobs.map((w) => {
        const done = Object.values(w.installed || {}).reduce((x, v) => x + (Number(v) || 0), 0);
        return `<tr>
              <td><a href="#/job/${esc(w.id)}">${esc(w.id)}</a></td>
              <td>${esc(tradeName2(w.trade || "roofing"))}</td>
              <td class="small">${esc(w.address || "")}<div class="tiny dim">${esc(w.city || "")}</div></td>
              <td class="r num">${n2(done)} / ${n2(w.bundles)}</td>
              <td>${badge(["completed", "complete"].includes(w.status) ? "Complete" : ["progress", "in progress"].includes(w.status) ? "In progress" : w.status === "awarded" ? "Awarded" : w.status === "open" ? "Open" : w.status === "draft" ? "Draft" : w.status ? String(w.status).charAt(0).toUpperCase() + String(w.status).slice(1) : "Open", ["completed", "complete"].includes(w.status) ? "ok" : "viking")}</td>
            </tr>`;
      }).join("")}
        </tbody></table></div>` : `<div class="small muted">No work orders won yet.</div>`}
        <div class="tiny dim mt10">Units done counts every unit logged on the job in its trade unit. Anything to do with money earned stays off this card.</div>
      </div>`
    };
  }

