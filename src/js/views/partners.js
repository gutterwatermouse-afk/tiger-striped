  // files/js/views/partners.js
  var SPECIALTIES = {
    roofing: ["Architectural shingles", "Tear-offs", "Storm and hail repair", "Ice and water shield"],
    siding: ["Vinyl siding", "Soffit and fascia", "Insulated panels", "Repairs and replacements"],
    stone: ["Manufactured stone", "Ledgestone", "Fieldstone", "Exterior veneer"],
    solar: ["Solar PV", "Roof-mounted arrays", "Battery storage", "Service and monitoring"],
    hvac: ["Furnaces", "Heat pumps", "Air conditioning", "Ductwork and ventilation"],
    electrical: ["Service upgrades", "Panel changes", "Rough-in and finish", "Troubleshooting"],
    plumbing: ["Rough-in", "Fixtures", "Water lines", "Drain cleaning and repair"],
    steam: ["Steamfitting", "Hydronic heating", "Boilers", "Pipe fitting"],
    carpentry: ["Framing", "Decks and garages", "Finish carpentry", "Additions"],
    drywall: ["Board and taping", "Level 4 and 5 finish", "Texture", "Repairs"],
    welding: ["Structural steel", "Pressure pipe", "Aluminum and stainless", "CWB certified"],
    windows: ["Window replacement", "Doors", "Triple-pane glazing", "Capping and trim"],
    eavestrough: ["Seamless eavestrough", "Downspouts", "Soffit and fascia", "Leaf guards"],
    painting: ["Exterior painting", "Interior painting", "Prep and primer", "Lead-safe work"],
    insulation: ["Attic insulation", "Air sealing", "Blown-in insulation", "Ventilation"],
    concrete: ["Driveways", "Patios and walks", "Garage pads", "Repair and sealing"]
  };
  var mainPartners = () => (get().roofing?.contractors || []).filter(mainPartnerActive).sort((a, b) => String(a.mainPartner?.trade || "").localeCompare(String(b.mainPartner?.trade || "")) || (Number(b.rating) || 0) - (Number(a.rating) || 0) || String(a.company || "").localeCompare(String(b.company || "")));
  var mainCountForTrade = (trade, exceptId = "") => (get().roofing?.contractors || []).filter((c) => c.id !== exceptId && mainPartnerActive(c) && c.mainPartner?.trade === trade).length;
  var outsidePartners = () => (get().roofing?.outsidePartners || []).filter((p) => p && p.active).sort((a, b) => String(a.business || "").localeCompare(String(b.business || ""), "en", { sensitivity: "base" }));
  var outsidePartnerById = (id) => (get().roofing?.outsidePartners || []).find((p) => p.id === id) || null;
  var outsideStory = (p) => {
    if (String(p?.story || "").trim()) return String(p.story).trim();
    const category = String(p?.category || "local business").toLowerCase();
    return `${p.business || "This business"} is an outside-the-trades Tiger Striped partner in ${p.city || "Alberta"}. Their work as a ${category} sits alongside the sixteen trades, held to the same Tiger Striped standard: scouted before they join, monitored while they work with our customers, and featured across our advertising because they have earned the place.

Homeowners meet this partner through the same Tiger Striped office, with the same accountability and the same record. The work is not a side door into the trades \u2014 it is the same standard applied to the businesses that support a finished property.`;
  };
  var outsidePartnerCard = (p, { compact = false } = {}) => {
    const admin = get().role === "admin" && !get().auth?.signedOut;
    if (compact) {
      return `<a href="#/outside-partner/${esc(p.id)}" class="badge viking" style="text-decoration:none;white-space:nowrap">${icon("star")}${esc(p.business)} \xB7 ${esc(p.category || "Outside the trades")}</a>`;
    }
    return `<div class="card" style="display:flex;flex-direction:column;gap:12px">
    <div class="flex gap10" style="align-items:flex-start">
      <span class="avatar viking" style="width:46px;height:46px;font-size:18px;flex:none">${esc(initials(p.business || "Outside partner"))}</span>
      <div style="min-width:0;flex:1">
        <div class="flex gap8 wrap mb6">${badge("Outside the trades", "viking")}${p.category ? badge(p.category, "muted") : ""}</div>
        <a href="#/outside-partner/${esc(p.id)}" style="font-weight:700;font-size:19px;text-decoration:none">${esc(p.business)}</a>
        <div class="tiny dim">${esc(p.contact || "Business contact")} \xB7 ${esc(p.city || "Alberta")} \xB7 ${money(OUTSIDE_PARTNER_FEE)}/mo advertising</div>
        ${Number(p.reviews) > 0 ? `<div class="tiny" style="margin-top:4px">${icon("star")} Rated <b>${Number(p.rating || 0).toFixed(2)} \u2605</b> from ${numFmt(Number(p.reviews) || 0)} customer${Number(p.reviews) === 1 ? "" : "s"}</div>` : ""}
      </div>
    </div>
    <div class="small muted">${esc(p.headline || `${p.category || "Local business"} partner in ${p.city || "Alberta"}`)}</div>
    <div class="tiny dim">${icon("pin")} ${esc(p.serviceArea || `${p.city || "Alberta"} and surrounding area`)}</div>
    <div class="btn-row" style="margin-top:auto">
      <a class="btn primary sm" href="#/outside-partner/${esc(p.id)}">${icon("eye")}Open partner page</a>
      ${admin ? `<button class="btn ghost sm" type="button" data-action="outside-partner-edit" data-id="${esc(p.id)}">${icon("file")}Edit write-up</button><button class="btn ghost sm" type="button" data-action="outside-partner-remove" data-id="${esc(p.id)}">${icon("x")}Remove</button>` : ""}
    </div>
  </div>`;
  };
  var outsidePartnerWall = () => {
    const list2 = outsidePartners();
    if (!list2.length) return "";
    return `<div class="card mb18" id="outside-partners-wall">
    <div class="card-head"><h3>${icon("star")}Outside the trades partners</h3><div class="right">${badge(`${list2.length} partner${list2.length === 1 ? "" : "s"}`, "viking")}</div></div>
    <div class="small muted mb14">Businesses that sit outside the sixteen trades but work alongside them \u2014 suppliers, real estate, insurance, property management, equipment and other local services. They are scouted and held to the same Tiger Striped standard, and they appear across our advertising on the same ${money(OUTSIDE_PARTNER_FEE)} monthly advertising plan as a main partner.</div>
    <div class="grid g3">${list2.map((p) => outsidePartnerCard(p)).join("")}</div>
  </div>`;
  };
  var tradeFor = (c) => c?.mainPartner?.trade || c?.trade || "roofing";
  var specialtiesFor = (c) => {
    const custom = (c?.mainPartner?.specialties || []).filter(Boolean);
    return custom.length ? custom.slice(0, 6) : SPECIALTIES[tradeFor(c)] || [];
  };
  var pageStory = (c, st) => {
    const mp = c.mainPartner || {};
    if (String(mp.story || "").trim()) return String(mp.story).trim();
    const trade = tradeName2(tradeFor(c));
    const rating2 = Number(st?.rating || c.rating || 0).toFixed(2);
    const jobs = Number(st?.jobsDone || c.jobsDone || 0);
    const years = Number(mp.years);
    const yearsLine = Number.isFinite(years) && years > 0 ? ` ${c.name} has spent ${numFmt(years)} years in the trade and has completed ${numFmt(jobs)} jobs on the Tiger Striped record.` : ` ${c.name} has completed ${numFmt(jobs)} jobs on the Tiger Striped record.`;
    return `${c.company || c.name} is one of Tiger Striped's two main ${trade.toLowerCase()} partners in ${c.city || "Alberta"}.${yearsLine} Homeowners know the crew for showing up when they say they will, keeping a clean site and standing behind the work after the last nail is set.

Every Tiger Striped job is measured, priced and bid in the same system. ${c.company || c.name} works from those numbers, signs the safety plan every working day before the crew starts and files progress as the job moves. The result is a partner who can be held to the same standard on every roof, wall, panel or system \u2014 and a homeowner who knows exactly who is coming to the property.`;
  };
  var mainPartnerCard = (c, { compact = false } = {}) => {
    const st = contractorStats(c.id);
    const mp = c.mainPartner || {};
    const trade = tradeFor(c);
    const rating2 = Number(st?.rating || c.rating || 0).toFixed(2);
    const reviews = Number(st?.reviews || c.reviews || 0);
    if (compact) {
      return `<a href="#/main-partner/${esc(c.id)}" class="badge tiger" style="text-decoration:none;white-space:nowrap">${icon("star")}${esc(c.company || c.name)} \xB7 ${esc(tradeName2(trade))} \xB7 ${rating2}\u2605</a>`;
    }
    const admin = get().role === "admin" && !get().auth?.signedOut;
    return `<div class="card" style="display:flex;flex-direction:column;gap:12px">
    <div class="flex gap10" style="align-items:flex-start">
      <span class="avatar tiger" style="width:46px;height:46px;font-size:18px;flex:none">${esc(initials(c.name))}</span>
      <div style="min-width:0;flex:1">
        <div class="flex gap8 wrap mb6">${badge("Main partner", "tiger")}${badge(tradeName2(trade), "viking")}</div>
        <a href="#/main-partner/${esc(c.id)}" style="font-weight:700;font-size:19px;text-decoration:none">${esc(c.company || c.name)}</a>
        <div class="tiny dim">${esc(c.name)} \xB7 ${esc(c.city || "Alberta")} \xB7 ${money(MAIN_PARTNER_FEE)}/mo</div>
      </div>
      <div class="right" style="flex:none"><div class="num" style="font-weight:750;font-size:22px;color:var(--tiger)">${rating2}\u2605</div><div class="tiny dim">${numFmt(reviews)} reviews</div></div>
    </div>
    <div class="small muted">${esc(mp.headline || `${tradeName2(trade)} partner in ${c.city || "Alberta"}`)}</div>
    <div class="tiny dim">${icon("pin")} ${esc(mp.serviceArea || `${c.city || "Alberta"} and surrounding area`)} \xB7 ${icon("check")} ${numFmt(st?.jobsDone || c.jobsDone || 0)} jobs</div>
    <div class="btn-row" style="margin-top:auto">
      <a class="btn primary sm" href="#/main-partner/${esc(c.id)}">${icon("eye")}Open partner page</a>
      ${admin ? `<button class="btn ghost sm" type="button" data-action="main-partner-edit" data-id="${esc(c.id)}">${icon("file")}Edit write-up</button><button class="btn ghost sm" type="button" data-action="main-partner-revoke" data-id="${esc(c.id)}">${icon("x")}Revoke</button>` : ""}
    </div>
  </div>`;
  };
  var mainPartnerAdStrip = ({ compact = false } = {}) => {
    const list2 = mainPartners();
    const outside = outsidePartners();
    if (!list2.length && !outside.length) {
      return compact ? "" : `<div class="card mt18" id="main-partners-ad">
      <div class="card-head"><h3>${icon("star")}Tiger Striped Main Partners</h3>${badge("2 per trade", "tiger")}</div>
      <div class="small muted">The office has not appointed a main partner yet. Administrators appoint up to two per trade from the ${get().role === "admin" ? `<a href="#/partners">Partners portal</a>` : "Partners portal"}.</div>
    </div>`;
    }
    if (compact) {
      return `<div class="card" id="main-partners-ad" style="margin:10px 22px 0;padding:10px 14px;background:linear-gradient(135deg,rgba(255,138,31,.13),rgba(255,138,31,.02));border-color:rgba(255,138,31,.35)">
      <div class="between wrap" style="gap:10px">
        <div class="flex gap8 wrap" style="align-items:center"><span style="font-weight:700">${icon("star")} ${list2.length ? "Main Partners" : "Featured Partners"}</span>${list2.length ? badge(`${MAIN_PARTNERS_PER_TRADE} per trade`, "tiger") : badge("Outside the trades", "viking")}<span class="tiny dim">${list2.length ? `${money(MAIN_PARTNER_FEE)}/mo \xB7 featured across Tiger Striped` : "Businesses across Tiger Striped"}</span></div>
        <div class="flex gap8 wrap">${list2.slice(0, 4).map((c) => mainPartnerCard(c, { compact: true })).join("")}${outside.slice(0, 3).map((p) => outsidePartnerCard(p, { compact: true })).join("")}${list2.length + outside.length > 7 && !isSignedOut(get()) ? `<a class="tiny" href="#/partners">+${list2.length + outside.length - 7} more</a>` : ""}</div>
      </div>
    </div>`;
    }
    return `<div class="card mt18" id="main-partners-ad">
    <div class="card-head"><h3>${icon("star")}${list2.length ? "Tiger Striped Main Partners" : "Tiger Striped Featured Partners"}</h3><div class="right">${list2.length ? badge(`${MAIN_PARTNERS_PER_TRADE} per trade`, "tiger") : badge("Outside the trades", "viking")}<span class="tiny dim">${list2.length ? `${money(MAIN_PARTNER_FEE)}/mo \xB7 full partner page` : "Written partner pages"}</span></div></div>
    <div class="small muted mb14">${list2.length ? "Tiger Striped's main partners are the crews featured across our advertising. Each one is appointed by the office, held to the same rating standard, and has a written page on this site." : "Tiger Striped featured partners have a written page and a place across our advertising."}</div>
    ${list2.length ? `<div class="grid g3">${list2.map((c) => mainPartnerCard(c)).join("")}</div>` : ""}
    ${outside.length ? `<div class="between wrap mt18 mb8" style="gap:8px"><h4 style="margin:0">Outside the trades partners</h4><span class="tiny dim">Businesses outside the sixteen trades \xB7 written page and advertising placement</span></div><div class="grid g3">${outside.map((p) => outsidePartnerCard(p)).join("")}</div>` : ""}
  </div>`;
  };
  function partnersPortal() {
    const s2 = get();
    if (s2.role !== "admin") {
      return {
        title: "Partners portal",
        eyebrow: "Admin only",
        html: `<div class="page-head"><div><div class="flex gap8 mb6">${badge("Admin only", "tiger")}${badge("Partners portal", "viking")}</div><h1>Partners portal</h1><div class="lede">Only an administrator can appoint a main partner, edit the written page or revoke the placement.</div></div></div>
      <div class="card" style="max-width:640px"><div class="flex gap10 mb10"><span class="avatar tiger">${icon("lock")}</span><div><div style="font-weight:650">Restricted portal</div><div class="tiny dim">Main partner appointments are an owner decision.</div></div></div><p class="small muted">Switch to the administrator view to see the main-partner section and the listed-partner subscription list.</p><button class="btn primary mt14" type="button" data-action="switch-role" data-id="admin">${icon("shield")}Switch to admin view</button></div>`
      };
    }
    const r = s2.roofing;
    const mains = mainPartners();
    const outside = outsidePartners();
    const listed = (r.contractors || []).filter((c) => !mainPartnerActive(c));
    const billable = (c) => Boolean(c) && c.subscription !== "trial" && (!c.trial || (typeof seatIsPaid === "function" ? seatIsPaid(c) : true));
    const partnerFee = (c) => typeof partnerMonthlyFee === "function" ? partnerMonthlyFee(c) : (mainPartnerActive(c) ? MAIN_PARTNER_FEE : SUB_PER_SEAT);
    const mainRevenue = mains.filter(billable).reduce((n4, c) => n4 + partnerFee(c), 0);
    const listedRevenue = listed.filter(billable).reduce((n4, c) => n4 + partnerFee(c), 0);
    const outsideRevenue = outside.length * OUTSIDE_PARTNER_FEE;
    const salesTeamCount = (r.salesStaff || []).filter((x) => x && x.subscription !== "trial" && !x.trial).length;
    const salesRevenue = salesTeamCount ? (typeof salesSubscriptionFee === "function" ? salesSubscriptionFee(salesTeamCount) : salesTeamCount * SALES_SEAT) : 0;
    const totalRevenue = round2(mainRevenue + listedRevenue + outsideRevenue + salesRevenue);
    /* The office counts every partner it holds, so these counts are exact on a
       device that has read only a page of them. */
    const crewSums = typeof officeContractorSums === "function" ? officeContractorSums() : null;
    const officeMain = crewSums ? crewSums.main : mains.length;
    const officeListed = crewSums ? crewSums.listed : listed.length;
    const fullTrades = TRADE_IDS.filter((t) => mainCountForTrade(t) >= MAIN_PARTNERS_PER_TRADE);
    const openTrades = TRADE_IDS.filter((t) => mainCountForTrade(t) < MAIN_PARTNERS_PER_TRADE);
    return {
      title: "Partners portal",
      eyebrow: "Admin only",
      html: `
      <div class="page-head">
        <div>
          <div class="flex gap8 mb6">${badge("Admin only", "tiger")}${badge("Partners portal", "viking")}${badge(`${MAIN_PARTNERS_PER_TRADE} main partners per trade`, "tiger")}</div>
          <h1>Partners portal</h1>
          <div class="lede">Appoint up to ${MAIN_PARTNERS_PER_TRADE} main partners in each of the sixteen trades. A main partner gets a full written page and a place in every Tiger Striped advertising surface. The listed partners below keep their crew seat plan (1 seat ${money(SUB_PER_SEAT)} for up to 4 workers, 2 seats ${money(typeof PARTNER_TWO_SEAT_FEE === "number" ? PARTNER_TWO_SEAT_FEE : 800)} for up to 8 workers, or the 3+ seat package at ${money(typeof PARTNER_PACKAGE_FEE === "number" ? PARTNER_PACKAGE_FEE : 2500)} for 12+ workers) and their rating. Outside-the-trades partners carry the same ${money(OUTSIDE_PARTNER_FEE)} advertising fee as a main partner.</div>
        </div>
        <div class="actions">
          <button class="btn primary" type="button" data-action="main-partner-appoint">${icon("plus")}Appoint main partner</button>
          <button class="btn viking" type="button" data-action="outside-partner-add">${icon("plus")}Add outside business</button>
          <a class="btn ghost" href="#/subscriptions">${icon("bill")}Subscription revenue</a>
        </div>
      </div>

      <div class="grid g4 mb18">
        ${stat({ k: "Main partners", v: String(officeMain), s: `${openTrades.length} trade${openTrades.length === 1 ? "" : "s"} still open`, tone: "accent" })}
        ${stat({ k: "Listed partners", v: String(officeListed), s: `${money(listedRevenue)}/mo total` })}
        ${stat({ k: "Outside partners", v: String(outside.length), s: `${money(OUTSIDE_PARTNER_FEE)}/mo each` })}
        ${stat({ k: "Advertising + sales MRR", v: money(totalRevenue), s: "Main + listed + outside + sales" })}
      </div>

      <div class="card mb18" id="main-partners-section">
        <div class="card-head"><h3>${icon("star")}Main partners \u2014 ${money(MAIN_PARTNER_FEE)} a month</h3><div class="right">${badge(`${mains.length} appointed`, mains.length ? "tiger" : "muted")}${badge(`${MAIN_PARTNERS_PER_TRADE} per trade`, "viking")}</div></div>
        <div class="small muted mb14">These are the featured tier. Each one has a full page written up, appears in the advertising strip across the site, and is billed ${money(MAIN_PARTNER_FEE)} a month instead of the listed-partner fee. Click a card to open their page.</div>
        ${mains.length ? `<div class="grid g2">${mains.map((c) => mainPartnerCard(c)).join("")}</div>` : emptyState("No main partners appointed yet", "Use Appoint main partner to write up the first one. Two places are available in every trade.")}
      </div>

      <div class="card mb18" id="outside-partners-section">
        <div class="card-head"><h3>${icon("star")}Outside the trades partners \u2014 ${money(OUTSIDE_PARTNER_FEE)} a month</h3><div class="right">${badge(`${outside.length} partner${outside.length === 1 ? "" : "s"}`, "viking")}${badge("No trade cap", "muted")}</div></div>
        <div class="small muted mb14">Other businesses that are not one of the sixteen trades can be Tiger Striped partners too \u2014 suppliers, real estate, insurance, property management, equipment and local services. They get a written page and a place in Tiger Striped advertising without using a trade slot, billed ${money(OUTSIDE_PARTNER_FEE)} a month.</div>
        ${outside.length ? `<div class="grid g2">${outside.map((p) => outsidePartnerCard(p)).join("")}</div>` : emptyState("No outside the trades partners yet", "Use Add outside business to write up the first one. These partners can be added without filling a trade place.")}
      </div>

      <div class="card mb18">
        <div class="card-head"><h3>Main partner places by trade</h3><div class="right">${fullTrades.length ? badge(`${fullTrades.length} trade${fullTrades.length === 1 ? "" : "s"} full`, "warn") : badge("Places open", "ok")}</div></div>
        <div class="grid g4" style="gap:10px">
          ${TRADE_IDS.map((t) => {
        const used = mainCountForTrade(t);
        const full = used >= MAIN_PARTNERS_PER_TRADE;
        return `<div style="border:1px solid var(--line);border-radius:12px;padding:10px 12px;background:${full ? "rgba(255,138,31,.06)" : "transparent"}">
              <div class="between"><span style="font-weight:650">${esc(tradeName2(t))}</span>${badge(full ? "Full" : `${MAIN_PARTNERS_PER_TRADE - used} open`, full ? "warn" : "ok")}</div>
              <div class="tiny dim mt4">${used} of ${MAIN_PARTNERS_PER_TRADE} places filled</div>
            </div>`;
      }).join("")}
        </div>
      </div>

      <div class="card" id="listed-partners-section">
        <div class="card-head"><h3>Listed partners \u2014 crew seat plans</h3><div class="right">${badge(`${listed.length} listed`, "viking")}${badge(`${money(SUB_PER_SEAT)} / ${money(typeof PARTNER_TWO_SEAT_FEE === "number" ? PARTNER_TWO_SEAT_FEE : 800)} / ${money(typeof PARTNER_PACKAGE_FEE === "number" ? PARTNER_PACKAGE_FEE : 2500)}`, "muted")}</div></div>
        <div class="small muted mb14">Every contractor on a partner crew seat plan appears here with their rating. A listed partner can be appointed to the main tier from this list; the office writes the page and chooses the trade.</div>
        ${listed.length ? `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Partner</th><th>Trade</th><th class="r">Rating</th><th>City</th><th class="r">Plan</th><th></th></tr></thead><tbody>
          ${listed.map((c) => {
        const trade = tradeFor(c);
        const full = mainCountForTrade(trade) >= MAIN_PARTNERS_PER_TRADE;
        const rating2 = Number(contractorStats(c.id)?.rating || c.rating || 0).toFixed(2);
        return `<tr>
              <td><a href="#/contractor/${esc(c.id)}" style="font-weight:600">${esc(c.company || c.name)}</a><div class="tiny dim">${esc(c.name)} \xB7 ${esc(c.email || "")}</div></td>
              <td>${badge(tradeName2(trade), "muted")}</td>
              <td class="r num" style="font-weight:700;color:var(--tiger)">${rating2}\u2605</td>
              <td class="small">${esc(c.city || "Alberta")}</td>
              <td class="r num">${money(partnerFee(c))}/mo<div class="tiny dim">${esc(typeof partnerSeatPlanText === "function" ? partnerSeatPlanText(c) : seatCountForContractor(c) + " seats")}</div></td>
              <td class="r"><button class="btn xs ${full ? "ghost" : "primary"}" type="button" data-action="main-partner-appoint" data-id="${esc(c.id)}" ${full ? 'disabled title="Both places are filled in this trade"' : ""}>${icon("star")}${full ? "Trade full" : "Appoint"}</button></td>
            </tr>`;
      }).join("")}
        </tbody></table></div>` : emptyState("No listed partners yet", "A contractor appears here as soon as they are on a partner crew seat plan: 1 seat $400, 2 seats $800, or the 3+ seat package at $2,500.")}
        <div class="tiny dim mt10">A main partner is billed ${money(MAIN_PARTNER_FEE)} a month for the advertising appointment, separate from the crew seat plan. Listed partner crew seats are 1 seat ${money(SUB_PER_SEAT)} (up to 4 workers), 2 seats ${money(typeof PARTNER_TWO_SEAT_FEE === "number" ? PARTNER_TWO_SEAT_FEE : 800)} (up to 8 workers), or 3+ seats ${money(typeof PARTNER_PACKAGE_FEE === "number" ? PARTNER_PACKAGE_FEE : 2500)} (12+ workers and crews of 9 to 11).</div>
      </div>
    `
    };
  }
  var appointmentModal = (contractorId = "") => {
    const s2 = get();
    const contractors = s2.roofing.contractors || [];
    if (!contractors.length) {
      toast("No contractors yet", "Hire a contractor before appointing a main partner.", "warn");
      return;
    }
    const current = contractors.find((c) => c.id === contractorId) || contractors.find((c) => !mainPartnerActive(c));
    if (!current) {
      toast("Every contractor is already a main partner", "Revoke one first or add another contractor to the roster.", "warn");
      return;
    }
    const editing = mainPartnerActive(current);
    const mp = current.mainPartner || {};
    const trade = mp.trade || current.trade || "roofing";
    const contact = contractorContact(current);
    const options2 = contractors.map((c) => ({
      value: c.id,
      label: `${c.company || c.name} \xB7 ${c.name} \xB7 ${c.city || "Alberta"} \xB7 ${Number(c.rating || 0).toFixed(2)}\u2605${mainPartnerActive(c) ? " \xB7 already main" : ""}`,
      selected: c.id === current.id
    }));
    openModal({
      title: editing ? `Edit ${current.company || current.name}` : "Appoint a main partner",
      subtitle: `${MAIN_PARTNERS_PER_TRADE} main partners per trade \xB7 ${money(MAIN_PARTNER_FEE)} a month`,
      action: "main-partner-save",
      submitLabel: editing ? "Save main partner page" : "Appoint main partner",
      wide: true,
      body: `
      ${editing ? `<input type="hidden" id="mp-contractor-id" value="${esc(current.id)}"><div class="note">Editing the main-partner page for <b>${esc(current.company || current.name)}</b>. Their ${money(MAIN_PARTNER_FEE)} subscription stays in place.</div>` : field({ label: "Contractor", id: "mp-contractor-select", type: "select", options: options2 })}
      <div class="grid g2">
        ${field({ label: "Trade", id: "mp-trade", type: "select", options: TRADE_IDS.map((t) => ({ value: t, label: `${tradeName2(t)} \xB7 ${MAIN_PARTNERS_PER_TRADE - mainCountForTrade(t, editing ? current.id : "")} of ${MAIN_PARTNERS_PER_TRADE} places open`, selected: t === trade })) })}
        ${field({ label: "Years in the trade", id: "mp-years", type: "number", value: Number(mp.years) > 0 ? String(Number(mp.years)) : "", min: "0", max: "60", step: "1", placeholder: "Not recorded" })}
      </div>
      ${field({ label: "Headline for the page", id: "mp-headline", value: mp.headline || `${tradeName2(trade)} partner in ${current.city || "Alberta"}`, hint: "One line that sits under the company name." })}
      ${field({ label: "Full write-up", id: "mp-story", type: "textarea", rows: 7, value: mp.story || "", required: false, hint: "Leave blank and Tiger Striped writes the page from the contractor record, rating and trade." })}
      <div class="grid g2">
        ${field({ label: "Service area", id: "mp-service", value: mp.serviceArea || `${current.city || "Alberta"} and surrounding area` })}
        ${field({ label: "Specialties", id: "mp-specialties", value: (mp.specialties || SPECIALTIES[trade] || []).join(", "), hint: "Comma separated. These appear as badges on the page." })}
      </div>
      <div class="grid g2">
        ${field({ label: "Public phone", id: "mp-phone", value: mp.phone || contact.phone || "", required: false })}
        ${field({ label: "Public email", id: "mp-email", type: "email", value: mp.email || contact.email || "", required: false })}
      </div>
      <div class="note">Main partners are shown on the welcome page, all sixteen trade portals, the customer portal and the partner-card wall. The page is public and is written as Tiger Striped advertising.</div>
    `
    });
  };
  var outsideWebHref = (url) => {
    const u2 = String(url || "").trim();
    if (!u2) return "";
    return /^https?:\/\//i.test(u2) ? u2 : `https://${u2}`;
  };
  var outsidePartnerModal = (id = "") => {
    const existing = id ? outsidePartnerById(id) : null;
    const p = existing || {};
    const editing = Boolean(existing);
    openModal({
      title: editing ? `Edit ${p.business || "outside partner"}` : "Add an outside the trades partner",
      subtitle: "Businesses outside the sixteen trades \xB7 written page and advertising",
      action: "outside-partner-save",
      submitLabel: editing ? "Save partner page" : "Add outside partner",
      wide: true,
      body: `
      ${editing ? `<input type="hidden" id="op-id" value="${esc(p.id)}">` : ""}
      <div class="grid g2">
        ${field({ label: "Business name", id: "op-business", value: p.business || "", placeholder: "e.g. Bow Valley Property Group" })}
        ${field({ label: "Contact name", id: "op-contact", value: p.contact || "", placeholder: "Who the office calls" })}
      </div>
      <div class="grid g2">
        ${field({ label: "Business type", id: "op-category", value: p.category || "", placeholder: "Real estate, insurance, supplier, property management\u2026", hint: "This is not a trade. Describe what the business does." })}
        ${field({ label: "Home city", id: "op-city", value: p.city || "Calgary" })}
      </div>
      ${field({ label: "Headline for the page", id: "op-headline", value: p.headline || "", placeholder: "One line that explains why this partner matters" })}
      ${field({ label: "Full write-up", id: "op-story", type: "textarea", rows: 7, value: p.story || "", required: false, hint: "Leave blank and Tiger Striped writes the page from the business record." })}
      <div class="grid g2">
        ${field({ label: "Service area", id: "op-service", value: p.serviceArea || `${p.city || "Calgary"} and surrounding area` })}
        ${field({ label: "What they offer", id: "op-specialties", value: (p.specialties || []).join(", "), required: false, hint: "Comma separated. These appear as badges on the page." })}
      </div>
      <div class="grid g2">
        ${field({ label: "Public phone", id: "op-phone", value: p.phone || "", required: false })}
        ${field({ label: "Public email", id: "op-email", type: "email", value: p.email || "", required: false })}
      </div>
      ${field({ label: "Website", id: "op-website", type: "text", value: p.website || "", required: false, placeholder: "business.ca", hint: "Optional. Shown on their partner page." })}
      <div class="note">Outside the trades partners get a written public page and a place in Tiger Striped advertising for ${money(OUTSIDE_PARTNER_FEE)} a month \u2014 the same advertising fee as a main partner. They do not use one of the two main-partner places in a trade.</div>
    `
    });
  };
  var handlers10 = {
    "outside-partner-add": () => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admin only", "Only an administrator can add an outside the trades partner.", "warn");
      outsidePartnerModal();
    },
    "outside-partner-edit": (id) => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admin only", "Only an administrator can edit an outside partner page.", "warn");
      if (!outsidePartnerById(id)) return toast("Not found", "That outside partner could not be found.", "warn");
      outsidePartnerModal(id);
    },
    "outside-partner-save": () => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admin only", "Only an administrator can add an outside partner.", "warn");
      const business = val("op-business").trim();
      const contact = val("op-contact").trim();
      const category = val("op-category").trim();
      const city = val("op-city").trim() || "Calgary";
      const headline2 = val("op-headline").trim();
      if (!business) return toast("Business name required", "Enter the business name.", "warn");
      if (!contact) return toast("Contact required", "Enter the person the office calls.", "warn");
      if (!category) return toast("Business type required", "Say what kind of business this is.", "warn");
      if (!headline2) return toast("Headline required", "Write one line for the top of their page.", "warn");
      const email = val("op-email").trim();
      if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast("Check the email", "Enter a valid public email or leave it blank.", "warn");
      const id = val("op-id").trim();
      s2.roofing.outsidePartners = s2.roofing.outsidePartners || [];
      const prior = id ? s2.roofing.outsidePartners.find((p) => p.id === id) : null;
      const record = {
        ...prior || {},
        id: prior?.id || uid("OP"),
        active: true,
        business,
        contact,
        category,
        city,
        serviceArea: val("op-service").trim() || `${city} and surrounding area`,
        headline: headline2,
        story: val("op-story").trim(),
        specialties: val("op-specialties").split(",").map((x) => x.trim()).filter(Boolean).slice(0, 10),
        phone: val("op-phone").trim(),
        email,
        website: val("op-website").trim(),
        monthlyFee: OUTSIDE_PARTNER_FEE,
        subscription: "active",
        appointedAt: prior?.appointedAt || (/* @__PURE__ */ new Date()).toISOString(),
        appointedBy: prior?.appointedBy || currentPersona().name || "Administrator",
        updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
        removedAt: null
      };
      if (prior) s2.roofing.outsidePartners = s2.roofing.outsidePartners.map((p) => p.id === record.id ? record : p);
      else s2.roofing.outsidePartners.unshift(record);
      syncSubscriptionTotals(s2);
      addAudit({ action: prior ? "Outside the trades partner updated" : "Outside the trades partner added", subject: record.id, outcome: `${business} \xB7 ${category} \xB7 ${city} \xB7 ${money(OUTSIDE_PARTNER_FEE)}/mo advertising \xB7 page published` });
      addAlert({ tone: "viking", title: prior ? "Outside partner page updated" : "Outside the trades partner added", body: `${business} \xB7 ${category} is now part of Tiger Striped advertising.`, icon: "star", link: `#/outside-partner/${record.id}` });
      save();
      closeModal();
      toast(prior ? "Outside partner updated" : "Outside partner added", `${business} \xB7 ${category} \xB7 page live`, "ok");
      location.hash = `#/outside-partner/${record.id}`;
    },
    "outside-partner-remove": (id) => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admin only", "Only an administrator can remove an outside partner.", "warn");
      const p = outsidePartnerById(id);
      if (!p) return toast("Not found", "That outside partner could not be found.", "warn");
      openModal({
        title: "Remove outside partner",
        subtitle: `${p.business} \xB7 ${p.category || "Outside the trades"}`,
        action: "outside-partner-remove-confirm",
        submitLabel: "Remove partner",
        danger: true,
        body: `<input type="hidden" id="op-remove-id" value="${esc(p.id)}"><div class="note">This takes ${esc(p.business)} out of the outside-the-trades section, the advertising strip and the partner cards. Their public page stops opening. The partner record stays in the audit trail.</div>`
      });
    },
    "outside-partner-remove-confirm": () => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admin only", "Only an administrator can remove an outside partner.", "warn");
      const id = val("op-remove-id").trim();
      const p = (s2.roofing.outsidePartners || []).find((x) => x.id === id);
      if (!p) return toast("Not found", "That outside partner could not be found.", "warn");
      p.active = false;
      p.removedAt = (/* @__PURE__ */ new Date()).toISOString();
      p.subscription = "cancelled";
      syncSubscriptionTotals(s2);
      addAudit({ action: "Outside the trades partner removed", subject: p.id, outcome: `${p.business} \xB7 ${p.category || "Outside the trades"} \xB7 page removed from advertising \xB7 ${money(OUTSIDE_PARTNER_FEE)}/mo subscription cancelled` });
      addAlert({ tone: "warn", title: "Outside partner removed", body: `${p.business} was removed from Tiger Striped advertising.`, icon: "x", link: "#/partners" });
      save();
      closeModal();
      toast("Outside partner removed", `${p.business} is no longer shown on the site.`, "tiger");
      location.hash = "#/partners";
    },
    "outside-partner-open-portal": () => toast("Outside partner", "This is a business listing, not a contractor portal. The office manages the page from the Partners portal.", "info"),
    "main-partner-appoint": (id) => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admin only", "Only an administrator can appoint a main partner.", "warn");
      appointmentModal(id || "");
    },
    "main-partner-edit": (id) => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admin only", "Only an administrator can edit a main partner page.", "warn");
      appointmentModal(id || "");
    },
    "main-partner-save": () => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admin only", "Only an administrator can appoint a main partner.", "warn");
      const select = document.getElementById("mp-contractor-select");
      const contractorId = String(select?.value || document.getElementById("mp-contractor-id")?.value || "").trim();
      const c = (s2.roofing.contractors || []).find((x) => x.id === contractorId);
      if (!c) return toast("Choose a contractor", "That contractor is not on the roster.", "warn");
      const trade = String(document.getElementById("mp-trade")?.value || "").trim();
      if (!TRADE_IDS.includes(trade)) return toast("Choose a trade", "Pick one of the sixteen trades for this main partner.", "warn");
      const already = mainPartnerActive(c) && c.mainPartner?.trade === trade;
      if (!already && mainCountForTrade(trade, c.id) >= MAIN_PARTNERS_PER_TRADE) {
        return toast("That trade is full", `${tradeName2(trade)} already has ${MAIN_PARTNERS_PER_TRADE} main partners. Revoke one first.`, "warn");
      }
      const prior = c.mainPartner || {};
      const specialties = String(document.getElementById("mp-specialties")?.value || "").split(",").map((x) => x.trim()).filter(Boolean).slice(0, 8);
      c.mainPartner = {
        ...prior,
        active: true,
        trade,
        headline: String(document.getElementById("mp-headline")?.value || "").trim() || `${tradeName2(trade)} partner in ${c.city || "Alberta"}`,
        story: String(document.getElementById("mp-story")?.value || "").trim(),
        serviceArea: String(document.getElementById("mp-service")?.value || "").trim() || `${c.city || "Alberta"} and surrounding area`,
        phone: String(document.getElementById("mp-phone")?.value || "").trim(),
        email: String(document.getElementById("mp-email")?.value || "").trim(),
        years: Math.max(0, Number(document.getElementById("mp-years")?.value) || 0),
        specialties,
        appointedAt: prior.appointedAt || (/* @__PURE__ */ new Date()).toISOString(),
        appointedBy: prior.appointedBy || currentPersona().name || "Administrator",
        updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
        revokedAt: null
      };
      syncSubscriptionTotals(s2);
      addAudit({ action: "Main partner appointed", subject: c.id, outcome: `${c.company || c.name} \xB7 ${tradeName2(trade)} \xB7 ${money(MAIN_PARTNER_FEE)}/mo \xB7 page published` });
      addAlert({ tone: "viking", title: "Main partner appointed", body: `${c.company || c.name} is now a Tiger Striped main ${tradeName2(trade)} partner at ${money(MAIN_PARTNER_FEE)} a month. Their page is live.`, icon: "star", link: `#/main-partner/${c.id}` });
      save();
      closeModal();
      toast("Main partner appointed", `${c.company || c.name} \xB7 ${tradeName2(trade)} \xB7 ${money(MAIN_PARTNER_FEE)}/mo`, "ok");
      location.hash = `#/main-partner/${c.id}`;
    },
    "main-partner-revoke": (id) => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admin only", "Only an administrator can revoke a main partner.", "warn");
      const c = contractorById(id);
      if (!c || !mainPartnerActive(c)) return toast("Not found", "That main partner could not be found.", "warn");
      openModal({
        title: "Revoke main partner",
        subtitle: `${c.company || c.name} \xB7 ${tradeName2(tradeFor(c))}`,
        action: "main-partner-revoke-confirm",
        submitLabel: "Revoke main partner",
        danger: true,
        body: `<input type="hidden" id="mp-revoke-id" value="${esc(c.id)}"><div class="note">This removes ${esc(c.company || c.name)} from the main-partner section and the advertising strip. Their public page stops opening for the public. Their listed-partner crew seat plan resumes (1 seat ${money(SUB_PER_SEAT)} for up to 4 workers, 2 seats ${money(typeof PARTNER_TWO_SEAT_FEE === "number" ? PARTNER_TWO_SEAT_FEE : 800)} for up to 8 workers, or the 3+ seat package at ${money(typeof PARTNER_PACKAGE_FEE === "number" ? PARTNER_PACKAGE_FEE : 2500)} for 12+ workers) and the ${tradeName2(tradeFor(c))} place opens for another contractor.</div>`
      });
    },
    "main-partner-revoke-confirm": () => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admin only", "Only an administrator can revoke a main partner.", "warn");
      const c = contractorById(document.getElementById("mp-revoke-id")?.value || "");
      if (!c || !c.mainPartner) return toast("Not found", "That main partner could not be found.", "warn");
      c.mainPartner = { ...c.mainPartner, active: false, revokedAt: (/* @__PURE__ */ new Date()).toISOString() };
      syncSubscriptionTotals(s2);
      addAudit({ action: "Main partner revoked", subject: c.id, outcome: `${c.company || c.name} \xB7 ${tradeName2(tradeFor(c))} \xB7 page removed from advertising` });
      addAlert({ tone: "warn", title: "Main partner revoked", body: `${c.company || c.name} was removed from the main-partner section. The place is open.`, icon: "x", link: "#/partners" });
      save();
      closeModal();
      toast("Main partner revoked", `${c.company || c.name} is back on the listed-partner plan.`, "tiger");
      location.hash = "#/partners";
    },
    "main-partner-open-portal": (id) => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admin only", "Only an administrator can open another partner portal.", "warn");
      const c = contractorById(id);
      if (!c) return toast("Not found", "That contractor could not be found.", "warn");
      const res = startAdminView({ role: "contractor", email: c.email, name: c.name, company: c.company, refId: c.id });
      if (!res.ok) return toast("Could not open portal", res.reason === "already-viewing" ? "Return to admin first." : "That contractor has no login email.", "warn");
      location.hash = "#/roofing";
    }
  };
  function mainPartnerPage(param) {
    const id = String(param || "").split("/")[0];
    const c = contractorById(id);
    if (!c || !mainPartnerActive(c)) {
      return {
        title: "Main partner",
        eyebrow: "Tiger Striped",
        html: `<div class="page-head"><div><div class="flex gap8 mb6">${badge("Main partner", "tiger")}${badge("Tiger Striped", "viking")}</div><h1>Main partner not found</h1><div class="lede">This main-partner page is not published right now.</div></div><div class="actions">${get().role === "customer" || isSignedOut(get()) ? "" : `<a class="btn ghost" href="#/contractors">${icon("users")}Partner cards</a>`}<a class="btn primary" href="#/contractor-apply">${icon("plus")}Become a partner</a></div></div>`
      };
    }
    const mp = c.mainPartner;
    const st = contractorStats(c.id);
    const reviews = reviewsForContractor(c.id, 4);
    const contact = contractorContact(c);
    const trade = tradeFor(c);
    const rating2 = Number(st?.rating || c.rating || 0).toFixed(2);
    const reviewCount = Number(st?.reviews || c.reviews || 0);
    const jobs = Number(st?.jobsDone || c.jobsDone || 0);
    const story = pageStory(c, st);
    const specialties = specialtiesFor(c);
    const phone = mp.phone || contact.phone;
    const email = mp.email || contact.email;
    const admin = get().role === "admin" && !get().auth?.signedOut;
    return {
      title: `${c.company || c.name} \xB7 main partner`,
      eyebrow: "Tiger Striped Main Partner",
      html: `
      <div class="page-head">
        <div>
          <div class="flex gap8 mb6">${badge("Main partner", "tiger")}${badge(tradeName2(trade), "viking")}${badge(`${MAIN_PARTNERS_PER_TRADE} per trade`, "muted")}</div>
          <h1>${esc(c.company || c.name)}</h1>
          <div class="lede">${esc(mp.headline || `${tradeName2(trade)} partner in ${c.city || "Alberta"}`)}</div>
          <div class="tiny dim mt8">${icon("pin")} ${esc(mp.serviceArea || `${c.city || "Alberta"} and surrounding area`)} \xB7 ${icon("star")} ${rating2}\u2605 from ${numFmt(reviewCount)} customer reviews \xB7 ${numFmt(jobs)} jobs</div>
        </div>
        <div class="actions">
          ${phone ? `<a class="btn primary" href="tel:${esc(String(phone).replace(/[^0-9+]/g, ""))}">${icon("phone")}Call ${esc(phone)}</a>` : ""}
          ${email ? `<a class="btn ghost" href="mailto:${esc(email)}">${icon("mail")}Email</a>` : ""}
          <a class="btn ghost" href="#/contractor/${esc(c.id)}">${icon("chart")}Full partner record</a>
          ${admin ? `<a class="btn ghost" href="#/partners">${icon("star")}Partners portal</a><button class="btn ghost" type="button" data-action="main-partner-open-portal" data-id="${esc(c.id)}">${icon("eye")}Open their portal</button>` : ""}
        </div>
      </div>

      <div class="ts-hero" style="margin-bottom:18px">
        <div class="ts-fur" aria-hidden="true"></div>
        <div class="ts-hero-body">
          <span class="ts-eyebrow"><span class="ts-dot"></span>Featured main partner \xB7 ${esc(tradeName2(trade))}</span>
          <h1 class="ts-title">${esc(c.company || c.name)}<span class="ts-slash">/</span>${esc(c.city || "Alberta")}</h1>
          <p class="ts-lede ts-lede-strong">${esc(mp.headline || `${tradeName2(trade)} partner in ${c.city || "Alberta"}`)}</p>
          <p class="ts-lede">${esc(story.split("\n")[0])}</p>
          <div class="ts-stats">
            <div><span class="ts-num">${rating2}</span><span class="ts-cap">customer rating</span></div>
            <div><span class="ts-num">${numFmt(reviewCount)}</span><span class="ts-cap">reviews</span></div>
            <div><span class="ts-num">${numFmt(jobs)}</span><span class="ts-cap">jobs on record</span></div>
            ${Number(mp.years) > 0 ? `<div><span class="ts-num">${esc(String(Number(mp.years)))}</span><span class="ts-cap">years in the trade</span></div>` : ""}
          </div>
        </div>
      </div>

      <div class="grid g-2-1 mb18">
        <div class="card">
          <div class="card-head"><h3>${icon("user")}Meet your main partner</h3><div class="right">${badge("Written by Tiger Striped", "tiger")}</div></div>
          <div class="small muted" style="line-height:1.75;white-space:pre-line">${esc(story)}</div>
        </div>
        <div class="card">
          <div class="card-head"><h3>At a glance</h3>${badge("Main partner", "tiger")}</div>
          ${`<div class="kv"><span class="k">Trade</span><span class="v">${esc(tradeName2(trade))}</span></div>`}
          ${`<div class="kv"><span class="k">Service area</span><span class="v">${esc(mp.serviceArea || c.city || "Alberta")}</span></div>`}
          ${`<div class="kv"><span class="k">Rating</span><span class="v">${rating2} \u2605 \xB7 ${numFmt(reviewCount)} reviews</span></div>`}
          ${`<div class="kv"><span class="k">Partner plan</span><span class="v">${money(MAIN_PARTNER_FEE)}/mo</span></div>`}
          ${`<div class="kv"><span class="k">Appointed</span><span class="v">${mp.appointedAt ? fmtDate(mp.appointedAt) : "\u2014"}</span></div>`}
          ${phone ? `<div class="kv"><span class="k">Phone</span><span class="v">${esc(phone)}</span></div>` : ""}
          ${email ? `<div class="kv"><span class="k">Email</span><span class="v">${esc(email)}</span></div>` : ""}
          <div class="note mt14">Main partners are independent Tiger Striped subcontractors, not employees. Their page appears across Tiger Striped advertising and their work is covered by the 30-year workmanship warranty.</div>
        </div>
      </div>

      <div class="grid g2 mb18">
        <div class="card">
          <div class="card-head"><h3>${icon("check")}What they do</h3>${badge(tradeName2(trade), "viking")}</div>
          <div class="flex gap8 wrap">${specialties.map((x) => `<span class="badge muted">${esc(x)}</span>`).join("")}</div>
          <div class="small muted mt14">Measured in ${esc(tradeUnits(trade))} on Tiger Striped jobs. Every bid is sealed, every job needs a safety sign-off every working day and every change is recorded in the job file.</div>
        </div>
        <div class="card">
          <div class="card-head"><h3>${icon("shield")}The Tiger Striped standard</h3>${badge("30-year warranty", "tiger")}</div>
          <div class="col gap8 small muted">
            <div>\u2022 Measured, priced and bid in the same system as every other Tiger Striped job.</div>
            <div>\u2022 Safety plan signed every working day before the crew starts; progress and photos filed as the job moves.</div>
            <div>\u2022 Customer rating above 3.9 stars to stay on the roster.</div>
            <div>\u2022 30-year workmanship warranty behind the finished work.</div>
          </div>
        </div>
      </div>

      <div class="card mb18">
        <div class="card-head"><h3>${icon("star")}What homeowners said</h3><div class="right">${badge(`${numFmt(reviewCount)} on record`, "tiger")}</div></div>
        ${reviews.length ? `<div class="grid g2">${reviews.map((rev) => `<div style="border-left:2px solid var(--tiger);padding-left:12px">
          <div class="between wrap" style="gap:8px"><span style="color:var(--tiger);font-size:17px">${"\u2605".repeat(rev.stars)}${"\u2606".repeat(5 - rev.stars)}</span><span class="tiny dim">${fmtDate(rev.at)}</span></div>
          <div class="small" style="font-weight:650;margin-top:3px">${esc(rev.title)}</div>
          <div class="small muted mt4" style="line-height:1.6">${esc(rev.body)}</div>
          <div class="tiny dim mt4">${esc(rev.customer)} \xB7 ${esc(rev.city)}</div>
        </div>`).join("")}</div>` : `<div class="small muted">No individual reviews are shown here yet. The full review history is on the partner record.</div>`}
      </div>

      <div class="card">
        <div class="card-head"><h3>${icon("star")}Featured across Tiger Striped</h3>${badge("Main partner advertising", "tiger")}</div>
        <div class="small muted">This page is part of the Tiger Striped advertising program. ${esc(c.company || c.name)} is featured on the welcome page, every trade portal, the customer portal and the partner-card wall \u2014 two main partners per trade, appointed by the office.</div>
        <div class="btn-row mt14"><a class="btn primary" href="#/quote">${icon("send")}Request a quote</a>${get().role === "customer" || isSignedOut(get()) ? "" : `<a class="btn ghost" href="#/contractors">${icon("users")}See all partner cards</a>`}${phone ? `<a class="btn ghost" href="tel:${esc(String(phone).replace(/[^0-9+]/g, ""))}">${icon("phone")}Call ${esc(phone)}</a>` : ""}</div>
      </div>
    `
    };
  }
  function outsidePartnerPage(param) {
    const id = String(param || "").split("/")[0];
    const p = outsidePartnerById(id);
    if (!p || !p.active) {
      return {
        title: "Outside the trades partner",
        eyebrow: "Tiger Striped",
        html: `<div class="page-head"><div><div class="flex gap8 mb6">${badge("Outside the trades", "viking")}${badge("Tiger Striped", "tiger")}</div><h1>Outside partner not found</h1><div class="lede">This partner page is not published right now.</div></div><div class="actions">${get().role === "customer" || isSignedOut(get()) ? "" : `<a class="btn ghost" href="#/contractors">${icon("users")}Partner cards</a>`}<a class="btn primary" href="#/quote">${icon("send")}Request a quote</a></div></div>`
      };
    }
    const story = outsideStory(p);
    const specialties = (p.specialties || []).filter(Boolean).slice(0, 10);
    const admin = get().role === "admin" && !get().auth?.signedOut;
    const website = p.website ? outsideWebHref(p.website) : "";
    const tel = p.phone ? String(p.phone).replace(/[^0-9+]/g, "") : "";
    return {
      title: `${p.business} \xB7 outside the trades partner`,
      eyebrow: "Outside the trades partner",
      html: `
      <div class="page-head">
        <div>
          <div class="flex gap8 mb6">${badge("Outside the trades", "viking")}${p.category ? badge(p.category, "muted") : ""}${badge("Tiger Striped partner", "tiger")}</div>
          <h1>${esc(p.business)}</h1>
          <div class="lede">${esc(p.headline || `${p.category || "Local business"} partner in ${p.city || "Alberta"}`)}</div>
          <div class="tiny dim mt8">${icon("pin")} ${esc(p.serviceArea || `${p.city || "Alberta"} and surrounding area`)}${p.contact ? ` \xB7 ${icon("user")} ${esc(p.contact)}` : ""}</div>
        </div>
        <div class="actions">
          ${tel ? `<a class="btn primary" href="tel:${esc(tel)}">${icon("phone")}Call ${esc(p.phone)}</a>` : ""}
          ${p.email ? `<a class="btn ghost" href="mailto:${esc(p.email)}">${icon("mail")}Email</a>` : ""}
          ${website ? `<a class="btn ghost" href="${esc(website)}" target="_blank" rel="noopener">${icon("send")}Website</a>` : ""}
          ${get().role === "customer" || isSignedOut(get()) ? "" : `<a class="btn ghost" href="#/contractors">${icon("users")}Partner cards</a>`}
          ${admin ? `<a class="btn ghost" href="#/partners">${icon("star")}Partners portal</a><button class="btn ghost" type="button" data-action="outside-partner-edit" data-id="${esc(p.id)}">${icon("file")}Edit write-up</button><button class="btn ghost" type="button" data-action="outside-partner-remove" data-id="${esc(p.id)}">${icon("x")}Remove</button>` : ""}
        </div>
      </div>

      <div class="ts-hero" style="margin-bottom:18px">
        <div class="ts-fur" aria-hidden="true"></div>
        <div class="ts-hero-body">
          <span class="ts-eyebrow"><span class="ts-dot"></span>Featured outside the trades \xB7 ${esc(p.category || "Tiger Striped partner")}</span>
          <h1 class="ts-title">${esc(p.business)}<span class="ts-slash">/</span>${esc(p.city || "Alberta")}</h1>
          <p class="ts-lede ts-lede-strong">${esc(p.headline || `${p.category || "Local business"} partner in ${p.city || "Alberta"}`)}</p>
          <p class="ts-lede">${esc(story.split("\n")[0])}</p>
        </div>
      </div>

      <div class="grid g-2-1 mb18">
        <div class="card">
          <div class="card-head"><h3>${icon("user")}Meet your outside the trades partner</h3><div class="right">${badge("Written by Tiger Striped", "tiger")}</div></div>
          <div class="small muted" style="line-height:1.75;white-space:pre-line">${esc(story)}</div>
        </div>
        <div class="card">
          <div class="card-head"><h3>At a glance</h3>${badge("Outside the trades", "viking")}</div>
          <div class="kv"><span class="k">Business type</span><span class="v">${esc(p.category || "Local business")}</span></div>
          <div class="kv"><span class="k">Home base</span><span class="v">${esc(p.city || "Alberta")}, AB</span></div>
          <div class="kv"><span class="k">Service area</span><span class="v">${esc(p.serviceArea || `${p.city || "Alberta"} and surrounding area`)}</span></div>
          ${p.contact ? `<div class="kv"><span class="k">Contact</span><span class="v">${esc(p.contact)}</span></div>` : ""}
          ${p.phone ? `<div class="kv"><span class="k">Phone</span><span class="v">${esc(p.phone)}</span></div>` : ""}
          ${p.email ? `<div class="kv"><span class="k">Email</span><span class="v">${esc(p.email)}</span></div>` : ""}
          ${website ? `<div class="kv"><span class="k">Website</span><span class="v">${esc(p.website)}</span></div>` : ""}
          ${p.appointedAt ? `<div class="kv"><span class="k">Partner since</span><span class="v">${fmtDate(p.appointedAt)}</span></div>` : ""}
          <div class="kv"><span class="k">Advertising plan</span><span class="v">${money(OUTSIDE_PARTNER_FEE)} / month</span></div>
          <div class="note mt14">Outside the trades partners are independent businesses, not Tiger Striped employees and not one of the sixteen trade contractors. Tiger Striped scouted them, monitors the relationship and holds them to the same partner standard.</div>
        </div>
      </div>

      <div class="grid g2 mb18">
        <div class="card">
          <div class="card-head"><h3>${icon("check")}What they offer</h3>${p.category ? badge(p.category, "viking") : ""}</div>
          ${specialties.length ? `<div class="flex gap8 wrap">${specialties.map((x) => `<span class="badge muted">${esc(x)}</span>`).join("")}</div>` : `<div class="small muted">This partner works alongside the trades to support a finished property. Ask the Tiger Striped office for the full scope of their services.</div>`}
        </div>
        <div class="card">
          <div class="card-head"><h3>${icon("shield")}The Tiger Striped standard</h3>${badge("Same standard", "tiger")}</div>
          <div class="col gap8 small muted">
            <div>\u2022 Scouted and checked before they join the partner list.</div>
            <div>\u2022 Monitored to the same standard as the trade crews.</div>
            <div>\u2022 Featured in Tiger Striped advertising because they earned the place.</div>
            <div>\u2022 One office, one record and one standard for the homeowner.</div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h3>${icon("star")}Featured across Tiger Striped</h3>${badge("Outside the trades advertising", "viking")}</div>
        <div class="small muted">This page is part of the Tiger Striped advertising program. ${esc(p.business)} appears on the welcome page, the trade portals, the customer portal and the partner-card wall \u2014 alongside the main partners, without taking a place in any trade, on the same ${money(OUTSIDE_PARTNER_FEE)} monthly advertising plan.</div>
        <div class="btn-row mt14"><a class="btn primary" href="#/quote">${icon("send")}Request a quote</a>${get().role === "customer" || isSignedOut(get()) ? "" : `<a class="btn ghost" href="#/contractors">${icon("users")}See all partner cards</a>`}${tel ? `<a class="btn ghost" href="tel:${esc(tel)}">${icon("phone")}Call ${esc(p.phone)}</a>` : ""}</div>
      </div>
    `
    };
  }

