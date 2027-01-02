// files/js/views/market.js
/* Tiger Market — the crew's own auction board. Workers, partners, customers and
   the sales desk sell personal tools and gear to each other. Every listing is a
   live auction: the highest dollar wins, bids are unlimited, and each bid is
   paid with XP, Super XP, a super token or money by Interac e-Transfer or
   Stripe card. Tiger Striped records the sale and takes 5% of it; the buyer and
   the seller settle the item money between themselves. */
/* The Super XP upgrade needs the regular XP spend, so the two boxes stay in step:
   ticking the upgrade ticks the base box, and clearing the base box clears it. */
document.addEventListener("change", (e) => {
  const id = e.target && e.target.id;
  if (id === "mk-use-xp-super" && e.target.checked) {
    const base = document.getElementById("mk-use-xp");
    if (base) base.checked = true;
  }
  if (id === "mk-use-xp" && !e.target.checked) {
    const sup = document.getElementById("mk-use-xp-super");
    if (sup) sup.checked = false;
  }
  if (String(id || "").startsWith("mk-bid-tier-")) {
    const tier = marketBidTier(e.target.value);
    const box = document.getElementById("mk-bid-choice");
    if (tier && box) box.innerHTML = marketBidChoiceHtml(tier);
    document.querySelectorAll(".mk-tier-pick").forEach((label) => {
      const on = Boolean(label.querySelector("input:checked"));
      label.classList.toggle("on", on);
    });
    if (tier && tier.payWith === "money") {
      marketLoadStripeStatus();
      marketSyncMoneyPicks();
    }
  }
  if (String(id || "").startsWith("mk-money-method")) marketSyncMoneyPicks();
  if (String(id || "").startsWith("mk-bid-boost") || id === "mk-floor-boost" || id === "mk-bid-amount") {
    document.querySelectorAll(".mk-boost-pick").forEach((label) => {
      const on = Boolean(label.querySelector("input:checked"));
      label.classList.toggle("on", on);
    });
    const box = document.getElementById("mk-bid-boost-preview");
    if (box) box.innerHTML = marketBoostPreviewHtml();
  }
});
document.addEventListener("input", (e) => {
  if (e.target && e.target.id === "mk-bid-amount") {
    const box = document.getElementById("mk-bid-boost-preview");
    if (box) box.innerHTML = marketBoostPreviewHtml();
  }
});
var MARKET_FEE_PCT = 0.05;
var MARKET_PREMIUM_FEE_PCT = 0.03;
var MARKET_CATEGORIES = ["Tools", "Materials", "Equipment", "Vehicles", "Safety gear", "Other"];
var MARKET_CONDITIONS = ["New", "Like new", "Used", "For parts"];
var marketQuery = "";

var marketSellerPremium = (s2 = get(), email = "") => typeof premiumIsActive === "function" && premiumIsActive(s2, email);
var marketFeeFor = (price, premium = false) => round2(Math.max(0, Number(price) || 0) * (premium ? (typeof PREM_MARKET_FEE_PCT === "number" ? PREM_MARKET_FEE_PCT : MARKET_PREMIUM_FEE_PCT) : MARKET_FEE_PCT));
var marketNetFor = (price, premium = false) => round2(Math.max(0, Number(price) || 0) - marketFeeFor(price, premium));
var marketFee = (price) => round2(Math.max(0, Number(price) || 0) * MARKET_FEE_PCT);
var marketNet = (price) => round2(Math.max(0, Number(price) || 0) - marketFee(price));
var marketXpQuote = (price, useXp, useSuper = false, sellerPremium = false) => {
  const listed = round2(Math.max(0, Number(price) || 0));
  const d = XP_MARKET_DISCOUNT;
  const u = XP_MARKET_SUPER_UPGRADE;
  const eligible = listed > 0 && listed <= d.maxPrice;
  const applied = Boolean(useXp && eligible);
  const upgraded = Boolean(applied && useSuper);
  const pct = upgraded ? u.pct : d.pct;
  const discount = applied ? round2(Math.min(listed * pct, upgraded ? u.maxDiscount : d.maxDiscount)) : 0;
  const fee = applied ? 0 : marketFeeFor(listed, sellerPremium);
  return { listed, eligible, applied, upgraded, pct, discount, buyerPays: round2(listed - discount), sellerGets: round2(listed - fee), tigerCovered: discount, tigerFee: fee, cost: applied ? d.cost : 0, superTokens: upgraded ? u.tokens : 0, superXp: upgraded ? SUPER_TOKEN_XP : 0, sellerPremium };
};
var marketFresh = (l) => Boolean(l && l.at && Date.now() - new Date(l.at).getTime() < 72 * 3600 * 1000);
var marketRoleLabel = (role) => ({ sales: "Sales associate", contractor: "Partner", worker: "Crew", admin: "Office", customer: "Customer" })[role] || "Crew";
var marketMe = (s2) => {
  const who = typeof currentPersona === "function" ? currentPersona() : {};
  const email = String(s2.auth?.email || s2.remote?.email || s2.staffSession || s2.profile?.email || who.email || "").toLowerCase();
  return { email, name: String(who.name || s2.profile?.name || s2.auth?.name || "Crew").trim(), role: s2.role };
};
var marketStore = (s2) => {
  if (!s2.market || typeof s2.market !== "object") s2.market = {};
  if (!Array.isArray(s2.market.listings)) s2.market.listings = [];
  return s2.market;
};
/* Stock count on a Market listing. The seller types how many they have when the
   auction starts. The count stays hidden until the office opens the Market
   stock bar on the Tiger Market page. */
var marketStockOf = (l) => {
  const raw = l && l.stock;
  if (raw === null || raw === undefined || raw === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 && Math.round(n) === n ? n : null;
};
var marketStockText = (l) => {
  const n = marketStockOf(l);
  if (n === null) return "Not counted";
  if (n <= 0) return "Sold out";
  return n <= 3 ? `Only ${numFmt(n)} left` : `${numFmt(n)} in stock`;
};
var marketPhoto = (file) => new Promise((resolve) => {
  if (!file || !String(file.type || "").startsWith("image/")) return resolve("");
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const max = 720;
      const scale = Math.min(1, max / Math.max(img.width || max, img.height || max));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round((img.width || max) * scale));
      canvas.height = Math.max(1, Math.round((img.height || max) * scale));
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.72));
    };
    img.onerror = () => resolve("");
    img.src = String(reader.result || "");
  };
  reader.onerror = () => resolve("");
  reader.readAsDataURL(file);
});

/* ---------- Auction mechanics ---------- */
var marketAuctionEnds = (l) => {
  const explicit = l && l.auctionEndsAt ? Date.parse(l.auctionEndsAt) : NaN;
  if (Number.isFinite(explicit)) return explicit;
  const at = l && l.at ? Date.parse(l.at) : NaN;
  return Number.isFinite(at) ? at + MARKET_AUCTION_HOURS * 3600 * 1000 : Date.now() + MARKET_AUCTION_HOURS * 3600 * 1000;
};
var marketBidsOf = (l) => (l && Array.isArray(l.bids) ? l.bids.filter(Boolean) : []);
var marketBidCompare = (a, b) => round2(Number(b?.amount) || 0) - round2(Number(a?.amount) || 0) || (Number(b?.tierRank) || 0) - (Number(a?.tierRank) || 0) || Date.parse(a?.at || 0) - Date.parse(b?.at || 0);
var marketLeadingBid = (l) => marketBidsOf(l).slice().sort(marketBidCompare)[0] || null;
var marketTierFor = (bid) => marketBidTier(bid?.tier) || MARKET_BID_TIERS[0];
var marketTierBadge = (tier) => {
  const t = typeof tier === "string" ? marketBidTier(tier) : tier;
  if (!t) return "";
  return `<span class="mk-tier mk-tier-${t.id}" data-tier="${t.id}" title="${esc(t.tierLabel)} · ${esc(t.blurb)}">${esc(t.label)}</span>`;
};
var marketSameEmail = (a, b) => Boolean(String(a || "").trim()) && String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
var marketRewardText = (tier) => tier && Number(tier.rewardXp) > 0 ? `${numFmt(tier.rewardXp)} XP` : tier && Number(tier.rewardSuperXp) > 0 ? `${numFmt(tier.rewardSuperXp)} Super XP` : "";
/* ---------- Floor and boost rules ---------- */
var marketFloorPrice = (l) => round2(Number(l && l.floorPrice !== undefined ? l.floorPrice : l && l.price) || 0);
var marketBoostFor = (list, id) => (list || []).find((b) => b.id === String(id || "")) || null;
var marketBoostPct = (pct) => `${Math.round((Number(pct) || 0) * 1000) / 10}%`;
var marketBoostRule = (boost, base) => {
  const b = round2(Number(base) || 0);
  if (!boost) return { ok: true, pct: 0, add: 0, total: b, base: b };
  if (boost.maxBase && b >= boost.maxBase) {
    return { ok: false, errorTitle: "Boost is for purchases under $2,000", error: `${boost.label} is only for purchases under ${money(boost.maxBase)}. Use the Super XP boost (5.5%) or the XP boost (3%) instead.` };
  }
  const add = round2(b * boost.pct);
  return { ok: true, pct: boost.pct, add, total: round2(b + add), base: b };
};
var marketBoostTier = (boost, label) => ({
  id: boost.id, label: label || boost.label, payWith: boost.payWith, cost: boost.cost, tokens: boost.tokens || 1,
  costLabel: boost.costLabel, rewardXp: 0, rewardSuperXp: 0,
  profitXp: boost.payWith === "xp" ? boost.cost : 0,
  profitSuperXp: boost.payWith === "xp" ? 0 : boost.cost,
  profitLabel: boost.costLabel
});
var marketBoostFundsCheck = (actor, boost) => {
  if (!actor || !boost) return { ok: false, errorTitle: "Could not check boost funds", error: "Try signing in again." };
  if (boost.payWith === "xp") {
    if (!actor.xpOwner) return { ok: false, errorTitle: "XP boost needs regular XP", error: "Regular XP is on partner, sales and crew accounts. Use a Super XP boost or a token boost instead." };
    if (actor.xpOwner.available + 1e-3 < boost.cost) return { ok: false, errorTitle: "Not enough XP", error: `${boost.label} costs ${boost.costLabel}. You have ${numFmt(actor.xpOwner.available)} XP available.` };
    return { ok: true };
  }
  const acct = actor.super;
  if (!acct) return { ok: false, errorTitle: "No Super XP account", error: "Sign in to a partner, crew, sales, customer or owner account to use Super XP or tokens." };
  const haveXp = superXpBalance(acct.rec);
  const needTokens = Number(boost.tokens) || 1;
  if (boost.payWith === "token" && superTokensOf(acct.rec) < needTokens) {
    return { ok: false, errorTitle: "Not enough Super XP", error: `${boost.label} costs ${needTokens} super token${needTokens === 1 ? "" : "s"} (${numFmt(boost.cost)} Super XP). You have ${numFmt(haveXp)} Super XP (${superTokensWord(superTokensOf(acct.rec))}).` };
  }
  if (boost.payWith === "super" && haveXp < boost.cost) {
    return { ok: false, errorTitle: "Not enough Super XP", error: `${boost.label} costs ${boost.costLabel}. You have ${numFmt(haveXp)} Super XP.` };
  }
  return { ok: true };
};
var marketBoostPreviewHtml = () => {
  const s2 = typeof get === "function" ? get() : {};
  const m = marketStore(s2);
  const lid = document.getElementById("mk-bid-listing")?.value || "";
  const l = m.listings.find((x) => x.id === lid);
  const sel = document.querySelector('input[name="mk-bid-boost"]:checked')?.value || "none";
  const boost = marketBoostFor(MARKET_BID_BOOSTS, sel);
  const raw = round2(Number(document.getElementById("mk-bid-amount")?.value) || 0);
  if (!boost) return "No boost: your bid is the dollar amount you type.";
  if (!l) return "";
  const q = marketBoostRule(boost, raw);
  if (!q.ok) return q.error;
  if (q.total > MARKET_FLOOR_MAX) return `That boosted bid is over the ${money(MARKET_FLOOR_MAX)} board limit.`;
  return `<b>${esc(boost.label)}:</b> a ${money(raw)} bid becomes <b>${money(q.total)}</b> (+${money(q.add)}, +${marketBoostPct(q.pct)}). You pay ${esc(boost.costLabel)} on top of the bid fee. One boost per bid. The boost fee is not refunded.`;
};
var marketStripeReady = null;
var marketReadStripeReady = () => {
  if (typeof fetch !== "function") return Promise.resolve(false);
  return fetch("/api/store/payments/status", { credentials: "same-origin", cache: "no-store" })
    .then((res) => (res.ok ? res.json() : {}))
    .then((out) => Boolean(out && out.stripe && out.stripe.configured))
    .catch(() => false);
};
var marketLoadStripeStatus = () => {
  if (!document.getElementById("mk-money-method-note")) return;
  marketReadStripeReady().then((ready) => {
    marketStripeReady = ready;
    marketSyncMoneyPicks();
  });
};
function marketSyncMoneyPicks() {
  const choices = [...document.querySelectorAll('input[name="mk-money-method"]')];
  if (!choices.length) return;
  choices.forEach((input) => {
    const label = input.closest("label");
    if (label) label.classList.toggle("on", input.checked);
  });
  const method = choices.find((x) => x.checked)?.value || "etransfer";
  const sentBox = document.getElementById("mk-etransfer-sent-box");
  if (sentBox) sentBox.style.display = method === "etransfer" ? "" : "none";
  const note = document.getElementById("mk-money-method-note");
  if (note) {
    if (method === "stripe") {
      note.innerHTML = marketStripeReady === false
        ? `${icon("alert")} <b>Stripe card is not connected yet.</b> Choose Interac e-Transfer, or ask the office to connect Stripe card payments.`
        : `${icon("shield")} You will go to Stripe's secure checkout page. Your bid is placed only after Stripe confirms the ${esc(money(MARKET_MONEY_FEE.total))} payment.`;
    } else {
      note.innerHTML = `${icon("mail")} Send <b>${esc(money(MARKET_MONEY_FEE.total))}</b> by Interac e-Transfer to <b>${esc(MARKET_ETRANSFER_EMAIL)}</b>. Put the listing number and your email in the message. Then tick the box below.`;
    }
  }
}
var marketBidChoiceHtml = (tier) => {
  const t = typeof tier === "string" ? marketBidTier(tier) : tier;
  if (!t) return "";
  if (t.payWith === "money") {
    return `${icon("star")} <b>${esc(t.label)} chosen.</b> You pay ${esc(t.costLabel)} (${money(t.costBase)} + ${money(t.costGst)} GST). No XP reward. Tiger Striped keeps ${esc(t.profitLabel)} as profit for running the auction. A money bid is the top tier: it beats every lower tier at the same dollar. Boosts stay XP, Super XP or tokens, so a money bid cannot add a boost.
      <div class="mt10" id="mk-money-pay">
        <div class="tiny dim mb6">Choose how to pay the ${esc(t.costLabel)} bid fee</div>
        <label class="mk-tier-pick mk-boost-pick mk-money-pick on" for="mk-money-method-etransfer"><input type="radio" id="mk-money-method-etransfer" name="mk-money-method" value="etransfer" checked><span class="mk-tier-pick-main"><span class="mk-tier-pick-top"><b>Interac e-Transfer</b></span><span class="tiny dim">Send to ${esc(MARKET_ETRANSFER_EMAIL)} with the listing number and your email.</span></span></label>
        <label class="mk-tier-pick mk-boost-pick mk-money-pick" for="mk-money-method-stripe"><input type="radio" id="mk-money-method-stripe" name="mk-money-method" value="stripe"><span class="mk-tier-pick-main"><span class="mk-tier-pick-top"><b>Stripe card</b></span><span class="tiny dim">Pay on Stripe's secure checkout page. The bid is placed after Stripe confirms the payment.</span></span></label>
        <label class="checkline mt8" id="mk-etransfer-sent-box" for="mk-etransfer-sent"><input type="checkbox" id="mk-etransfer-sent" value="1"><span>I sent the e-Transfer and put the listing number and my email in the message.</span></label>
        <div class="tiny mt8" id="mk-money-method-note">${icon("mail")} Send <b>${esc(money(MARKET_MONEY_FEE.total))}</b> by Interac e-Transfer to <b>${esc(MARKET_ETRANSFER_EMAIL)}</b>. Put the listing number and your email in the message. Then tick the box below.</div>
      </div>`;
  }
  return `${icon("star")} <b>${esc(t.label)} chosen.</b> You pay ${esc(t.costLabel)}. You get ${esc(marketRewardText(t))} back at once. Tiger Striped keeps ${esc(t.profitLabel)} as profit for running the auction.${t.payWith === "token" ? " A token bid beats every XP tier at the same dollar; a money bid beats it." : t.payWith === "super" ? " A Super XP bid beats an XP bid at the same dollar." : " The lowest tier: outbid with a higher dollar or a higher tier."}`;
};
var marketTierPickHtml = (tier, { can, haveText, defaultTier }) => {
  const avail = Boolean(can[tier.id]);
  const rewardBit = tier.payWith === "money" ? "no XP reward" : `get ${marketRewardText(tier)} back`;
  return `<label class="mk-tier-pick mk-tier-pick-${tier.id}${avail ? "" : " off"}${defaultTier === tier.id ? " on" : ""}" for="mk-bid-tier-${tier.id}" data-tier="${tier.id}">
    <input type="radio" id="mk-bid-tier-${tier.id}" name="mk-bid-tier" value="${tier.id}" ${defaultTier === tier.id ? "checked" : ""} ${avail ? "" : "disabled"}>
    <span class="mk-tier-pick-main">
      <span class="mk-tier-pick-top"><b>${esc(tier.label)}</b>${marketTierBadge(tier)}</span>
      <span class="tiny dim">${esc(tier.tierLabel)} · pay ${esc(tier.costLabel)} · ${esc(rewardBit)} · Tiger Striped keeps ${esc(tier.profitLabel)} profit</span>
      <span class="tiny ${avail ? "" : "dim"}">${avail ? esc(haveText(tier)) : `Not enough now · ${esc(haveText(tier))}`}</span>
    </span>
  </label>`;
};
var marketXpOwnerInfo = (sp) => sp ? { kind: sp.kind, partnerId: sp.partnerId, crew: sp.crew || "", available: Number(sp.available) || 0 } : null;
var marketSuperAccount = (s2, { ensure = false } = {}) => {
  const sp = typeof xpSpender === "function" ? xpSpender(s2) : null;
  if (sp) {
    const rec = typeof superOwnerRecord === "function" ? superOwnerRecord(sp.kind, sp.partnerId) : null;
    if (rec) return { rec, kind: sp.kind, partnerId: sp.partnerId, crew: sp.crew || "", wallet: false };
  }
  const mk = s2.role === "worker" ? "worker" : s2.role === "customer" ? "customer" : s2.role === "admin" ? "admin" : "";
  if (!mk || typeof superWalletMetaForKind !== "function") return null;
  const meta = superWalletMetaForKind(mk, s2);
  if (!meta) return null;
  const found = typeof superWalletFind === "function" ? superWalletFind(meta.kind, meta.key) : null;
  const rec = found || (ensure ? superWalletEnsure(meta) : { kind: meta.kind, key: meta.key, email: meta.email || "", name: meta.name || "", superXp: 0, superXpHistory: [], superTokensUsed: 0, superUpgradesUsed: 0 });
  return { rec, kind: mk === "worker" ? "crew" : mk, partnerId: meta.partnerId || "", crew: meta.crew || "", wallet: true };
};
var marketActor = (s2, opts = {}) => {
  const sp = typeof xpSpender === "function" ? xpSpender(s2) : null;
  return {
    me: marketMe(s2),
    xpOwner: marketXpOwnerInfo(sp),
    super: marketSuperAccount(s2, opts)
  };
};
var marketBidRuleCheck = (l, amount, tier) => {
  const start = marketFloorPrice(l);
  const lead = marketLeadingBid(l);
  const amt = round2(Number(amount) || 0);
  if (!(amt > 0)) return { ok: false, errorTitle: "Enter a bid", error: `Type the dollar amount you want to bid. The starting bid is ${money(start)}.` };
  if (amt > 100000) return { ok: false, errorTitle: "Check that bid", error: "That is higher than this market allows. Ask the office for a big-ticket listing." };
  if (!lead && amt < start - 1e-6) return { ok: false, errorTitle: "Bid too low", error: `The first bid must be at least the starting bid, ${money(start)}.` };
  if (lead) {
    const hi = round2(Number(lead.amount) || 0);
    if (amt < hi - 0.004) return { ok: false, errorTitle: "Bid too low", error: `The highest bid is ${money(hi)}. Bid more than that, or match it with a higher tier.` };
    if (Math.abs(amt - hi) <= 0.004 && tier.tier <= (Number(lead.tierRank) || 0)) {
      const leadTier = marketTierFor(lead);
      return { ok: false, errorTitle: "That does not beat the top bid", error: `The top bid is ${money(hi)} on the ${leadTier.label}. Bid any higher dollar amount, or match ${money(hi)} with a higher tier.` };
    }
  }
  return { ok: true, lead, amount: amt };
};
var marketChargeBid = (s2, actor, listing, tier, bidId, amount, labelOverride) => {
  const snap = { superXp: null, historyLen: null, tokensUsed: null, superBidsUsed: null, spendRow: null, earnRow: null, rec: null };
  if (!s2.roofing) s2.roofing = {};
  if (!Array.isArray(s2.roofing.xpSpend)) s2.roofing.xpSpend = [];
  if (!Array.isArray(s2.roofing.xpEarn)) s2.roofing.xpEarn = [];
  if (tier.payWith === "money") return snap;
  if (tier.payWith === "xp") {
    const owner = actor.xpOwner;
    const spendRow = xpSpendCreate({
      kind: owner.kind, partnerId: owner.partnerId, crew: owner.crew,
      area: "market", itemId: `market-bid-${tier.id}`, name: labelOverride || `Market auction bid · ${tier.label}`,
      cost: tier.cost,
      meta: { listingId: listing.id, listingTitle: listing.title || "", bidId, bidTier: "xp", bidTierRank: tier.tier, bidAmount: amount, bidderRewardXp: tier.rewardXp, tigerProfitXp: tier.profitXp, auctionBid: true }
    });
    snap.spendRow = spendRow;
    if (tier.rewardXp > 0) {
      const row = {
        id: uid("XPE"), kind: owner.kind, partnerId: owner.partnerId, crew: owner.crew,
        crewKey: owner.kind === "crew" ? xpCrewKey(owner.crew) : "",
        area: "market", action: "bid", refId: listing.id, name: listing.title || "Market item",
        amount: 0, xp: tier.rewardXp, at: (/* @__PURE__ */ new Date()).toISOString(),
        listingId: listing.id, bidId, label: `Bidder reward · ${tier.label}`
      };
      s2.roofing.xpEarn.unshift(row);
      snap.earnRow = row;
    }
    return snap;
  }
  const acct = actor.super;
  if (!acct) return null;
  const rec = acct.rec;
  snap.rec = rec;
  snap.superXp = superXpBalance(rec);
  snap.historyLen = superXpHistoryOf(rec).length;
  snap.tokensUsed = Number(rec.superTokensUsed) || 0;
  snap.superBidsUsed = Number(rec.superBidsUsed) || 0;
  const at = (/* @__PURE__ */ new Date()).toISOString();
  rec.superXp = superXpBalance(rec) - tier.cost;
  rec.superBidsUsed = snap.superBidsUsed + 1;
  if (tier.payWith === "token") rec.superTokensUsed = snap.tokensUsed + (Number(tier.tokens) || 1);
  const spendRow = {
    id: uid("SXP"), at, type: "bid", tokens: tier.payWith === "token" ? -(Number(tier.tokens) || 1) : 0, superXp: -tier.cost,
    area: "market", itemId: `market-bid-${tier.id}`, refId: listing.id,
    label: `${labelOverride || `Market auction bid · ${tier.label}`} · ${listing.title || listing.id}`,
    by: actor.me.name || "", bidTier: tier.id, bidAmount: amount
  };
  const rows = [spendRow];
  let rewardRow = null;
  if (tier.rewardSuperXp > 0) {
    rec.superXp = superXpBalance(rec) + tier.rewardSuperXp;
    rewardRow = {
      id: uid("SXP"), at: (/* @__PURE__ */ new Date()).toISOString(), type: "bid-reward", tokens: 0, superXp: tier.rewardSuperXp,
      area: "market", itemId: `market-bid-reward-${tier.id}`, refId: listing.id,
      label: `Bidder reward · ${tier.label} · ${listing.title || listing.id}`,
      by: actor.me.name || "", bidTier: tier.id, bidAmount: amount
    };
    rows.push(rewardRow);
  }
  rec.superXpHistory = [...rows.slice().reverse(), ...superXpHistoryOf(rec)].slice(0, 200);
  snap.spendRow = spendRow;
  snap.rewardRow = rewardRow;
  return snap;
};
var marketUndoCharge = (s2, snap) => {
  if (!snap) return;
  if (snap.rec) {
    snap.rec.superXp = snap.superXp;
    snap.rec.superTokensUsed = snap.tokensUsed;
    snap.rec.superBidsUsed = snap.superBidsUsed;
    snap.rec.superXpHistory = superXpHistoryOf(snap.rec).slice(0, snap.historyLen);
  }
  if (snap.spendRow && Array.isArray(s2.roofing?.xpSpend)) s2.roofing.xpSpend = s2.roofing.xpSpend.filter((r) => r !== snap.spendRow);
  if (snap.earnRow && Array.isArray(s2.roofing?.xpEarn)) s2.roofing.xpEarn = s2.roofing.xpEarn.filter((r) => r !== snap.earnRow);
};
var MARKET_STRIPE_PENDING_KEY = "tsf-market-stripe-pending-v1";
var marketPendingStripeRead = () => {
  try { return JSON.parse(localStorage.getItem(MARKET_STRIPE_PENDING_KEY) || "null"); } catch { return null; }
};
var marketPendingStripeSave = (row) => {
  try { localStorage.setItem(MARKET_STRIPE_PENDING_KEY, JSON.stringify(row)); } catch {}
};
var marketPendingStripeClear = () => {
  try { localStorage.removeItem(MARKET_STRIPE_PENDING_KEY); } catch {}
};
var marketReadPayReturn = () => {
  const raw = String(typeof location !== "undefined" ? location.hash || "" : "");
  const m = raw.match(/[?&]([^#]*)/);
  if (!m) return null;
  const params = new URLSearchParams(m[1]);
  const paid = params.get("marketpaid");
  const cancel = params.get("marketcancel");
  if (!paid && !cancel) return null;
  if (paid) return { kind: "paid", provider: paid, sessionId: String(params.get("session_id") || "") };
  return { kind: "cancel", provider: cancel };
};
var marketBidPaymentLabel = (method) => method === "stripe" ? "Stripe card" : "Interac e-Transfer";
var marketCommitBid = (s2, l, tier, amount, boost, boostQuote, actor, payInfo = {}) => {
  const me = marketMe(s2);
  const bids = marketBidsOf(l);
  const prevBids = bids.slice();
  const prevEnds = l.auctionEndsAt || "";
  const prevLastAt = l.lastBidAt || "";
  const prevHighest = l.highestBid;
  const prevLead = marketLeadingBid(l);
  const bidId = uid("MB");
  const finalAmount = boostQuote ? boostQuote.total : amount;
  const snap = marketChargeBid(s2, actor, l, tier, bidId, finalAmount);
  if (!snap) return { ok: false, errorTitle: "Could not charge the bid fee", error: "Try signing in again." };
  let boostSnap = null;
  if (boost) {
    boostSnap = marketChargeBid(s2, actor, l, marketBoostTier(boost), `${bidId}-B`, finalAmount, `Market bid boost · ${boost.label} · base ${money(amount)}`);
    if (!boostSnap) {
      marketUndoCharge(s2, snap);
      return { ok: false, errorTitle: "Could not charge the boost", error: "Try signing in again." };
    }
  }
  const at = (/* @__PURE__ */ new Date()).toISOString();
  const isMoney = tier.payWith === "money";
  const method = isMoney ? String(payInfo.method || "") : "";
  const sessionId = isMoney && method === "stripe" ? String(payInfo.sessionId || "") : "";
  const bid = {
    id: bidId,
    at,
    listingId: l.id,
    bidderEmail: me.email,
    bidderName: me.name,
    bidderRole: me.role,
    amount: finalAmount,
    baseAmount: amount,
    boost: boostQuote ? { id: boost.id, label: boost.label, pct: boostQuote.pct, add: boostQuote.add, cost: boost.cost, costLabel: boost.costLabel, payWith: boost.payWith, tokens: Number(boost.tokens) || 1 } : null,
    tier: tier.id,
    tierRank: tier.tier,
    fee: tier.cost,
    feeLabel: tier.costLabel,
    feeXp: tier.payWith === "xp" ? tier.cost : 0,
    feeSuperXp: tier.payWith === "xp" || isMoney ? 0 : tier.cost,
    feeTokens: tier.payWith === "token" ? 1 : 0,
    feeMoney: isMoney ? tier.cost : 0,
    feeMoneyBase: isMoney ? tier.costBase : 0,
    feeMoneyGst: isMoney ? tier.costGst : 0,
    feeMethod: method,
    stripeSessionId: sessionId,
    feePayment: isMoney ? {
      method, amount: tier.cost, base: tier.costBase, gst: tier.costGst, currency: "CAD",
      status: method === "stripe" ? "paid" : "recorded", at,
      ...(sessionId ? { stripeSessionId: sessionId } : {})
    } : null,
    bidderRewardXp: tier.rewardXp,
    bidderRewardSuperXp: tier.rewardSuperXp,
    tigerProfitXp: tier.profitXp,
    tigerProfitSuperXp: tier.profitSuperXp,
    tigerProfitMoney: Number(tier.profitMoney) || 0,
    xpKind: actor.xpOwner ? actor.xpOwner.kind : "",
    xpPartnerId: actor.xpOwner ? actor.xpOwner.partnerId : "",
    xpCrew: actor.xpOwner ? actor.xpOwner.crew : "",
    status: "leading"
  };
  const endBefore = marketAuctionEnds(l);
  if (endBefore - Date.now() <= MARKET_AUCTION_EXTEND_MINUTES * 60 * 1000) {
    l.auctionEndsAt = (/* @__PURE__ */ new Date(Date.now() + MARKET_AUCTION_EXTEND_MINUTES * 60 * 1000)).toISOString();
    bid.extendedClock = true;
  }
  l.bids = (Array.isArray(l.bids) ? l.bids : []).map((b) => (b ? { ...b, status: b.status === "won" ? "won" : "outbid" } : b));
  l.bids.push(bid);
  l.bidCount = l.bids.length;
  l.lastBidAt = bid.at;
  l.highestBid = finalAmount;
  const tierText = tier.label;
  const rewardText = marketRewardText(tier);
  const boostText = boostQuote ? ` · boost ${boost.label} (${boost.costLabel}) +${money(boostQuote.add)} from ${money(amount)} base` : "";
  const methodText = isMoney ? ` · paid by ${marketBidPaymentLabel(method)}` : "";
  addAudit({ action: "Market auction bid", subject: l.id, outcome: `${l.title} · ${money(finalAmount)} · ${tierText} (${tier.costLabel})${methodText}${rewardText ? ` · ${me.name} gets +${rewardText}` : " · no XP reward"} · Tiger Striped keeps ${tier.profitLabel} profit${boostText} · ${l.bids.length} bid${l.bids.length === 1 ? "" : "s"}${bid.extendedClock ? ` · clock extended ${MARKET_AUCTION_EXTEND_MINUTES} minutes` : ""}` });
  if (save() === false) {
    l.bids = prevBids;
    l.auctionEndsAt = prevEnds;
    l.lastBidAt = prevLastAt;
    if (prevHighest === void 0) delete l.highestBid;
    else l.highestBid = prevHighest;
    marketUndoCharge(s2, boostSnap);
    marketUndoCharge(s2, snap);
    return { ok: false, errorTitle: "Could not save the bid", error: "Free a little space on this device and try again." };
  }
  return { ok: true, bid, finalAmount, prevLead, boostQuote, endIso: new Date(marketAuctionEnds(l)).toISOString() };
};
var marketHandleStripeReturn = async (payReturn) => {
  if (!payReturn) return;
  if (payReturn.kind === "cancel") {
    toast("Stripe payment cancelled", "No bid was placed and no bid fee was charged.", "info");
    return;
  }
  const sessionId = String(payReturn.sessionId || "").trim();
  if (!/^cs_[A-Za-z0-9_]{6,200}$/.test(sessionId)) {
    toast("Payment not confirmed", "The Stripe payment reference is missing. No bid was placed.", "warn");
    return;
  }
  let out = null;
  try {
    const res = await fetch("/api/market/payments/verify", {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sessionId })
    });
    out = await res.json().catch(() => ({}));
    if (!res.ok || !out || !out.ok) {
      toast("Payment not confirmed", out?.error || "Stripe could not confirm this payment. No bid was placed.", "warn");
      return;
    }
  } catch {
    toast("Payment not confirmed", "Could not reach the office to check the Stripe payment. No bid was placed.", "warn");
    return;
  }
  const s2 = get();
  const m = marketStore(s2);
  const me = marketMe(s2);
  const pending = marketPendingStripeRead();
  if (!pending || String(pending.sessionId || "") !== sessionId) {
    toast("Payment confirmed", "Stripe confirmed the bid fee, but this device has no saved bid details. Contact the office with Stripe reference " + sessionId, "warn");
    return;
  }
  if (String(out.session?.listingId || "") !== String(pending.listingId || "")) {
    toast("Payment confirmed, bid not placed", "The Stripe payment does not match the saved bid. Contact the office with Stripe reference " + sessionId, "warn");
    return;
  }
  const l = m.listings.find((x) => x.id === String(pending.listingId || ""));
  const tier = marketBidTier("money");
  if (!l) {
    marketPendingStripeClear();
    toast("Payment confirmed, bid not placed", "The listing is no longer on the board. Contact the office with Stripe reference " + sessionId, "warn");
    return;
  }
  if (l.status === "sold") {
    marketPendingStripeClear();
    addAudit({ action: "Market money bid not placed", subject: l.id, outcome: `${l.title || "Item"} · Stripe payment confirmed but the auction was already closed · ${money(5.25)} · ${me.name} · ${sessionId}` });
    save();
    toast("Auction closed before the bid landed", `Stripe confirmed the ${money(5.25)} bid fee, but ${l.title || "the item"} sold. Contact the office with reference ${sessionId}.`, "warn");
    return;
  }
  if (marketSameEmail(l.sellerEmail, me.email)) {
    marketPendingStripeClear();
    toast("Payment confirmed, bid not placed", "You cannot bid on your own listing. Contact the office with Stripe reference " + sessionId, "warn");
    return;
  }
  const amount = round2(Number(pending.amount) || 0);
  const check = marketBidRuleCheck(l, amount, tier);
  if (!check.ok) {
    marketPendingStripeClear();
    addAudit({ action: "Market money bid not placed", subject: l.id, outcome: `${l.title || "Item"} · Stripe payment confirmed but the bid of ${money(amount)} could not be placed: ${check.error} · ${money(5.25)} · ${me.name} · ${sessionId}` });
    save();
    toast("Bid could not be placed after payment", `${check.error} Stripe confirmed the ${money(5.25)} bid fee. Contact the office with reference ${sessionId}.`, "warn");
    return;
  }
  const actor = marketActor(s2, { ensure: false });
  const committed = marketCommitBid(s2, l, tier, amount, null, null, actor, { method: "stripe", sessionId });
  if (!committed.ok) {
    toast("Payment confirmed, bid not saved", `Stripe confirmed the ${money(5.25)} bid fee, but the bid could not be saved: ${committed.error} Contact the office with reference ${sessionId}.`, "warn");
    return;
  }
  marketPendingStripeClear();
  toast("You are the highest bidder!", `${money(committed.finalAmount)} on ${l.title} · Money bid (${tier.costLabel}) paid by Stripe card · no XP reward · Tiger Striped keeps ${tier.profitLabel} profit · ${countdown(committed.endIso)} left`, "ok");
  window.dispatchEvent(new HashChangeEvent("hashchange"));
};
var marketAuctionStats = (m) => {
  const t = { bids: 0, xpBids: 0, superBids: 0, tokenBids: 0, moneyBids: 0, rewardXp: 0, rewardSuperXp: 0, xpProfit: 0, superXpProfit: 0, moneyProfit: 0, auctionSales: 0, topBid: 0 };
  ((m && m.listings) || []).forEach((l) => {
    if (!l) return;
    if (l.status === "sold" && l.winningBidId) t.auctionSales += 1;
    marketBidsOf(l).forEach((b) => {
      const tier = marketTierFor(b);
      t.bids += 1;
      if (tier.payWith === "xp") t.xpBids += 1;
      else if (tier.payWith === "super") t.superBids += 1;
      else if (tier.payWith === "token") t.tokenBids += 1;
      else t.moneyBids += 1;
      t.rewardXp += Number(b.bidderRewardXp ?? tier.rewardXp) || 0;
      t.rewardSuperXp += Number(b.bidderRewardSuperXp ?? tier.rewardSuperXp) || 0;
      t.xpProfit += Number(b.tigerProfitXp ?? tier.profitXp) || 0;
      t.superXpProfit += Number(b.tigerProfitSuperXp ?? tier.profitSuperXp) || 0;
      t.moneyProfit += Number(b.tigerProfitMoney ?? tier.profitMoney ?? 0) || 0;
      t.topBid = Math.max(t.topBid, Number(b.amount) || 0);
    });
  });
  return t;
};
var marketMyBids = (m, email) => {
  const mail = String(email || "").trim().toLowerCase();
  if (!mail) return [];
  const out = [];
  ((m && m.listings) || []).forEach((l) => {
    if (!l) return;
    const lead = marketLeadingBid(l);
    marketBidsOf(l).forEach((b) => {
      if (String(b.bidderEmail || "").trim().toLowerCase() !== mail) return;
      let state = "outbid";
      if (l.status === "sold") state = l.winningBidId === b.id ? "won" : "lost";
      else if (lead && lead.id === b.id) state = "leading";
      out.push({ listing: l, bid: b, state });
    });
  });
  return out.sort((a, b) => String(b.bid.at || "").localeCompare(String(a.bid.at || "")));
};
var marketMoneyText = (n) => typeof money === "function" ? money(n) : `$${Number(n || 0).toFixed(2)}`;
var marketWinnerDetail = (won) => ({ listingId: won && won.listing ? won.listing.id : "", title: won && won.listing ? won.listing.title : "Market item", winner: won && won.bid ? (won.bid.bidderName || "Winner") : "Winner", amount: marketMoneyText(won && won.amount) });

/* ---------- Live auction chat and post-sale delivery contract helpers ----------
   The words and facts below follow Canada Post's published service pages for
   Regular Parcel and Xpresspost (read December 30, 2026): estimates are in
   business days by distance; tracking is included; Regular Parcel is ground and
   Xpresspost is next-day/2-day; postage depends on weight, size, destination and
   add-ons; parcels within Canada have a 30 kg maximum weight. The shipping price
   is always shown as TBD via Canada Post until the seller obtains the quote. */
var MARKET_DELIVERY_OPTIONS = [
  { id: "pickup", label: "Pickup in person", short: "Pickup", priceLabel: "No shipping charge", blurb: "Buyer picks the item up from the seller. No shipping charge. Agree on a time and place." },
  { id: "dropoff", label: "Drop off in person", short: "Drop off", priceLabel: "No shipping charge", blurb: "Seller drops the item to the buyer. No shipping charge. Agree on a time and place." },
  { id: "cp_regular", label: "Canada Post Regular Parcel", short: "Canada Post Regular", priceLabel: "TBD via Canada Post", blurb: "Ground parcel with tracking. Price is TBD via Canada Post after packing and a postal-code quote. Published estimate: 1–3 business days local, 3–6 regional, 4–10 national." },
  { id: "cp_xpress", label: "Canada Post Xpresspost", short: "Canada Post Xpress", priceLabel: "TBD via Canada Post", blurb: "Fast parcel with tracking and delivery guarantee. Price is TBD via Canada Post after packing and a postal-code quote. Published estimate: next day local and regional, 2 days national." },
  { id: "td_driver", label: "Tool Delivery Driver (same city)", short: "Tool Delivery Driver", priceLabel: "Flat $100 + GST $5 = $105 · Tiger Striped keeps $20 · driver gets $80", blurb: "Same-city delivery only: the buyer and seller city must match. Flat rate $100 + 5% GST ($5) = $105. Tiger Striped keeps $20. The driver gets $80. The driver saves the route and map tiles on the device so the pickup and drop-off still open with no service." }
];
var marketTdEligible = (l, d) => {
  const sellerCity = d && d.seller && d.seller.city ? d.seller.city : (l && l.city) || "";
  const buyerCity = d && d.buyer ? d.buyer.city : "";
  return typeof tdFlatSameCity === "function" ? tdFlatSameCity(sellerCity, buyerCity) : Boolean(String(sellerCity || "").trim() && String(buyerCity || "").trim() && String(sellerCity).trim().toLowerCase() === String(buyerCity).trim().toLowerCase());
};
var marketDeliveryOption = (id) => MARKET_DELIVERY_OPTIONS.find((o) => o.id === String(id || "")) || null;
var marketDeliveryLabel = (id) => (marketDeliveryOption(id) || {}).short || "Not chosen";
var marketIsCp = (method) => String(method || "").startsWith("cp_");
var marketText = (v, max) => String(v || "").trim().slice(0, max);
var marketDeliveryParty = (raw, fallbackName = "") => {
  const p = raw && typeof raw === "object" ? raw : {};
  return {
    name: marketText(p.name || fallbackName, 80),
    address: marketText(p.address, 160),
    city: marketText(p.city, 80),
    province: marketText(p.province || "Alberta", 40) || "Alberta",
    postal: marketText(p.postal, 20).toUpperCase(),
    phone: marketText(p.phone, 40)
  };
};
var marketDeliveryPartyReady = (p, needPostal) => Boolean(p && p.name.length >= 2 && p.address.length >= 4 && p.city.length >= 2 && (!needPostal || /^[A-Za-z]\d[A-Za-z][ -]?\d[A-Za-z]\d$/.test(String(p.postal || ""))));
var marketDeliveryInfo = (l) => {
  const d = l && l.delivery && typeof l.delivery === "object" ? l.delivery : null;
  if (!d) return null;
  const rule = marketDeliveryOption(d.method);
  const cleanSig = (sig) => sig && typeof sig === "object" && marketText(sig.name, 80) ? { name: marketText(sig.name, 80), at: marketText(sig.at, 40), agreement: marketText(sig.agreement || "TSM-BSD-2026-12", 40) } : null;
  return {
    method: rule ? rule.id : "",
    methodLabel: rule ? rule.label : "",
    priceLabel: rule ? rule.priceLabel : "Choose a delivery option",
    shippingCost: null,
    seller: marketDeliveryParty(d.seller, l.sellerName || ""),
    buyer: marketDeliveryParty(d.buyer, l.buyerName || ""),
    buyerSigned: cleanSig(d.buyerSigned),
    sellerSigned: cleanSig(d.sellerSigned),
    flatRate: d.flatRate && typeof d.flatRate === "object" ? d.flatRate : (d.method === "td_driver" && typeof tdFlatQuote === "function" ? (() => { const f = tdFlatQuote(); return { base: f.baseFare, gstRate: f.gstRate, gst: f.gst, total: f.customerTotal, tigerStripedKeeps: f.tigerKeeps, driverGets: f.driverPay }; })() : null),
    tdRequestId: marketText(d.tdRequestId, 80),
    updatedAt: marketText(d.updatedAt, 40),
    updatedBy: marketText(d.updatedBy, 120)
  };
};
var marketDeliveryReady = (d) => {
  if (!d || !marketDeliveryOption(d.method)) return false;
  const needPostal = marketIsCp(d.method);
  return marketDeliveryPartyReady(d.seller, needPostal) && marketDeliveryPartyReady(d.buyer, needPostal);
};
var marketDeliveryStatus = (l) => {
  const d = marketDeliveryInfo(l);
  if (!d || !d.method) return { label: "Delivery option needed", tone: "warn", signed: 0, ready: false, fullySigned: false };
  const signed = (d.buyerSigned ? 1 : 0) + (d.sellerSigned ? 1 : 0);
  if (!marketDeliveryReady(d)) return { label: "Names and addresses needed", tone: "warn", signed, ready: false, fullySigned: false };
  if (signed === 2) return { label: "Both signed", tone: "ok", signed, ready: true, fullySigned: true };
  if (signed === 1) return { label: "Waiting for one signature", tone: "tiger", signed, ready: true, fullySigned: false };
  return { label: "Waiting for signatures", tone: "warn", signed, ready: true, fullySigned: false };
};
var marketDeliveryPriceText = (l) => {
  const d = marketDeliveryInfo(l);
  return d && d.method ? d.priceLabel : "Choose delivery option";
};
var marketDeliveryNext = (l, input, me, now = Date.now()) => {
  if (!l) return null;
  const email = String(me?.email || "").trim().toLowerCase();
  const office = ["admin", "sales"].includes(String(get().role || ""));
  const isSeller = marketSameEmail(l.sellerEmail, email);
  const isBuyer = marketSameEmail(l.buyerEmail, email);
  if (!isSeller && !isBuyer && !office) return marketDeliveryInfo(l);
  const existing = marketDeliveryInfo(l) || {
    method: "", methodLabel: "", priceLabel: "Choose a delivery option", shippingCost: null,
    seller: marketDeliveryParty(null, l.sellerName || ""), buyer: marketDeliveryParty(null, l.buyerName || ""),
    buyerSigned: null, sellerSigned: null, updatedAt: "", updatedBy: ""
  };
  const inc = input && typeof input === "object" ? input : {};
  const out = JSON.parse(JSON.stringify(existing));
  if (inc.seller && typeof inc.seller === "object" && (isSeller || office)) out.seller = marketDeliveryParty(inc.seller, l.sellerName || "");
  if (inc.buyer && typeof inc.buyer === "object" && (isBuyer || office)) out.buyer = marketDeliveryParty(inc.buyer, l.buyerName || "");
  if (inc.method !== undefined) {
    const rule = marketDeliveryOption(inc.method);
    if (rule && !(rule.id === "td_driver" && !marketTdEligible(l, out))) { out.method = rule.id; out.methodLabel = rule.label; out.priceLabel = rule.priceLabel; }
  }
  out.shippingCost = null;
  const materialChanged = JSON.stringify(existing.method) !== JSON.stringify(out.method) || JSON.stringify(existing.seller) !== JSON.stringify(out.seller) || JSON.stringify(existing.buyer) !== JSON.stringify(out.buyer);
  const prevBuyerSig = existing.buyerSigned;
  const prevSellerSig = existing.sellerSigned;
  if (materialChanged) { out.buyerSigned = null; out.sellerSigned = null; }
  const acceptSig = (rawSig, prevSig, allow) => {
    if (!allow || !rawSig || typeof rawSig !== "object" || !marketDeliveryReady(out)) return null;
    const name = marketText(rawSig.name, 80);
    if (name.length < 2) return null;
    const incomingAt = marketText(rawSig.at, 40);
    if (prevSig && prevSig.name === name && (!incomingAt || incomingAt === prevSig.at)) return null;
    return { name, at: new Date(now).toISOString(), agreement: "TSM-BSD-2026-12" };
  };
  const newBuyerSig = acceptSig(inc.buyerSigned, prevBuyerSig, isBuyer);
  if (newBuyerSig) out.buyerSigned = newBuyerSig;
  const newSellerSig = acceptSig(inc.sellerSigned, prevSellerSig, isSeller);
  if (newSellerSig) out.sellerSigned = newSellerSig;
  if (out.method === "td_driver" && typeof tdFlatQuote === "function") {
    const flat = tdFlatQuote();
    out.flatRate = { base: flat.baseFare, gstRate: flat.gstRate, gst: flat.gst, total: flat.customerTotal, tigerStripedKeeps: flat.tigerKeeps, driverGets: flat.driverPay };
  } else delete out.flatRate;
  if (materialChanged || newBuyerSig || newSellerSig) { out.updatedAt = new Date(now).toISOString(); out.updatedBy = marketText(me?.name || me?.email || "Member", 120); }
  return (out.method || out.seller.name || out.seller.address || out.buyer.name || out.buyer.address || out.buyerSigned || out.sellerSigned) ? out : null;
};
var marketChatOf = (l) => (Array.isArray(l?.chat) ? l.chat : []).filter((m) => m && marketText(m.text, 500));
var marketChatRoleLabel = (role) => ({ seller: "Seller", buyer: "Buyer", office: "Tiger Striped", member: "Member" })[role] || "Member";
var marketChatRoleFor = (l, me) => {
  if (marketSameEmail(l.sellerEmail, me.email)) return "seller";
  if (marketSameEmail(l.buyerEmail, me.email)) return "buyer";
  if (["admin", "sales"].includes(String(get().role || ""))) return "office";
  return "member";
};
var marketContractHtml = (l, info) => {
  const d = info || marketDeliveryInfo(l) || { method: "", seller: marketDeliveryParty(null, l.sellerName || ""), buyer: marketDeliveryParty(null, l.buyerName || ""), buyerSigned: null, sellerSigned: null };
  const opt = marketDeliveryOption(d.method);
  const cp = marketIsCp(d.method);
  const tdFlat = d.method === "td_driver";
  const party = (p, sig) => `${esc(p.name || "Not entered")}<div class="tiny dim">${esc(p.address || "Address not entered")}${p.city ? `, ${esc(p.city)}` : ""}${p.province ? `, ${esc(p.province)}` : ""}${p.postal ? ` ${esc(p.postal)}` : ""}${p.phone ? ` · ${esc(p.phone)}` : ""}</div>${sig ? `<div class="tiny mk-sig-done">${icon("check")} Signed ${esc(fmtDateTime(sig.at))} as “${esc(sig.name)}”</div>` : `<div class="tiny mk-sig-wait">${icon("clock")}Waiting for signature</div>`}`;
  const price = l.salePrice ?? l.price ?? 0;
  return `<div class="mk-contract" id="mk-contract-doc" data-contract-agreement="TSM-BSD-2026-12">
    <div class="mk-contract-head"><div><b>TIGER MARKET — BUY AND SELL AND DELIVERY OPTION CONTRACT</b><div class="tiny dim">Contract no. TSM-${esc(l.id || "")} · Listing ${esc(l.id || "")} · Generated ${esc(fmtDateTime(new Date().toISOString()))}</div></div>${badge(marketDeliveryStatus(l).label, marketDeliveryStatus(l).tone)}</div>
    <div class="mk-contract-parties">
      <div><div class="tiny dim">SELLER</div><b>${esc(l.sellerName || d.seller.name || "Seller")}</b>${l.sellerEmail ? `<div class="tiny dim">${esc(l.sellerEmail)}</div>` : ""}<div class="small mt6">${party(d.seller, d.sellerSigned)}</div></div>
      <div><div class="tiny dim">BUYER</div><b>${esc(l.buyerName || d.buyer.name || "Buyer")}</b>${l.buyerEmail ? `<div class="tiny dim">${esc(l.buyerEmail)}</div>` : ""}<div class="small mt6">${party(d.buyer, d.buyerSigned)}</div></div>
    </div>
    <div class="mk-contract-terms">
      <h4>1. Item and sale price</h4>
      <p>Seller sells and Buyer buys the Tiger Market item <b>${esc(l.title || "Item")}</b> (listing ${esc(l.id || "")}, ${esc(l.category || "Other")}, condition: ${esc(l.condition || "Used")}) for <b>${money(price)} CAD</b>.${l.note ? ` Listing description: ${esc(String(l.note).slice(0, 400))}` : ""} The Buyer pays the Seller directly as arranged between them. Tiger Striped records the sale and its marketplace fee under the Tiger Market rules.</p>
      <h4>2. Condition and title</h4>
      <p>The item is sold in the condition described in the listing and, unless the listing or this contract says otherwise, on an as-is basis for a private sale. Seller confirms Seller owns the item and that it is free of undisclosed liens or claims. Buyer confirms Buyer has had the chance to ask questions and inspect the item at handover or delivery. If the item is a vehicle, the parties must complete any Alberta bill of sale, lien search, registration and insurance steps required by law before it is driven; this contract does not replace those steps.</p>
      <h4>3. Delivery option and price</h4>
      <p><b>Chosen option:</b> ${opt ? esc(opt.label) : "Not chosen yet"}. <b>Shipping charge:</b> ${opt ? esc(opt.priceLabel) : "Choose a delivery option"}.</p>
      ${tdFlat ? `<p><b>Tool Delivery Driver — same city only.</b> The Buyer and Seller are in ${esc(d.seller.city || l.city || "the same city")}. The flat delivery rate is $100 plus GST at 5% ($5) = <b>$105</b>. Tiger Striped keeps <b>$20</b>. The driver gets <b>$80</b>. Tiger Striped arranges an approved independent Tool Delivery Driver to pick up the item from the Seller and deliver it to the Buyer. The driver saves the route snapshot and map tiles on the device before the run so the pickup and drop-off still open with no service. The route snapshot stays for up to 8 routes and the map tile cache holds up to 320 tiles. The saved map is removed when the device is reset.</p>` : ""}
      ${tdFlat ? "" : cp ? `<p><b>Canada Post price is TBD.</b> Canada Post is an independent carrier. Postage depends on the parcel's weight, size and destination postal codes and any add-on options, so the exact price is confirmed only after the item is packed and Canada Post's rate tool or a post office gives the quote. Seller will get the Canada Post quote from Seller's postal code to Buyer's address, share the quote with Buyer, and Buyer approves it before shipping; Buyer pays the quoted Canada Post charge plus applicable taxes unless the parties agree otherwise in writing. Canada Post's published service standards are estimates only and can change with origin, destination, weather and volume: Regular Parcel is an economical ground service (local 1–3, regional 3–6, national 4–10 business days) and Xpresspost is a faster service (next day local and regional, 2 days national). Parcels within Canada have a 30 kg maximum weight and must meet Canada Post's size, packaging and prohibited-item rules. Tracking is included. Signature and extra liability coverage are optional Canada Post services under its terms. Seller packs the item securely and addresses it to Buyer; Seller shares the tracking number with Buyer.</p>` : `<p><b>No shipping charge</b> applies for ${opt ? esc(opt.label).toLowerCase() : "pickup or drop-off"}. The parties will agree on a handover time and place. Buyer inspects the item at handover, and each party may keep a signed or written receipt of the handover.</p>`}
      <h4>4. Risk, inspection and claims</h4>
      <p>${tdFlat ? "With the Tool Delivery Driver option, the item travels at the Seller's risk until the Buyer accepts it at drop-off. The driver signs pickup and drop-off and the Buyer signs drop-off acceptance. The Buyer inspects the item at drop-off and records any damage or shortage note. Tiger Striped is not the carrier and is not liable for the driver's acts beyond the $20 it keeps, to the extent the law allows. The driver carries cargo insurance required by law." : cp ? "Risk of loss or damage in transit follows applicable law and Canada Post's terms. Buyer will inspect the parcel when it arrives and tell Seller promptly of any damage, shortage or wrong item, with photos and the packaging kept for a Canada Post claim. Seller and Buyer will cooperate with Canada Post's claim process and any included or purchased liability coverage." : "Risk passes to Buyer when Buyer takes the item at pickup or drop-off after inspection. Once handed over, the item is Buyer's responsibility."}</p>
      <h4>5. Cancellation, defaults and changes</h4>
      <p>If Buyer does not pay, approve the Canada Post quote or collect the item as agreed, Seller may cancel the sale and relist the item. If the item differs materially from the listing, the parties will try to resolve it directly; Tiger Striped may record the outcome but does not decide the dispute. A change to the delivery option, either party's name or address requires both parties to sign this contract again.</p>
      <h4>6. Tiger Striped's role</h4>
      <p>Tiger Striped hosts the auction and keeps this contract copy in the Buyer's, Seller's and office portals. ${tdFlat ? "For the Tool Delivery Driver option, Tiger Striped arranges the approved independent driver, collects the flat $105 ($100 + $5 GST), keeps $20 and pays the driver $80. Tiger Striped is not the seller, buyer, carrier or escrow agent and does not guarantee the item." : "Tiger Striped is not the seller, buyer, carrier or escrow agent, does not set Canada Post's price and does not guarantee the item."} The marketplace fee shown in the sale record follows the Tiger Market rules.</p>
      <h4>7. Notices and governing law</h4>
      <p>Notices may be sent to the email addresses on file for each party or through the Tiger Market record. This contract is governed by the laws of Alberta and the federal laws of Canada that apply. If any part is unenforceable, the rest stays in force.</p>
      <h4>8. Entire agreement and electronic signatures</h4>
      <p>This contract, the listing and the delivery details above are the whole agreement between Buyer and Seller about this sale. Each party signs by typing their name and agreeing electronically through their own Tiger Market account. Both signatures are required before handover or shipping. A signed copy is saved for Buyer, Seller and the Tiger Striped office.</p>
      <div class="mk-contract-signs">
        <div><div class="tiny dim">BUYER SIGNATURE</div>${d.buyerSigned ? `<b>${esc(d.buyerSigned.name)}</b><div class="tiny dim">Signed ${esc(fmtDateTime(d.buyerSigned.at))} · agreement ${esc(d.buyerSigned.agreement)}</div>` : `<span class="small muted">Not signed yet</span>`}</div>
        <div><div class="tiny dim">SELLER SIGNATURE</div>${d.sellerSigned ? `<b>${esc(d.sellerSigned.name)}</b><div class="tiny dim">Signed ${esc(fmtDateTime(d.sellerSigned.at))} · agreement ${esc(d.sellerSigned.agreement)}</div>` : `<span class="small muted">Not signed yet</span>`}</div>
      </div>
      <p class="tiny dim">General contract template for a private Tiger Market sale. It is not legal advice. For a vehicle, high-value item or dispute, get independent legal advice. Canada Post service details are from Canada Post's published Regular Parcel and Xpresspost pages and its parcel terms, read December 30, 2026.</p>
    </div>
  </div>`;
};
var marketSettleAuction = (s2, l, { now = Date.now() } = {}) => {
  if (!l) return null;
  const bids = marketBidsOf(l);
  const win = marketLeadingBid(l);
  if (!win) return null;
  const price = round2(Number(win.amount) || 0);
  if (!(price > 0)) return null;
  const sellerPremium = marketSellerPremium(s2, l.sellerEmail);
  const fee = marketFeeFor(price, sellerPremium);
  const net = marketNetFor(price, sellerPremium);
  l.sellerPremium = sellerPremium;
  const bidTier = marketTierFor(win);
  const winEmail = String(win.bidderEmail || "");
  const winName = String(win.bidderName || "Bidder");
  if (!Array.isArray(l.bids)) l.bids = bids;
  l.status = "sold";
  l.soldAt = (/* @__PURE__ */ new Date(now)).toISOString();
  l.saleType = "auction";
  l.buyerEmail = winEmail;
  l.buyerName = winName;
  l.salePrice = price;
  l.buyerPays = price;
  l.xpDiscount = 0;
  l.xpCovered = 0;
  l.xpSpent = 0;
  l.xpSpentBy = "";
  l.xpPct = 0;
  l.xpSuperUpgrade = false;
  l.superTokens = 0;
  l.superXpSpent = 0;
  l.fee = fee;
  l.net = net;
  l.winningBidId = win.id;
  l.winningTier = win.tier;
  l.bidCount = bids.length;
  l.bids.forEach((b) => { if (b) b.status = b.id === win.id ? "won" : "outbid"; });
  const buyerOwner = win.xpKind && win.xpPartnerId ? { kind: win.xpKind, partnerId: win.xpPartnerId, crew: win.xpCrew || "" } : xpOwnerForEmail(winEmail, s2);
  const buyerEarn = buyerOwner ? xpEarnCreate({
    kind: buyerOwner.kind, partnerId: buyerOwner.partnerId, crew: buyerOwner.crew || "",
    area: "market", action: "buy", refId: l.id, name: l.title || "Market item", amount: price,
    meta: { listingId: l.id, saleType: "auction", winningBidId: win.id, winningTier: win.tier, sellerEmail: l.sellerEmail || "", buyerEmail: winEmail }
  }) : null;
  const sellerOwner = xpOwnerForEmail(l.sellerEmail, s2);
  const sellerEarn = sellerOwner ? xpEarnCreate({
    kind: sellerOwner.kind, partnerId: sellerOwner.partnerId, crew: sellerOwner.crew || "",
    area: "market", action: "sell", refId: l.id, name: l.title || "Market item", amount: price,
    meta: { listingId: l.id, saleType: "auction", winningBidId: win.id, winningTier: win.tier, sellerEmail: l.sellerEmail || "", buyerEmail: winEmail }
  }) : null;
  l.buyerXpEarned = buyerEarn ? buyerEarn.xp : 0;
  l.buyerXpEarnId = buyerEarn ? buyerEarn.id : "";
  l.sellerXpEarned = sellerEarn ? sellerEarn.xp : 0;
  l.sellerXpEarnId = sellerEarn ? sellerEarn.id : "";
  addAudit({ action: "Market auction closed", subject: l.id, outcome: `${l.title || "Item"} · highest bid ${money(price)} from ${winName} · ${bidTier.label} · ${bids.length} bid${bids.length === 1 ? "" : "s"} · Tiger fee ${money(fee)}${sellerPremium ? " (Tiger Premium seller 3%)" : ""} · seller keeps ${money(net)}${buyerEarn ? ` · buyer +${numFmt(buyerEarn.xp)} XP` : ""}${sellerEarn ? ` · seller +${numFmt(sellerEarn.xp)} XP` : ""}` });
  return { listing: l, bid: win, amount: price, fee, net, bidTier, buyerEarn, sellerEarn };
};
var marketSweepAuctions = (s2, { now = Date.now() } = {}) => {
  const m = marketStore(s2);
  let changed = false;
  const winners = [];
  m.listings.forEach((l) => {
    if (!l || l.status === "sold") return;
    if (!Array.isArray(l.bids)) l.bids = [];
    const end = marketAuctionEnds(l);
    if (end > now) return;
    const bids = marketBidsOf(l);
    if (!bids.length) {
      const prev = l.auctionEndsAt || "";
      l.auctionEndsAt = (/* @__PURE__ */ new Date(now + MARKET_AUCTION_HOURS * 3600 * 1000)).toISOString();
      l.round = (Number(l.round) || 0) + 1;
      if (prev !== l.auctionEndsAt) {
        addAudit({ action: "Market auction extended", subject: l.id, outcome: `${l.title || "Item"} · no bids when the clock ran out · another ${MARKET_AUCTION_HOURS} hours on the block` });
        changed = true;
      }
      return;
    }
    const won = marketSettleAuction(s2, l, { now });
    if (won) {
      changed = true;
      winners.push(won);
    }
  });
  return { changed, winners };
};

function marketPage(param) {
  const s2 = get();
  const payReturn = marketReadPayReturn();
  if (payReturn) {
    try { history.replaceState(null, "", "#/market"); } catch {}
    setTimeout(() => marketHandleStripeReturn(payReturn), 0);
  }
  const guest = Boolean(s2.auth?.signedOut || !s2.auth?.onboarded);
  const m = marketStore(s2);
  const sweep = guest ? { changed: false, winners: [] } : marketSweepAuctions(s2);
  if (sweep.changed) save();
  if (sweep.winners.length && typeof openMarketWinCut === "function") openMarketWinCut(marketWinnerDetail(sweep.winners[sweep.winners.length - 1]));
  const me = marketMe(s2);
  const office = ["admin", "sales"].includes(s2.role);
  const isPremium = typeof premiumIsActive === "function" && premiumIsActive(s2);
  const premiumNote = `<div class="note mb18" id="${isPremium ? "market-premium-active" : "market-premium-upsell"}">${icon("star")} <b>${isPremium ? "Tiger Premium seller fee on." : "Tiger Premium members keep more."}</b> ${isPremium ? "Your Tiger Market seller fee is 3% instead of 5%: you keep 97% of every sale." : "Premium members pay a 3% market seller fee instead of 5% and keep 97% of every sale."} <a href="#/premium">${isPremium ? "Manage Tiger Premium" : "See Tiger Premium"}</a></div>`;
  const spender = xpSpender(s2);
  const upgradeTokens = spender ? superUpgradeTokens(spender.kind, spender.partnerId) : 0;
  const wanted = String(param || "").trim().toLowerCase().replace(/-/g, " ");
  const cat = MARKET_CATEGORIES.find((c) => c.toLowerCase() === wanted) || "";
  const q = marketQuery.trim().toLowerCase();
  const live = m.listings.filter((l) => l && l.status !== "sold");
  const shown = live
    .filter((l) => !cat || l.category === cat)
    .filter((l) => !q || `${l.title || ""} ${l.note || ""} ${l.category || ""} ${l.sellerName || ""}`.toLowerCase().includes(q))
    .sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
  const mine = m.listings.filter((l) => l && marketSameEmail(l.sellerEmail, me.email)).sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
  const sold = m.listings.filter((l) => l && l.status === "sold");
  const soldToday = sold
    .filter((l) => isoDate(l.soldAt) === todayISO())
    .sort((a, b) => String(b.soldAt || "").localeCompare(String(a.soldAt || "")));
  const soldTodayTotal = round2(soldToday.reduce((n, l) => n + (Number(l.salePrice ?? l.price) || 0), 0));
  const fees = round2(sold.reduce((n, l) => n + (Number(l.fee) || 0), 0));
  const sellers = [...new Set(live.map((l) => String(l.sellerEmail || "")))].filter(Boolean).length;
  const stats = marketAuctionStats(m);
  const myBids = marketMyBids(m, me.email);
  const dealRows = guest ? [] : m.listings.filter((l) => l && l.status === "sold" && (marketSameEmail(l.buyerEmail, me.email) || marketSameEmail(l.sellerEmail, me.email) || office)).sort((a, b) => String(b.soldAt || "").localeCompare(String(a.soldAt || "")));
  const dealRow = (l) => {
    const isSeller = marketSameEmail(l.sellerEmail, me.email);
    const isBuyer = marketSameEmail(l.buyerEmail, me.email);
    const role = isSeller && isBuyer ? "Buyer & seller" : isSeller ? "Seller" : isBuyer ? "Buyer" : "Office view";
    const info = marketDeliveryInfo(l);
    const st = marketDeliveryStatus(l);
    const chatCount = marketChatOf(l).length;
    const other = isSeller && !isBuyer ? `to ${l.buyerName || l.buyerEmail || "buyer"}` : isBuyer && !isSeller ? `from ${l.sellerName || l.sellerEmail || "seller"}` : `${l.sellerName || "seller"} → ${l.buyerName || "buyer"}`;
    return `<div class="mk-delivery-row" data-listing-id="${esc(l.id)}" data-delivery-method="${esc(info?.method || "")}" data-signed="${st.signed}" data-delivery-status="${esc(st.label)}" data-chat-count="${chatCount}">
      <div class="mk-delivery-main"><b>${esc(l.title || "Item")}</b><div class="tiny dim">${esc(role)} · sold ${esc(fmtDate(l.soldAt))} · ${money(l.salePrice ?? l.price)} · ${esc(other)} · chat messages: ${chatCount}</div>
      <div class="tiny mt4">${icon("truck")} ${esc(info?.methodLabel || "Delivery option not chosen")} · <b>${esc(info?.priceLabel || "Choose delivery option")}</b> · Buyer signature: ${info?.buyerSigned ? `signed ${esc(fmtDate(info.buyerSigned.at))}` : "waiting"} · Seller signature: ${info?.sellerSigned ? `signed ${esc(fmtDate(info.sellerSigned.at))}` : "waiting"}</div></div>
      <div class="right flex gap6 wrap">${badge(st.label, st.tone)}${info?.method === "td_driver" ? "" : `<button type="button" class="btn xs primary" data-action="market-ship-td-open" data-id="${esc(l.id)}">${icon("truck")}Use Tool Delivery Driver</button>`}<button type="button" class="btn xs ${!info?.method ? "primary" : "ghost"}" data-action="market-ship-open" data-id="${esc(l.id)}">${icon("truck")}Delivery options</button><button type="button" class="btn xs ${st.ready && !st.fullySigned ? "primary" : "ghost"}" data-action="market-contract-open" data-id="${esc(l.id)}">${icon("file")}Contract &amp; sign</button></div>
    </div>`;
  };
  const chip = (label, href, on) => `<a class="ts-chip mk-chip${on ? " on" : ""}" href="${href}">${esc(label)}</a>`;
  const tierCard = (t) => {
    const reward = marketRewardText(t);
    return `<div class="mk-tier-card mk-tier-card-${t.id}" data-tier="${t.id}">
    <div class="between wrap" style="gap:6px"><b>${esc(t.label)}</b>${marketTierBadge(t)}</div>
    <div class="tiny dim">${esc(t.tierLabel)} · ${esc(t.blurb)}</div>
    <div class="mk-tier-line"><span>Pay per bid</span><b>${esc(t.costLabel)}</b></div>
    <div class="mk-tier-line"><span>Bidder reward</span><b>${reward ? `+${esc(reward)}` : "No XP reward"}</b></div>
    <div class="mk-tier-line"><span>Tiger Striped keeps</span><b>${esc(t.profitLabel)} profit</b></div>
  </div>`;
  };
  const card = (l) => {
    const bids = marketBidsOf(l);
    const lead = marketLeadingBid(l);
    const endIso = new Date(marketAuctionEnds(l)).toISOString();
    const mineSeller = marketSameEmail(l.sellerEmail, me.email);
    const sellerPremium = marketSellerPremium(s2, l.sellerEmail);
    const recent = bids.slice().sort((a, b) => String(b.at || "").localeCompare(String(a.at || ""))).slice(0, 3);
    const topMoney = lead ? round2(Number(lead.amount) || 0) : round2(Number(l.price) || 0);
    const leadRank = Number(lead?.tierRank) || 0;
    const nextTierText = lead && leadRank < 4 ? ` or match ${money(topMoney)} with ${leadRank < 2 ? "a higher tier (Super XP, token or money)" : leadRank < 3 ? "a token or money" : "a money bid"}` : "";
    return `<article class="mk-card${bids.length ? " mk-card-live" : ""}" data-listing-id="${esc(l.id)}" data-bids="${bids.length}" data-top-bid="${topMoney}">
    <div class="mk-photo${l.photo ? "" : " no-photo"}">${marketFresh(l) ? `<span class="mk-new">Just listed</span>` : ""}<span class="mk-live-ribbon"><span class="mk-dot" aria-hidden="true"></span>Live auction</span>${l.photo ? `<img src="${l.photo}" alt="${esc(l.title || "Item")}" loading="lazy" decoding="async" />` : `<span class="mk-photo-empty">${icon("money")}${esc(l.category || "Other")}</span>`}</div>
    <div class="mk-body">
      <div class="mk-meta">${badge(l.category || "Other", "muted")}${badge(l.condition || "Used", "muted")}${bids.length ? badge(`${bids.length} bid${bids.length === 1 ? "" : "s"}`, "tiger") : badge("No bids yet", "muted")}</div>
      <h3 class="mk-title">${esc(l.title || "Item")}</h3>
      <p class="mk-note">${esc(String(l.note || "").slice(0, 160))}</p>
      <div class="mk-bidbox">
        <div class="mk-lead${lead ? "" : " mk-lead-empty"}">
          <span class="mk-lead-label">${lead ? "Top bid" : "Starting bid (floor)"}</span>
          <span class="mk-lead-amt">${money(topMoney)}</span>
          ${lead ? `${marketTierBadge(marketTierFor(lead))}<span class="mk-lead-who">${esc(lead.bidderName || "Bidder")} leads</span>` : `<span class="mk-bidcount">Be the first bid</span>`}
        </div>
        <div class="mk-clockrow">${icon("clock")}<span><b data-countdown="${endIso}">${esc(countdown(endIso))}</b> left</span><span class="mk-clock-sep">·</span><span>Highest dollar wins</span></div>
        ${lead ? `<div class="tiny dim mk-next-bid">Next: bid more than ${money(topMoney)}${nextTierText}.</div>` : ""}
        ${recent.length ? `<div class="mk-bids-mini">${recent.map((b) => `<div class="mk-bid-row"><span><b>${esc(b.bidderName || "Bidder")}</b> ${marketTierBadge(marketTierFor(b))}</span><span class="num">${money(b.amount)}</span></div>`).join("")}</div>` : ""}
      </div>
      <div class="mk-price">${money(topMoney)}<span class="mk-fee">${lead ? "Top bid" : "Starting bid (floor)"}${l.floorBoost ? ` · floor +${marketBoostPct(l.floorBoost.pct)}` : ""} · Tiger cut ${money(marketFeeFor(topMoney, sellerPremium))}${sellerPremium ? " · Premium 3%" : ""}</span></div>
      <div class="tiny dim mk-rate">${icon("star")}Bid fees: ${numFmt(MARKET_BID_TIERS[0].cost)} XP · ${numFmt(MARKET_BID_TIERS[1].cost)} Super XP · 1 token · ${esc(MARKET_BID_TIERS[3].costLabel)} by e-Transfer or Stripe · buying and selling earn ${esc(XP_TRADE_RATE_TEXT)}</div>
      <div class="tiny dim mk-stock mk-stock-only" data-market-stock="${marketStockOf(l) === null ? "" : marketStockOf(l)}">${icon("archive")}Stock: ${esc(marketStockText(l))}</div>
      <div class="tiny dim">${esc(l.sellerName || "Crew")} · ${esc(marketRoleLabel(l.sellerRole))}${l.city ? ` · ${esc(l.city)}` : ""}</div>
      ${guest ? "" : (() => {
        const chat = marketChatOf(l);
        const chatShown = chat.slice(-2);
        return `<div class="mk-chat" data-chat-count="${chat.length}">
          <div class="between wrap" style="gap:6px"><span class="tiny dim">${icon("chat")}Live auction chat · ${chat.length}</span><button type="button" class="btn xs ghost" data-action="market-chat-open" data-id="${esc(l.id)}">Open</button></div>
          ${chatShown.length ? `<div class="mk-chat-lines">${chatShown.map((msg) => `<div class="mk-chat-line"><b>${esc(msg.byName || "Member")}${msg.byRole && msg.byRole !== "member" ? ` <span class="tiny dim">${esc(marketChatRoleLabel(msg.byRole))}</span>` : ""}</b> <span>${esc(msg.text)}</span></div>`).join("")}</div>` : `<div class="tiny dim mk-chat-empty">Ask about the item, condition or pickup while the auction runs.</div>`}
          <form class="mk-chat-form" data-action="market-chat-send" data-id="${esc(l.id)}"><input id="mk-chat-${esc(l.id)}" type="text" maxlength="400" placeholder="Message this live auction" aria-label="Live auction chat message" autocomplete="off" /><button class="btn xs primary" type="submit">${icon("send")}Send</button></form>
        </div>`;
      })()}
      <div class="btn-row mt10">
        ${guest
          ? `<a class="btn primary sm" href="#/customer">${icon("user")}Create a customer account to bid or buy</a>`
          : mineSeller
          ? (bids.length
            ? `<button class="btn primary sm" data-action="market-auction-close" data-id="${esc(l.id)}">${icon("gavel")}Close &amp; award</button>`
            : `<span class="badge muted">${icon("gavel")}Your auction${l.floorBoost ? ` · floor +${marketBoostPct(l.floorBoost.pct)}` : ""}</span>${l.floorBoost ? "" : `<button class="btn ghost sm" data-action="market-floor-open" data-id="${esc(l.id)}">${icon("star")}Raise floor</button>`}`)
          : `<button class="btn primary sm" data-action="market-bid-open" data-id="${esc(l.id)}">${icon("gavel")}${bids.length ? "Bid higher" : "Place a bid"}</button>
             ${bids.length ? "" : `<button class="btn ghost sm" data-action="market-buy-open" data-id="${esc(l.id)}">${icon("money")}Buy now · ${money(l.price)}</button>`}`}
        ${guest ? "" : `<button class="btn ghost sm" data-action="market-open" data-id="${esc(l.id)}">Details</button>`}
      </div>
    </div>
  </article>`;
  };
  const myRow = (l) => {
    const waiting = Array.isArray(l.questions) ? l.questions.filter((q) => q && !q.reply).length : 0;
    const bids = marketBidsOf(l);
    const lead = marketLeadingBid(l);
    const endIso = new Date(marketAuctionEnds(l)).toISOString();
    return `<div class="mk-mine-row">
    <div class="mk-mine-main"><b>${esc(l.title || "Item")}</b><span class="tiny dim">${esc(l.category || "")} · listed ${esc(fmtDate(l.at))}${l.status === "sold" ? ` · sold ${esc(fmtDate(l.soldAt))}` : bids.length ? ` · ${bids.length} bid${bids.length === 1 ? "" : "s"} · top ${money(lead ? lead.amount : l.price)} · ${esc(countdown(endIso))} left` : ` · starting ${money(l.price)} · ${esc(countdown(endIso))} left`}</span>
      ${l.status === "sold" ? `<span class="tiny">Bought by ${esc(l.buyerName || "a crew member")}${l.buyerEmail ? ` · ${esc(l.buyerEmail)}` : ""} · you keep ${money(l.net)}${Number(l.xpCovered) > 0 ? ` · Tiger Striped covered ${money(l.xpCovered)} with XP` : ""}${Number(l.sellerXpEarned) > 0 ? ` · you earned ${numFmt(l.sellerXpEarned)} XP` : ""}</span>` : ""}
    </div>
    <div class="right">${waiting ? badge(`${waiting} question${waiting === 1 ? "" : "s"}`, "tiger") : ""}${l.status === "sold" ? "" : badge(`Stock: ${marketStockText(l)}`, marketStockOf(l) === null ? "muted" : marketStockOf(l) <= 0 ? "muted" : marketStockOf(l) <= 3 ? "warn" : "ok")}<span class="mk-price sm">${money(l.status === "sold" ? l.salePrice || l.price : lead ? lead.amount : l.price)}</span>
      ${l.status === "sold" ? badge("Sold", "ok") : bids.length ? `<button class="btn xs primary" data-action="market-auction-close" data-id="${esc(l.id)}">${icon("gavel")}Close &amp; award</button><button class="btn xs ghost" data-action="market-stock-open" data-id="${esc(l.id)}">${icon("archive")}Edit stock</button>` : `${l.floorBoost ? "" : `<button class="btn xs ghost" data-action="market-floor-open" data-id="${esc(l.id)}">Raise floor</button>`}<button class="btn xs ghost" data-action="market-stock-open" data-id="${esc(l.id)}">${icon("archive")}Edit stock</button><button class="btn xs ghost" data-action="market-remove" data-id="${esc(l.id)}">Remove</button>`}
    </div>
  </div>`;
  };
  const myBidRow = ({ listing: l, bid: b, state }) => {
    const tier = marketTierFor(b);
    const stateBadge = state === "leading" ? badge("Leading", "ok") : state === "won" ? badge("Won", "ok") : state === "outbid" ? badge("Outbid", "muted") : badge("Lost", "muted");
    return `<div class="mk-mine-row mk-mybid-row" data-listing-id="${esc(l.id)}" data-bid-id="${esc(b.id)}" data-state="${esc(state)}">
      <div class="mk-mine-main"><b>${esc(l.title || "Item")}</b><span class="tiny dim">${money(b.amount)} · ${marketTierBadge(tier)} · ${esc(fmtDateTime(b.at || ""))} · ${marketRewardText(tier) ? `reward +${esc(marketRewardText(tier))}` : "no XP reward"}</span></div>
      <div class="right">${stateBadge}<button class="btn xs ghost" data-action="market-open" data-id="${esc(l.id)}">View</button></div>
    </div>`;
  };
  const stockRow = (l) => {
    const n = marketStockOf(l);
    const bids = marketBidsOf(l);
    const sold = l.status === "sold";
    const endIso = new Date(marketAuctionEnds(l)).toISOString();
    return `<div class="mk-stock-row" data-listing-id="${esc(l.id)}" data-market-stock="${n === null ? "" : n}" data-status="${sold ? "sold" : "live"}">
      <div class="mk-stock-main"><b>${esc(l.title || "Item")}</b><div class="tiny dim">${esc(l.category || "Other")} · ${esc(l.sellerName || "Crew")} · ${sold ? `Sold ${esc(fmtDate(l.soldAt))}` : bids.length ? `${bids.length} bid${bids.length === 1 ? "" : "s"} · ${esc(countdown(endIso))} left` : `Starts ${money(l.price)} · ${esc(countdown(endIso))} left`}</div></div>
      <div class="mk-stock-right">${sold ? badge("Sold", "muted") : badge("Live", "tiger")}${badge(`Stock: ${marketStockText(l)}`, n === null ? "muted" : n <= 0 ? "muted" : n <= 3 ? "warn" : "ok")}${sold ? "" : `<button class="btn xs ghost" data-action="market-stock-open" data-id="${esc(l.id)}">${icon("archive")}Edit stock</button>`}</div>
    </div>`;
  };
  return {
    title: "Tiger Market",
    eyebrow: "Live auction",
    html: `
    <div class="ts-page mk-page">
      <header class="ts-deck mk-hero mk-auction-hero">
        <div class="ts-stripe" aria-hidden="true"></div>
        <div class="ts-deck-inner">
          <div class="mk-hero-copy">
            <div class="ts-kicker">${icon("gavel")}Tiger Market · live auction</div>
            <h1 class="ts-wordmark">Going, going, <span class="mk-gold">gone!</span></h1>
            <p class="ts-lede">An old-school auction for the tools, gear and parts the crews, partners, customers and the sales desk actually use. Every listing sets a <b>floor</b> (the seller's starting bid) and runs for ${MARKET_AUCTION_HOURS} hours. The seller can raise the floor once before the first bid: XP +3%, Super XP +5.5%, or a token to the 8% maximum on floors under $2,000. Bid any dollar amount, as often as you like: <b>the highest dollar wins</b>. Pay each bid with XP, Super XP, a super token or money by Interac e-Transfer or Stripe card. XP tiers pay you a reward at once; every fee keeps a profit for Tiger Striped. A bid in the last ${MARKET_AUCTION_EXTEND_MINUTES} minutes adds ${MARKET_AUCTION_EXTEND_MINUTES} minutes to the clock.</p>
            <div class="ts-herorow">
              <span class="ts-chip mk-chip live"><span class="mk-dot" aria-hidden="true"></span>${live.length} live auction${live.length === 1 ? "" : "s"}</span>
              <span class="ts-chip">${icon("gavel")}${stats.bids} bid${stats.bids === 1 ? "" : "s"} placed</span>
              <span class="ts-chip">${icon("shield")}5% to Tiger Striped · 3% for Tiger Premium sellers</span>
              ${guest || me.role === "customer" ? "" : `<span class="ts-chip">${icon("star")}Tiger bid profit ${numFmt(stats.xpProfit)} XP + ${numFmt(stats.superXpProfit)} Super XP + ${money(stats.moneyProfit)}</span>`}
            </div>
          </div>
          <div class="mk-hero-stage">
            <img class="mk-hero-img" src="./icons/market-hero-white-tiger.webp?v=market4" alt="A white tiger holding a solid wooden TIGER STRIPED sign in its mouth" width="1200" height="648"  loading="lazy" decoding="async"/>
            <span class="mk-stage-gavel" aria-hidden="true">${icon("gavel")}</span>
            <span class="mk-stage-tag">Highest dollar wins</span>
          </div>
        </div>
      </header>

      ${phoneDeck(shown.slice(0, 12).map((l) => {
        const deckBids = marketBidsOf(l);
        const deckLead = marketLeadingBid(l);
        const deckTop = deckLead ? round2(Number(deckLead.amount) || 0) : round2(Number(l.price) || 0);
        const deckEnd = new Date(marketAuctionEnds(l)).toISOString();
        return {
          ...(guest ? { href: "#/customer" } : { action: "market-open", id: esc(l.id) }),
          image: esc(l.photo || ""),
          compact: true,
          tags: `${badge(l.category || "Other", "muted")}${badge(l.condition || "Used", "muted")}${deckBids.length ? badge(`${deckBids.length} bid${deckBids.length === 1 ? "" : "s"}`, "tiger") : badge("No bids yet", "muted")}`,
          title: esc(l.title || "Item"),
          sub: `${esc(l.sellerName || "Crew")} \xB7 ${esc(marketRoleLabel(l.sellerRole))}${l.city ? ` \xB7 ${esc(l.city)}` : ""}`,
          value: money(deckTop),
          valueKey: deckLead ? "Top bid" : "Starting bid",
          lines: [["Lot", esc(l.id || "")], ["Condition", esc(l.condition || "Used")], ["Stock", esc(marketStockText(l)), "mk-stock-only"]],
          metaKey: "Time left",
          meta: esc(countdown(deckEnd)),
          cta: guest ? "Create an account to bid" : deckBids.length ? "Bid higher" : "View lot"
        };
      }), "Swipe for the next live auction")}

      <div class="mk-band" aria-hidden="true"><div class="mk-band-track">${Array(2).fill(`<span>Highest dollar wins</span><span>✦</span><span>Unlimited bids</span><span>✦</span><span>XP · Super XP · Super tokens · Money by e-Transfer or Stripe</span><span>✦</span><span>Going, going, gone</span><span>✦</span>`).join("")}</div></div>

      ${guest ? `<div class="note mb18" id="market-guest-note">${icon("user")} <b>Browsing only.</b> Everyone can look through Tiger Market. Make a customer account to bid, buy or start an auction. <a class="btn xs primary" href="#/customer">Create a customer account</a></div>` : ""}
      ${premiumNote}

      ${soldToday.length ? `<section class="mk-soldbar" aria-label="Sold today">
        <div class="mk-soldbar-head"><span class="mk-sold-dot" aria-hidden="true"></span><b>Sold today</b><span class="tiny dim">${soldToday.length} item${soldToday.length === 1 ? "" : "s"} · ${money(soldTodayTotal)}</span></div>
        <div class="mk-sold-track">${soldToday.map((l) => `<div class="mk-sold-pill"><b>${esc(l.title || "Item")}</b><span class="mk-sold-price">${money(Number(l.salePrice ?? l.price) || 0)}</span>${l.winningBidId ? marketTierBadge(l.winningTier) : ""}<span class="tiny dim">${esc(fmtTime(l.soldAt))}</span></div>`).join("")}</div>
      </section>` : ""}

      ${spender ? `<section class="card mb18 mk-xp-offer" id="market-xp-offer" data-xp-available="${spender.available}" data-xp-cost="${XP_MARKET_DISCOUNT.cost}" data-max-price="${XP_MARKET_DISCOUNT.maxPrice}" data-ready="${spender.available >= XP_MARKET_DISCOUNT.cost ? "1" : "0"}" data-super-tokens="${upgradeTokens}">
        <div class="card-head"><h3>${icon("star")}XP off at the market</h3><div class="right flex gap8 wrap">${badge(`${numFmt(spender.available)} XP available`, "tiger")}${superTokenChipHtml(spender.kind, spender.partnerId, "market-super-tokens")}</div></div>
        <div class="small muted">Spend ${numFmt(XP_MARKET_DISCOUNT.cost)} XP on one market purchase priced up to ${money(XP_MARKET_DISCOUNT.maxPrice)}. Tiger Striped covers 5% of the purchase (up to ${money(XP_MARKET_DISCOUNT.maxDiscount)}). You pay 95%; the seller still gets the full listed price.</div>
        <div class="mt8">${spender.available >= XP_MARKET_DISCOUNT.cost ? badge("Ready to use at checkout", "ok") : badge(`Need ${numFmt(XP_MARKET_DISCOUNT.cost - spender.available)} more XP`, "muted")}</div>
        ${upgradeTokens >= 1 ? `<div class="note mt10" id="market-xp-super-note" data-super-tokens="${upgradeTokens}">${icon("star")} <b>Super XP upgrade:</b> add 1 super token (${numFmt(SUPER_TOKEN_XP)} Super XP) when you spend ${numFmt(XP_MARKET_DISCOUNT.cost)} XP and Tiger Striped covers 10% of the purchase, up to ${money(XP_MARKET_SUPER_UPGRADE.maxDiscount)}. You have ${superTokensWord(upgradeTokens)} to upgrade with.</div>` : ""}
        <div class="tiny dim mt8">This uses the same ${spender.kind === "crew" ? "crew" : spender.kind === "sales" ? "sales associate" : "partner"} XP as the profile rewards. Career XP and rank stay the same. Regular XP also works as the lowest bid tier: ${numFmt(MARKET_BID_TIERS[0].cost)} XP per auction bid.</div>
      </section>` : ""}

      <div class="mk-toolbar">
        <form class="mk-search" data-action="market-search">
          <input id="mk-q" type="search" value="${esc(marketQuery)}" placeholder="Search tools, gear, parts" aria-label="Search the market" />
          <button class="btn" type="submit">${icon("search")}Search</button>
        </form>
        ${guest ? `<a class="btn primary mk-sell" href="#/customer">${icon("user")}Create an account to sell</a>` : `<button class="btn primary mk-sell" data-action="market-sell">${icon("plus")}Start an auction</button>`}
      </div>
      <div class="mk-chips">${chip("All", "#/market", !cat)}${MARKET_CATEGORIES.map((c) => chip(c, `#/market/${encodeURIComponent(c.toLowerCase().replace(/\s+/g, "-"))}`, c === cat)).join("")}</div>

      <div class="mk-board-head"><h2>${icon("gavel")}Live on the auction block</h2><span class="tiny dim">${shown.length} lot${shown.length === 1 ? "" : "s"} · highest dollar wins · unlimited bids</span></div>
      ${shown.length ? `<div class="mk-grid">${shown.map(card).join("")}</div>` : `<div class="card mt14">${emptyState(cat || q ? "Nothing matches that yet" : "The auction block is empty", cat || q ? "Try another category or clear the search." : "Start the first auction: tools, materials, a trailer, safety gear.", cat || q ? { icon: "search", href: "#/market", label: "Show everything" } : guest ? { icon: "user", href: "#/customer", label: "Create a customer account" } : { icon: "gavel", action: "market-sell", label: "Start the first auction" })}</div>`}

      ${myBids.length ? `<section class="card mt18" id="market-my-bids">
        <div class="card-head"><h3>${icon("gavel")}Your bids</h3><div class="right">${badge(`${myBids.filter((x) => x.state === "leading").length} leading`, "ok")}${badge(`${myBids.length} bid${myBids.length === 1 ? "" : "s"} in all`, "muted")}</div></div>
        <div class="mk-mine">${myBids.slice(0, 12).map(myBidRow).join("")}</div>
        ${myBids.length > 12 ? `<div class="tiny dim mt8">Showing the newest 12 of ${myBids.length} bids.</div>` : ""}
      </section>` : ""}

      ${mine.length ? `<section class="card mt18">
        <div class="card-head"><h3>${icon("archive")}Your auctions</h3><div class="right">${badge(`${mine.filter((l) => l.status !== "sold").length} live · ${mine.filter((l) => l.status === "sold").length} sold`, "muted")}</div></div>
        <div class="mk-mine">${mine.slice(0, 20).map(myRow).join("")}</div>
      </section>` : ""}

      ${dealRows.length ? `<section class="card mt18" id="market-deliveries" data-count="${dealRows.length}">
        <div class="card-head"><h3>${icon("truck")}${office ? "Sold items · delivery contracts" : "Your purchases & sales · delivery contracts"}</h3><div class="right">${badge(`${dealRows.length} sold item${dealRows.length === 1 ? "" : "s"}`, "muted")}</div></div>
        <div class="small muted">After an item sells, choose pickup, drop off, Canada Post Regular Parcel or Canada Post Xpresspost. Both sides enter their name and address. Canada Post shipping is TBD via Canada Post until the quote. Both parties sign the buy and sell and delivery option contract; each signed copy stays here, with the office copy in the Market ledger.</div>
        <div class="mk-deliveries mt12">${dealRows.map(dealRow).join("")}</div>
      </section>` : ""}

      ${office && !guest ? `<details class="card fold ts-stock-fold mk-stock-fold mt18" id="market-stock" data-live="${live.length}" data-sold="${sold.length}">
        <summary id="mk-stock-toggle"><h3>${icon("archive")}Market stock</h3><div class="right flex gap8 wrap">${badge(`${live.length} live`, "tiger")}${badge(`${sold.length} sold`, "muted")}${badge(`${m.listings.length} listing${m.listings.length === 1 ? "" : "s"}`, "muted")}</div></summary>
        <div class="fold-body">
          <div class="ts-stock-panel" id="market-stock-list" data-listings="${m.listings.length}">
            <div class="card-head"><h3>${icon("archive")}Listings and stock</h3><div class="right">${badge(`${m.listings.length} listing${m.listings.length === 1 ? "" : "s"}`, "muted")}</div></div>
            <div class="small muted">Stock counts show on the Market listing cards and the phone swipe deck while this bar is open. Close the bar and the stock counts hide again. The seller sets the stock count when they start the auction and can change it any time from Edit stock. Listings started before stock was added show Not counted.</div>
            ${m.listings.length ? `<div class="col gap8 mt12">${[...live, ...sold].map(stockRow).join("")}</div>` : `<div class="small muted mt12">No listings yet. Stock counts appear here as soon as someone starts an auction.</div>`}
          </div>
        </div>
      </details>` : ""}

      <section class="grid g-2-1 mt18">
        <div class="card mk-rules-card" id="market-auction-rules">
          <div class="card-head"><h3>${icon("file")}Market auction rules</h3><div class="right">${badge("Highest dollar wins", "tiger")}</div></div>
          <div class="mk-rules-list">
            ${[
        `Every listing is a live auction. The seller sets a <b>floor</b>: the starting bid and the lowest dollar the first bid can reach. The clock runs ${MARKET_AUCTION_HOURS} hours. If a bid lands in the last ${MARKET_AUCTION_EXTEND_MINUTES} minutes, the clock adds ${MARKET_AUCTION_EXTEND_MINUTES} minutes.`,
        `<b>Floor boosts are for the seller only, once per listing, before the first bid.</b> The seller can raise the floor with XP (+3%, 250 XP), Super XP (+5.5%, 425 Super XP), or 1 super token to the 8% maximum (floors under $2,000 only). Once one bid is in, the floor is locked. A floor can never be lowered, and a boosted floor cannot pass ${money(MARKET_FLOOR_MAX)}.`,
        `<b>Bid boosts are optional and only for outbidding the current leader.</b> A bidder can add one boost to one bid: XP +3% (250 XP), Super XP +5.5% (425 Super XP), or 2 super tokens for +8% (bids under $2,000 only). One boost per bid. No stacking. No boost on a first bid. No boost on your own leading bid. The base bid must already beat the top bid before the boost is added. The boost fee is charged at once and is not refunded if you are outbid.`,
        `<b>No loopholes.</b> A boosted bid cannot exceed ${money(MARKET_FLOOR_MAX)}. A boost cannot be added, moved or cashed out after a bid is placed. A seller cannot bid on their own item or boost the floor after a bid is in. Boosts pay no reward XP: the full boost fee goes to Tiger Striped.`,
        `<b>Highest dollar wins.</b> Bid any dollar amount at or above the starting bid (or above the top bid). The highest dollar when the clock runs out takes the item. Bid as many times as you like — <b>unlimited bids</b>.`,
        `<b>Ties go up a tier.</b> At the same dollar, a money bid beats a token bid, a token bid beats a Super XP bid, and a Super XP bid beats an XP bid. At the same tier and dollar, the earlier bid stays ahead. Matching the top bid only beats it with a higher tier; otherwise bid a higher dollar.`,
        `<b>Four bid tiers, one fee per bid.</b> XP bid is the lowest tier: ${numFmt(MARKET_BID_TIERS[0].cost)} XP per bid. Super XP bid is the middle tier: ${numFmt(MARKET_BID_TIERS[1].cost)} Super XP per bid. Token bid is the high tier: 1 super token (${numFmt(SUPER_TOKEN_XP)} Super XP) per bid. Money bid is the top tier: ${MARKET_BID_TIERS[3].costLabel} (${money(MARKET_BID_TIERS[3].costBase)} + 5% GST) per bid by Interac e-Transfer or Stripe card. At the same dollar a money bid beats every lower tier.`,
        `<b>Both sides profit.</b> Every XP bid pays the bidder a reward at once: ${MARKET_BID_TIERS[0].rewardXp} XP on an XP bid, ${MARKET_BID_TIERS[1].rewardSuperXp} Super XP on a Super XP bid, or ${MARKET_BID_TIERS[2].rewardSuperXp} Super XP on a token bid. A money bid pays no XP reward. Tiger Striped keeps the rest of each fee as profit for running the auction: ${MARKET_BID_TIERS[0].profitLabel}, ${MARKET_BID_TIERS[1].profitLabel}, ${MARKET_BID_TIERS[2].profitLabel} or ${MARKET_BID_TIERS[3].profitLabel} per bid (the money bid fee includes GST).`,
        `<b>Bid fees are not refunded</b> if you are outbid. The reward lands as soon as you bid, win or lose. When an auction settles, the winner and the seller still earn ${esc(XP_TRADE_RATE_TEXT)} on the winning bid.`,
        `<b>Who can pay with what.</b> Partners, sales associates and crew can use regular XP. Any signed-in account can use Super XP, a super token or a money bid. Customers and owners can buy Super XP into their own wallet. Money bids are paid by Interac e-Transfer to ${esc(MARKET_ETRANSFER_EMAIL)} or by Stripe card; a Stripe bid is placed after Stripe confirms the payment. XP boosts and floor boosts stay XP, Super XP or super tokens, so a money bid cannot add a boost. The seller cannot bid on their own item and cannot remove it once bids are in.`,
        `<b>Closing.</b> The highest bid wins when the clock runs out. The seller or the office can also close the auction early once at least one bid is in. The winner pays the seller directly and Tiger Striped records the sale and its 5% cut. <b>Tiger Premium sellers pay 3% instead of 5%</b> and keep 97% of the sale. Before the first bid, a buyer can still take the item with Buy now at the starting price.`
      ].map((x, i) => `<div class="mk-rule"><span class="mk-rule-n">${i + 1}</span><span class="small">${x}</span></div>`).join("")}
          </div>
          <div class="mk-tier-grid mt14">${MARKET_BID_TIERS.map(tierCard).join("")}</div>
          <div class="note mt12">${icon("shield")} Keep it personal: this board is for your own tools and gear, not company stock, customer property or anything that needs a warranty. The office can remove a listing. Tiger Striped never takes the buyer's money: the winner pays the seller by e-transfer or cash on pickup, and the office marks the 5% collected in the market ledger.</div>
        </div>
        <div class="col gap16">
          ${guest || me.role === "customer" ? "" : `<div class="card mk-fee-card" id="market-auction-profit" data-xp-profit="${stats.xpProfit}" data-super-xp-profit="${stats.superXpProfit}" data-money-profit="${stats.moneyProfit}" data-bids="${stats.bids}">
            <div class="card-head"><h3>${icon("chart")}Tiger Striped's cut</h3></div>
            <div class="mk-big">${money(fees)}</div>
            <div class="tiny dim">5% recorded from ${sold.length} sale${sold.length === 1 ? "" : "s"} on the board${stats.auctionSales ? ` · ${stats.auctionSales} won at auction` : ""} · 3% for Tiger Premium sellers.</div>
            <div class="receipt mt14">
              ${kv("Bid fees collected", `${stats.bids} bid${stats.bids === 1 ? "" : "s"} · ${stats.xpBids} XP · ${stats.superBids} Super XP · ${stats.tokenBids} token · ${stats.moneyBids} money`)}
              ${kv("Bidder rewards paid", `${numFmt(stats.rewardXp)} XP · ${numFmt(stats.rewardSuperXp)} Super XP`)}
              ${kv("Profit from bid fees", `${numFmt(stats.xpProfit)} XP · ${numFmt(stats.superXpProfit)} Super XP · ${money(stats.moneyProfit)}`)}
              ${kv("Sales recorded", String(sold.length))}
              ${kv("Sale fee rate", "5% of each sale · 3% for Tiger Premium sellers")}
              ${kv("Fees recorded", money(fees))}
              ${kv("Paid to sellers", money(round2(sold.reduce((n, l) => n + (Number(l.net) || 0), 0))))}
            </div>
            <div class="tiny dim mt10">${icon("star")} Bid fees are paid at once. The bidder reward lands at once too. Tiger Striped keeps the rest as profit for running the auction, plus the 5% cut on every sale (3% for Tiger Premium sellers).</div>
          </div>`}
          <div class="card">
            <div class="card-head"><h3>${icon("shield")}How the 5% works</h3>${badge("5%", "tiger")}</div>
            <div class="receipt">
              ${kv("Seller starts an auction", "Tools, gear, materials, a vehicle · one photo and a written description · a starting bid")}
              ${kv("Bidders bid", "Any dollar amount above the top bid, as often as they like · highest dollar wins")}
              ${kv("Buy now", "Before the first bid, the item can be taken at the starting price")}
              ${kv("Tiger Striped keeps", "5% of the winning bid, recorded against the item · 3% for Tiger Premium sellers")}
              ${kv("Seller keeps", "The other 95%, or 97% for Tiger Premium sellers, paid directly by the buyer")}
              ${kv("Payment", "Between the two of you, by e-transfer or cash on pickup")}
            </div>
          </div>
        </div>
      </section>
    </div>`
  };
}

var marketShipPreselect = "";
var handlersMarket = {
  "market-ship-td-open": (id) => { marketShipPreselect = "td_driver"; return handlersMarket["market-ship-open"](id); },
  "market-ship-pick": (id) => {
    const pick = marketDeliveryOption(id);
    if (!pick) return;
    const input = document.getElementById("mk-ship-method");
    if (input) input.value = pick.id;
    document.querySelectorAll(".mk-delivery-options .mk-delivery-opt").forEach((btn) => {
      const on = btn.dataset.method === pick.id;
      btn.classList.toggle("on", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
  },
  "market-search": () => {
    marketQuery = String(val("mk-q") || "").trim();
    render();
  },
  "market-sell": () => {
    const s2 = get();
    const sellerPremium = marketSellerPremium(s2, marketMe(s2).email);
    openModal({
      title: "Start an auction",
      subtitle: `One item · ${MARKET_AUCTION_HOURS} hours · highest dollar wins · Tiger Striped takes ${sellerPremium ? "3% (Tiger Premium rate)" : "5%"}`,
      submitLabel: "Start the auction",
      action: "market-submit",
      wide: true,
      body: `<div class="grid g2">
        ${field({ label: "What is it", id: "mk-title", placeholder: "Paslode framing nailer, 2 batteries" })}
        ${field({ label: "Starting bid", id: "mk-price", type: "number", min: "1", step: "0.01", placeholder: "240" })}
        ${field({ label: "Category", id: "mk-cat", type: "select", options: MARKET_CATEGORIES.map((c) => ({ value: c, label: c })) })}
        ${field({ label: "Condition", id: "mk-cond", type: "select", options: MARKET_CONDITIONS.map((c) => ({ value: c, label: c })) })}
        ${field({ label: "Stock count", id: "mk-stock", type: "number", min: "0", step: "1", value: "1", placeholder: "How many you have", hint: "How many you have. Buyers do not see it on the cards or deck until the office opens Market stock. Leave it blank for not counted.", required: false })}
      </div>
      ${field({ label: "Where it is", id: "mk-city", placeholder: "Calgary", required: false })}
      ${field({ label: "Tell the bidders", id: "mk-note", type: "textarea", rows: 3, placeholder: "Bought it for one job, works perfectly, one battery is tired. Pickup in the northeast." })}
      <div class="field"><span>Photo</span><input id="mk-photo" type="file" accept="image/*" /><div class="tiny dim">One picture, straight off your phone. It is resized for the board.</div></div>
      <div class="note mt12">${icon("gavel")} Your starting bid is the <b>floor</b>: the first bid must be at least that amount. Before the first bid you can raise the floor once (XP +3%, Super XP +5.5%, or 1 super token to the 8% maximum on floors under $2,000). After the first bid the floor is locked, and bidders can add one XP, Super XP or 2-token boost to outbid the current leader. The highest dollar wins when the ${MARKET_AUCTION_HOURS}-hour clock runs out. You can close the auction early once a bid is in. The ${sellerPremium ? "3% Tiger Premium seller fee" : "5% Tiger Striped cut"} is recorded when the item sells; the bidder pays you the rest directly${sellerPremium ? "" : ". Tiger Premium members pay 3% instead of 5%"}.</div>`
    });
  },
  "market-submit": async () => {
    const s2 = get();
    const m = marketStore(s2);
    const me = marketMe(s2);
    const title = String(val("mk-title") || "").trim();
    const price = round2(Number(val("mk-price")) || 0);
    if (title.length < 3) return toast("Name the item", "A few words is enough: what it is.", "warn");
    if (!(price > 0)) return toast("Set a starting bid", "Type the dollar amount where bidding starts.", "warn");
    if (price > 100000) return toast("Check that price", "That is higher than this board allows. Ask the office for a big-ticket listing.", "warn");
    const stockRaw = String(val("mk-stock") || "").trim();
    const stockNum = stockRaw === "" ? null : Number(stockRaw);
    if (stockNum !== null && (!Number.isFinite(stockNum) || stockNum < 0 || Math.round(stockNum) !== stockNum || stockNum > 9999)) return toast("Check that stock count", "Type a whole number from 0 to 9999, or leave it blank for not counted.", "warn");
    const file = document.getElementById("mk-photo")?.files?.[0] || null;
    const photo = await marketPhoto(file);
    const now = Date.now();
    const listing = {
      id: uid("MK"),
      title: title.slice(0, 90),
      price,
      floorPrice: price,
      category: MARKET_CATEGORIES.includes(val("mk-cat")) ? val("mk-cat") : "Other",
      condition: MARKET_CONDITIONS.includes(val("mk-cond")) ? val("mk-cond") : "Used",
      stock: stockNum,
      city: String(val("mk-city") || "").trim().slice(0, 40),
      note: String(val("mk-note") || "").trim().slice(0, 400),
      photo,
      sellerEmail: me.email,
      sellerName: me.name,
      sellerRole: me.role,
      at: (/* @__PURE__ */ new Date(now)).toISOString(),
      auctionEndsAt: (/* @__PURE__ */ new Date(now + MARKET_AUCTION_HOURS * 3600 * 1000)).toISOString(),
      bids: [],
      chat: [],
      status: "live"
    };
    m.listings.unshift(listing);
    addAudit({ action: "Market auction started", subject: listing.id, outcome: `${listing.title} · starting bid ${money(price)} · ${MARKET_AUCTION_HOURS} hours · ${me.name}` });
    if (save() === false) {
      m.listings = m.listings.filter((l) => l.id !== listing.id);
      return toast("Could not save the listing", "Free a little space on this device and try again.", "warn");
    }
    closeModal();
    toast("Auction started", `${listing.title} · starting bid ${money(price)} · ${MARKET_AUCTION_HOURS} hours on the block · highest dollar wins`, "ok");
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  },
  "market-open": (id) => {
    const s2 = get();
    const m = marketStore(s2);
    const me = marketMe(s2);
    const l = m.listings.find((x) => x.id === id);
    if (!l) return toast("Listing not found", "It may have been removed.", "warn");
    const mine = marketSameEmail(l.sellerEmail, me.email);
    const buyer = marketSameEmail(l.buyerEmail, me.email);
    const office = ["admin", "sales"].includes(s2.role);
    const chat = marketChatOf(l);
    const dInfo = marketDeliveryInfo(l);
    const dStatus = marketDeliveryStatus(l);
    const canDeliver = l.status === "sold" && (mine || buyer || office);
    const questions = Array.isArray(l.questions) ? l.questions.filter(Boolean) : [];
    const shownQs = questions.filter((q) => mine || office || String(q.byEmail || "").toLowerCase() === me.email);
    const canAsk = l.status !== "sold" && Boolean(me.email) && !mine;
    const sellerPremium = marketSellerPremium(s2, l.sellerEmail);
    const bids = marketBidsOf(l);
    const lead = marketLeadingBid(l);
    const endIso = new Date(marketAuctionEnds(l)).toISOString();
    const live = l.status !== "sold";
    const bidRows = bids.slice().sort(marketBidCompare).slice(0, 10);
    const rows = [];
    rows.push(kv("Price", `<b>${money(lead ? lead.amount : l.price)}</b>${lead ? " · top bid" : " · starting bid"}`));
    rows.push(kv("Floor", `<b>${money(marketFloorPrice(l))}</b> · the lowest dollar a bid can start at${l.floorBoost ? ` · raised +${marketBoostPct(l.floorBoost.pct)} by the seller with ${esc(l.floorBoost.costLabel || l.floorBoost.label || "a boost")}` : ""}${bids.length ? " · locked now that bidding has started" : l.floorBoost ? "" : " · seller can raise it once before the first bid"}`));
    if (live) {
      rows.push(kv("Clock", `${esc(countdown(endIso))} left · highest dollar wins · unlimited bids`));
      rows.push(kv("Bids", bids.length ? `${bids.length} bid${bids.length === 1 ? "" : "s"} · top by ${esc(lead?.bidderName || "Bidder")} · ${marketTierFor(lead).label}` : "No bids yet"));
    }
    if (l.status === "sold" && Number(l.xpCovered) > 0) {
      rows.push(kv("Buyer paid", money(l.buyerPays ?? l.salePrice ?? l.price)));
      rows.push(kv("Tiger Striped covered", money(l.xpCovered)));
      rows.push(kv("Seller received", money(l.net)));
      rows.push(kv("XP spent", `${numFmt(l.xpSpent)} XP${l.xpSpentBy ? ` · ${esc(l.xpSpentBy)}` : ""}`));
      if (l.xpSuperUpgrade) rows.push(kv("Super XP upgrade", `1 super token · ${numFmt(SUPER_TOKEN_XP)} Super XP · Tiger Striped covered ${Math.round((Number(l.xpPct) || 0) * 100)}%`));
    } else if (l.winningBidId) {
      const soldPremium = l.sellerPremium === true || sellerPremium;
      rows.push(kv("Winning bid", `${money(l.salePrice)} · ${marketTierBadge(l.winningTier)} · ${Number(l.bidCount) || bids.length} bid${(Number(l.bidCount) || bids.length) === 1 ? "" : "s"}`));
      rows.push(kv(soldPremium ? "Tiger Striped keeps 3% · Tiger Premium" : "Tiger Striped keeps 5%", money(l.fee)));
      rows.push(kv("Seller received", money(l.net)));
    } else {
      rows.push(kv(sellerPremium ? "Tiger Striped keeps 3% · Tiger Premium" : "Tiger Striped keeps 5%", money(marketFeeFor(l.price, sellerPremium))));
      rows.push(kv("Seller receives", money(marketNetFor(l.price, sellerPremium))));
    }
    rows.push((mine || office) && live ? `<div class="kv"><span class="k">Stock</span><span class="v">${esc(marketStockText(l))}</span></div>` : `<div class="kv mk-stock-only"><span class="k">Stock</span><span class="v">${esc(marketStockText(l))}</span></div>`);
    rows.push(kv("Seller", `${esc(l.sellerName || "Crew")} · ${esc(marketRoleLabel(l.sellerRole))}`));
    if (l.status === "sold" && (Number(l.buyerXpEarned) > 0 || Number(l.sellerXpEarned) > 0)) {
      rows.push(kv("XP earned", `${Number(l.buyerXpEarned) > 0 ? `Buyer +${numFmt(l.buyerXpEarned)} XP` : ""}${Number(l.buyerXpEarned) > 0 && Number(l.sellerXpEarned) > 0 ? " · " : ""}${Number(l.sellerXpEarned) > 0 ? `Seller +${numFmt(l.sellerXpEarned)} XP` : ""}`));
    }
    rows.push(kv("Listed", esc(fmtDate(l.at))));
    if (l.status === "sold") rows.push(kv("Status", `Sold ${esc(fmtDate(l.soldAt))}${l.buyerName ? ` to ${esc(l.buyerName)}` : ""}${l.saleType === "auction" ? " · auction" : ""}`));
    if (l.status === "sold" && me.email && marketSameEmail(l.buyerEmail, me.email) && !marketSameEmail(l.sellerEmail, me.email)) rows.push(kv("Seller contact", esc(l.sellerEmail || "Ask the office")));
    if (l.status === "sold" && me.email && marketSameEmail(l.sellerEmail, me.email) && l.buyerEmail) rows.push(kv("Buyer contact", esc(l.buyerEmail)));
    openModal({
      title: l.title,
      subtitle: `${l.category} · ${l.condition}${l.city ? ` · ${l.city}` : ""}`,
      submitLabel: l.status === "sold" || mine || bids.length ? "" : `Buy now · ${money(l.price)}`,
      action: l.status === "sold" || mine || bids.length ? "" : "market-buy",
      wide: true,
      body: `<div class="mk-detail">
        <div class="mk-photo">${l.photo ? `<img src="${l.photo}" alt="${esc(l.title)}"  loading="lazy" decoding="async"/>` : `<span class="mk-photo-empty">${icon("money")}</span>`}</div>
        <div>
          <div class="receipt">${rows.join("")}</div>
          ${bidRows.length ? `<div class="mk-bids-full mt12"><div class="tiny dim">Bid history · highest dollar first</div>${bidRows.map((b) => `<div class="mk-bid-row mk-bid-row-full"><span><b>${esc(b.bidderName || "Bidder")}</b> ${marketTierBadge(marketTierFor(b))}${b.status === "won" ? badge("Won", "ok") : lead && b.id === lead.id && live ? badge("Leading", "ok") : ""}</span><span class="num">${money(b.amount)}<span class="tiny dim"> · ${esc(fmtTime(b.at || ""))}</span></span></div>`).join("")}</div>` : ""}
          ${l.note ? `<p class="small muted mt12">${esc(l.note)}</p>` : ""}
          ${shownQs.length ? `<div class="mk-qs mt12"><div class="tiny dim">Questions</div>${shownQs.map((q) => `<div class="mk-q">
            <div><b>${esc(q.byName || "Buyer")}</b> <span class="tiny dim">${esc(fmtDate(q.at))}</span></div>
            <div class="small">${esc(q.text || "")}</div>
            ${q.reply ? `<div class="mk-q-reply">${icon("chat")}<span>${esc(q.reply)}</span></div>` : (mine || office) ? `<div class="mt8"><button type="button" class="btn xs ghost" data-action="market-reply-open" data-lid="${esc(l.id)}" data-qid="${esc(q.id)}">Reply</button></div>` : `<div class="tiny dim mt6">Waiting on the seller.</div>`}
          </div>`).join("")}</div>` : ""}
          ${live && me.email ? `<div class="mk-detail-chat mt12" id="mk-detail-chat" data-chat-count="${chat.length}">
            <div class="between wrap" style="gap:6px"><span class="small" style="font-weight:650">${icon("chat")}Live auction chat · ${chat.length}</span><button type="button" class="btn xs ghost" data-action="market-chat-open" data-id="${esc(l.id)}">Open chat</button></div>
            ${chat.length ? `<div class="mk-chat-lines">${chat.slice(-4).map((msg) => `<div class="mk-chat-line"><b>${esc(msg.byName || "Member")}${msg.byRole && msg.byRole !== "member" ? ` <span class="tiny dim">${esc(marketChatRoleLabel(msg.byRole))}</span>` : ""}</b> <span>${esc(msg.text)}</span></div>`).join("")}</div>` : `<div class="tiny dim">No messages yet. Open the live chat to ask about the item.</div>`}
          </div>` : ""}
          ${canDeliver ? `<div class="mk-delivery-box mt12" id="mk-open-delivery" data-delivery-method="${esc(dInfo?.method || "")}" data-signed="${dStatus.signed}">
            <div class="between wrap" style="gap:6px"><span class="small" style="font-weight:650">${icon("truck")}Sale &amp; delivery contract</span>${badge(dStatus.label, dStatus.tone)}</div>
            <div class="receipt mt8">
              ${kv("Delivery option", esc(dInfo?.methodLabel || "Not chosen yet"))}
              ${kv("Shipping price", `<b>${esc(dInfo?.priceLabel || "Choose delivery option")}</b>`)}
              ${kv("Buyer signature", dInfo?.buyerSigned ? `Signed ${esc(fmtDateTime(dInfo.buyerSigned.at))} as ${esc(dInfo.buyerSigned.name)}` : "Waiting for buyer")}
              ${kv("Seller signature", dInfo?.sellerSigned ? `Signed ${esc(fmtDateTime(dInfo.sellerSigned.at))} as ${esc(dInfo.sellerSigned.name)}` : "Waiting for seller")}
            </div>
            <div class="btn-row mt10">${dInfo?.method === "td_driver" ? "" : `<button type="button" class="btn primary sm" data-action="market-ship-td-open" data-id="${esc(l.id)}">${icon("truck")}Use Tool Delivery Driver</button>`}<button type="button" class="btn ${dInfo?.method === "td_driver" ? "primary" : "ghost"} sm" data-action="market-ship-open" data-id="${esc(l.id)}">${icon("truck")}Delivery options &amp; addresses</button><button type="button" class="btn ghost sm" data-action="market-contract-open" data-id="${esc(l.id)}">${icon("file")}View &amp; sign contract</button></div>
            <div class="tiny dim mt6">Saved in the buyer portal, the seller portal and the office Market ledger. Canada Post shipping stays TBD until the seller shares the quote.</div>
          </div>` : ""}
          ${live ? `<div class="btn-row mt12">
            ${mine ? "" : `<button type="button" class="btn primary sm" data-action="market-bid-open" data-id="${esc(l.id)}">${icon("gavel")}${bids.length ? "Bid higher" : "Place a bid"}</button>`}
            ${mine && bids.length ? `<button type="button" class="btn primary sm" data-action="market-auction-close" data-id="${esc(l.id)}">${icon("gavel")}Close &amp; award</button>` : ""}
            ${mine && !bids.length && !l.floorBoost ? `<button type="button" class="btn ghost sm" data-action="market-floor-open" data-id="${esc(l.id)}">${icon("star")}Raise floor</button>` : ""}
            ${canAsk ? `<button type="button" class="btn ghost sm" data-action="market-ask-open" data-id="${esc(l.id)}">${icon("chat")}Ask the seller</button>` : ""}
          </div>` : ""}
          ${l.status === "sold" ? `<div class="note mt12">${icon("check")} This one is sold. It stays on the board as a record of the sale and the 5% fee.</div>` : `<div class="note mt12">${icon("gavel")} Live auction: the highest dollar wins, bids are unlimited, and each bid is paid with XP, Super XP or a super token. ${bids.length ? "Buy now is closed now that bidding has started." : "Before the first bid, you can still use Buy now at the starting price."}</div>`}
        </div>
      </div><input type="hidden" id="mk-open-id" value="${esc(l.id)}">
      ${(mine || office) && l.status !== "sold" ? `<div class="btn-row mt14"><button type="button" class="btn ghost" data-action="market-stock-open" data-id="${esc(l.id)}">${icon("archive")}Edit stock</button>${!bids.length ? `<button type="button" class="btn subtle" data-action="market-remove" data-id="${esc(l.id)}">${icon("x")}${mine ? "Remove this listing" : "Remove from the board"}</button>` : ""}</div>` : ""}`
    });
  },
  "market-floor-open": (id) => {
    const s2 = get();
    const m = marketStore(s2);
    const me = marketMe(s2);
    const l = m.listings.find((x) => x.id === id);
    if (!l) return toast("Listing not found", "It may have been removed.", "warn");
    if (!marketSameEmail(l.sellerEmail, me.email)) return toast("Seller only", "Only the seller can raise the floor on this listing.", "warn");
    if (l.status === "sold") return toast("Already sold", "That auction has closed.", "info");
    if (marketBidsOf(l).length) return toast("Floor is locked", "Bids are in. The floor can only be raised before the first bid.", "warn");
    if (l.floorBoost) return toast("Floor already raised", "A listing can raise its floor only once, before the first bid.", "warn");
    const floor = marketFloorPrice(l);
    const actor = marketActor(s2, { ensure: false });
    const options = MARKET_FLOOR_BOOSTS.map((b) => {
      const q = marketBoostRule(b, floor);
      const funds = marketBoostFundsCheck(actor, b);
      const over = q.ok && q.total > MARKET_FLOOR_MAX;
      const ok = q.ok && !over;
      return { b, q, ok, why: !q.ok ? q.error : over ? `That passes the ${money(MARKET_FLOOR_MAX)} board limit.` : funds.ok ? "" : funds.error };
    });
    const firstOk = options.find((o) => o.ok);
    if (!firstOk) return toast("No floor boost available", "You do not have XP, Super XP or a token for a boost, or the floor is already at the maximum.", "warn");
    openModal({
      title: "Raise the floor",
      subtitle: `${l.title} · floor ${money(floor)} · once per listing · before the first bid`,
      submitLabel: "Raise the floor",
      action: "market-floor-boost",
      wide: true,
      body: `<div class="receipt">
        ${kv("Item", esc(l.title))}
        ${kv("Current floor", `<b>${money(floor)}</b> · starting bid`)}
        ${kv("Who pays", `${esc(me.name)} (the seller) · the boost fee is not refunded`)}
        ${kv("Rule", "One floor boost per listing, before the first bid. The floor can never be lowered or raised again.")}
      </div>
      <div class="mk-tier-picks mt12">
        <div class="tiny dim mb6">Choose one floor boost · XP +3% · Super XP +5.5% · 1 token to the 8% maximum on floors under $2,000</div>
        ${options.map((o) => `<label class="mk-tier-pick mk-boost-pick${o.ok ? "" : " off"}${o.ok && firstOk && o.b.id === firstOk.b.id ? " on" : ""}" for="mk-floor-boost-${o.b.id}"><input type="radio" id="mk-floor-boost-${o.b.id}" name="mk-floor-boost" value="${o.b.id}" ${o.ok ? (firstOk && o.b.id === firstOk.b.id ? "checked" : "") : "disabled"}><span class="mk-tier-pick-main"><span class="mk-tier-pick-top"><b>${esc(o.b.label)}</b></span><span class="tiny dim">${esc(o.b.blurb)} · pay ${esc(o.b.costLabel)}</span><span class="tiny ${o.ok ? "" : "dim"}">${o.ok ? `New floor ${money(o.q.total)} (+${money(o.q.add)}) · first bid must reach it` : esc(o.why)}</span></span></label>`).join("")}
      </div>
      <div class="note mt10">${icon("shield")} The boost fee is charged the moment you raise the floor and is not refunded. After this, the floor is locked for the rest of the listing. Bidders see the new floor and the boost used on the item card.</div>
      <input type="hidden" id="mk-floor-listing" value="${esc(l.id)}">`
    });
  },
  "market-floor-boost": () => {
    const s2 = get();
    const m = marketStore(s2);
    const me = marketMe(s2);
    const id = val("mk-floor-listing") || val("mk-open-id");
    const l = m.listings.find((x) => x.id === id);
    if (!l) return toast("Listing not found", "It may have been removed.", "warn");
    if (!marketSameEmail(l.sellerEmail, me.email)) return toast("Seller only", "Only the seller can raise the floor on this listing.", "warn");
    if (l.status === "sold") return toast("Already sold", "That auction has closed.", "info");
    const sweep = marketSweepAuctions(s2);
    if (sweep.changed) save();
    if (l.status === "sold") return toast("Auction closed", "The clock ran out and the highest bid won.", "info");
    if (marketBidsOf(l).length) return toast("Floor is locked", "Bids are in. The floor can only be raised before the first bid.", "warn");
    if (l.floorBoost) return toast("Floor already raised", "A listing can raise its floor only once, before the first bid.", "warn");
    const boostId = document.querySelector('input[name="mk-floor-boost"]:checked')?.value || "";
    const boost = marketBoostFor(MARKET_FLOOR_BOOSTS, boostId);
    if (!boost) return toast("Choose a floor boost", "Pick XP +3%, Super XP +5.5%, or 1 token for the 8% maximum.", "warn");
    const floor = marketFloorPrice(l);
    const q = marketBoostRule(boost, floor);
    if (!q.ok) return toast(q.errorTitle, q.error, "warn");
    if (q.total > MARKET_FLOOR_MAX) return toast("Floor too high", `A boosted floor cannot pass ${money(MARKET_FLOOR_MAX)}.`, "warn");
    const actor = marketActor(s2, { ensure: true });
    const funds = marketBoostFundsCheck(actor, boost);
    if (!funds.ok) return toast(funds.errorTitle, funds.error, "warn");
    const snap = marketChargeBid(s2, actor, l, marketBoostTier(boost), uid("MF"), q.total, `Market floor boost · ${boost.label} · floor ${money(floor)} to ${money(q.total)}`);
    if (!snap) return toast("Could not charge the floor boost", "Try signing in again.", "warn");
    const prev = { price: l.price, floorPrice: l.floorPrice, floorBoost: l.floorBoost };
    l.floorPrice = q.total;
    l.price = q.total;
    l.floorBoost = { id: boost.id, label: boost.label, pct: q.pct, before: floor, after: q.total, add: q.add, cost: boost.cost, costLabel: boost.costLabel, payWith: boost.payWith, tokens: boost.tokens || 0, by: me.email, byName: me.name, at: (/* @__PURE__ */ new Date()).toISOString() };
    addAudit({ action: "Market floor raised", subject: l.id, outcome: `${l.title} · floor ${money(floor)} to ${money(q.total)} (+${money(q.add)}, +${marketBoostPct(q.pct)}) · ${boost.label} (${boost.costLabel}) · seller ${me.name}` });
    if (save() === false) {
      l.price = prev.price;
      if (prev.floorPrice === void 0) delete l.floorPrice;
      else l.floorPrice = prev.floorPrice;
      if (prev.floorBoost === void 0) delete l.floorBoost;
      else l.floorBoost = prev.floorBoost;
      marketUndoCharge(s2, snap);
      return toast("Could not save the floor", "Free a little space on this device and try again.", "warn");
    }
    closeModal();
    toast("Floor raised", `${l.title} · floor ${money(floor)} to ${money(q.total)} (+${marketBoostPct(q.pct)}) · ${boost.costLabel} spent. The floor is locked now.`, "ok");
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  },
  "market-bid-open": (id) => {
    const s2 = get();
    const m = marketStore(s2);
    const me = marketMe(s2);
    const lid = id || val("mk-bid-listing") || val("mk-open-id") || "";
    const l = m.listings.find((x) => x.id === lid);
    if (!l) return toast("Listing not found", "It may have been removed.", "warn");
    if (l.status === "sold") return toast("Already sold", "That auction has closed.", "info");
    if (!me.email) return toast("Sign in to bid", "Sign in to your account before you place a bid.", "warn");
    if (marketSameEmail(l.sellerEmail, me.email)) return toast("That is yours", "You cannot bid on your own listing.", "warn");
    const sweep = marketSweepAuctions(s2);
    if (sweep.changed) save();
    if (l.status === "sold") return toast("Auction closed", "The clock ran out and the highest bid won.", "info");
    const lead = marketLeadingBid(l);
    const bids = marketBidsOf(l);
    const actor = marketActor(s2, { ensure: false });
    const superXp = actor.super ? superXpBalance(actor.super.rec) : 0;
    const tokens = actor.super ? superTokensOf(actor.super.rec) : 0;
    const xpAvail = actor.xpOwner ? actor.xpOwner.available : 0;
    const can = {
      xp: Boolean(actor.xpOwner && xpAvail >= MARKET_BID_TIERS[0].cost),
      super: Boolean(actor.super && superXp >= MARKET_BID_TIERS[1].cost),
      token: Boolean(actor.super && tokens >= 1),
      money: Boolean(me.email)
    };
    const defaultTier = can.xp ? "xp" : can.super ? "super" : can.token ? "token" : "money";
    const minAllowed = lead ? round2(Number(lead.amount) || 0) : round2(Number(l.price) || 0);
    const suggest = lead ? round2(Number(lead.amount) + 1) : round2(Number(l.price) || 0);
    const endIso = new Date(marketAuctionEnds(l)).toISOString();
    const haveText = (t) => t.payWith === "money"
      ? `Pay ${t.costLabel} by Interac e-Transfer or Stripe card`
      : t.payWith === "xp"
        ? (actor.xpOwner ? `${numFmt(xpAvail)} XP available` : "Needs a partner, sales or crew account")
        : t.payWith === "super"
          ? `${numFmt(superXp)} Super XP`
          : `${superTokensWord(tokens)} · ${numFmt(superXp)} Super XP`;
    const chosen = marketBidTier(defaultTier);
    const selfLead = Boolean(lead && marketSameEmail(lead.bidderEmail, me.email));
    const boostLock = !lead
      ? "No boost on the first bid. A boost only works to outbid the current leader."
      : selfLead
        ? "You are the current leader. A boost cannot be used on your own bid."
        : "";
    const boostAvail = (b) => {
      if (boostLock) return false;
      if (b.payWith === "xp") return Boolean(actor.xpOwner && xpAvail >= b.cost);
      if (b.payWith === "super") return Boolean(actor.super && superXp >= b.cost);
      return Boolean(actor.super && tokens >= (Number(b.tokens) || 1));
    };
    openModal({
      title: bids.length ? "Bid higher" : "Place a bid",
      subtitle: `${l.title} · ${lead ? `top bid ${money(lead.amount)}` : `starting bid ${money(l.price)}`} · ${bids.length} bid${bids.length === 1 ? "" : "s"} · ${countdown(endIso)} left`,
      submitLabel: "Place this bid",
      action: "market-bid-submit",
      wide: true,
      body: `<div class="receipt">
        ${kv("Item", esc(l.title))}
        ${kv("Listing number", esc(l.id))}
        ${kv("Starting bid", `<b>${money(l.price)}</b>`)}
        ${kv("Top bid", lead ? `${money(lead.amount)} · ${esc(lead.bidderName || "Bidder")} · ${marketTierFor(lead).label} · ${bids.length} bid${bids.length === 1 ? "" : "s"}` : "No bids yet")}
        ${kv("Next bid", lead ? `More than ${money(lead.amount)}, or match ${money(lead.amount)} with a higher tier` : `At least ${money(l.price)}`)}
        ${kv("Clock", `${countdown(endIso)} left · highest dollar wins · a bid in the last ${MARKET_AUCTION_EXTEND_MINUTES} minutes adds ${MARKET_AUCTION_EXTEND_MINUTES} minutes`)}
        ${kv("Seller", `${esc(l.sellerName || "Crew")} · ${esc(marketRoleLabel(l.sellerRole))}`)}
      </div>
      ${field({ label: "Your bid (CAD)", id: "mk-bid-amount", type: "number", min: String(minAllowed), step: "0.01", value: suggest.toFixed(2), hint: lead ? `Type any amount above ${money(lead.amount)}, or match ${money(lead.amount)} with a higher tier. The highest dollar wins. Unlimited bids.` : `The first bid must be at least the starting bid, ${money(l.price)}. The highest dollar wins. Unlimited bids.` })}
      <div class="mk-tier-picks mt12">
        <div class="tiny dim mb6">Choose how to pay the bid fee · one fee per bid · XP lowest, Super XP middle, token high, money top by Interac e-Transfer or Stripe</div>
        ${MARKET_BID_TIERS.map((t) => marketTierPickHtml(t, { can, haveText, defaultTier })).join("")}
      </div>
      <div class="note mt10" id="mk-bid-choice">${marketBidChoiceHtml(chosen)}</div>
      <div class="mk-tier-picks mt12" id="mk-bid-boost-picks">
        <div class="tiny dim mb6">Optional bid boost · one per bid · only to outbid the current leader · your base bid must beat the top bid before the boost is added</div>
        ${boostLock ? `<div class="note mb6">${icon("shield")} ${esc(boostLock)}</div>` : ""}
        <label class="mk-tier-pick mk-boost-pick on" for="mk-bid-boost-none"><input type="radio" id="mk-bid-boost-none" name="mk-bid-boost" value="none" checked><span class="mk-tier-pick-main"><b>No boost</b><span class="tiny dim">Bid the dollar amount you type.</span></span></label>
        ${MARKET_BID_BOOSTS.map((b) => {
          const avail = boostAvail(b);
          return `<label class="mk-tier-pick mk-boost-pick${avail ? "" : " off"}" for="mk-bid-boost-${b.id}"><input type="radio" id="mk-bid-boost-${b.id}" name="mk-bid-boost" value="${b.id}" ${avail ? "" : "disabled"}><span class="mk-tier-pick-main"><span class="mk-tier-pick-top"><b>${esc(b.label)}</b></span><span class="tiny dim">${esc(b.blurb)} · pay ${esc(b.costLabel)} · one per bid · no reward XP</span><span class="tiny ${avail ? "" : "dim"}">${avail ? "Ready to use on this bid" : boostLock ? "Locked for this bid" : `Not enough now · ${b.payWith === "xp" ? `${numFmt(xpAvail)} XP` : b.payWith === "super" ? `${numFmt(superXp)} Super XP` : `${superTokensWord(tokens)}`}`}</span></span></label>`;
        }).join("")}
      </div>
      <div class="note mt10" id="mk-bid-boost-preview">No boost: your bid is the dollar amount you type.</div>
      <div class="note mt10">${icon("shield")} The bid fee is charged the moment you bid and is not refunded if you are outbid. Your XP reward lands at once, win or lose; a money bid pays no XP reward and pays the fee by Interac e-Transfer or Stripe card. If you win, you pay the seller the winning bid directly and Tiger Striped records the 5% cut; you and the seller still earn ${esc(XP_TRADE_RATE_TEXT)} on the winning bid.</div>
      <input type="hidden" id="mk-bid-listing" value="${esc(l.id)}">`
    });
    marketSyncMoneyPicks();
    if (chosen && chosen.payWith === "money") marketLoadStripeStatus();
  },
  "market-bid-submit": async () => {
    const s2 = get();
    const m = marketStore(s2);
    const me = marketMe(s2);
    const id = val("mk-bid-listing") || val("mk-open-id");
    const l = m.listings.find((x) => x.id === id);
    if (!l) return toast("Listing not found", "It may have been removed.", "warn");
    if (l.status === "sold") return toast("Already sold", "That auction has closed.", "info");
    if (!me.email) return toast("Sign in to bid", "Sign in to your account before you place a bid.", "warn");
    if (marketSameEmail(l.sellerEmail, me.email)) return toast("That is yours", "You cannot bid on your own listing.", "warn");
    const sweep = marketSweepAuctions(s2);
    if (sweep.changed) save();
    if (l.status === "sold") return toast("Auction closed", "The clock ran out and the highest bid won.", "info");
    const tierId = document.querySelector('input[name="mk-bid-tier"]:checked')?.value || "";
    const tier = marketBidTier(tierId);
    if (!tier) return toast("Choose a bid tier", "Pick XP (lowest), Super XP (middle), a super token (high) or money (top) by Interac e-Transfer or Stripe to pay the bid fee.", "warn");
    const amount = round2(numVal("mk-bid-amount"));
    const check = marketBidRuleCheck(l, amount, tier);
    if (!check.ok) return toast(check.errorTitle, check.error, "warn");
    const boostId = document.querySelector('input[name="mk-bid-boost"]:checked')?.value || "none";
    const boost = marketBoostFor(MARKET_BID_BOOSTS, boostId);
    const leadNow = marketLeadingBid(l);
    if (tier.payWith === "money" && boost) {
      return toast("No bid boost with a money bid", "Boosts stay XP, Super XP or super tokens. Pick No boost, or pay the bid fee with XP, a super token or Super XP to use a boost.", "warn");
    }
    let boostQuote = null;
    if (boost) {
      if (!leadNow) return toast("No bid to outbid yet", "A boost is only for outbidding a current bidder. Place a normal first bid at or above the floor.", "warn");
      if (marketSameEmail(leadNow.bidderEmail, me.email)) return toast("You lead already", "A boost is only for outbidding the current leader. You cannot boost your own bid.", "warn");
      boostQuote = marketBoostRule(boost, amount);
      if (!boostQuote.ok) return toast(boostQuote.errorTitle, boostQuote.error, "warn");
      if (boostQuote.total > MARKET_FLOOR_MAX) return toast("Boosted bid too high", `A boosted bid cannot pass ${money(MARKET_FLOOR_MAX)}. Lower the bid or use a smaller boost.`, "warn");
    }
    let moneyMethod = "";
    if (tier.payWith === "money") {
      moneyMethod = document.querySelector('input[name="mk-money-method"]:checked')?.value || "";
      if (!["etransfer", "stripe"].includes(moneyMethod)) return toast("Choose how to pay", "Pick Interac e-Transfer or Stripe card for the money bid fee.", "warn");
      if (moneyMethod === "etransfer" && !document.getElementById("mk-etransfer-sent")?.checked) {
        return toast("Send the e-Transfer first", `Send ${tier.costLabel} to ${MARKET_ETRANSFER_EMAIL}, put listing ${l.id} and your email in the message, then tick the box.`, "warn");
      }
    }
    const actor = marketActor(s2, { ensure: true });
    if (boost) {
      const boostFunds = marketBoostFundsCheck(actor, boost);
      if (!boostFunds.ok) return toast(boostFunds.errorTitle, boostFunds.error, "warn");
    }
    if (tier.payWith === "xp") {
      if (!actor.xpOwner) return toast("XP bid needs regular XP", "Regular XP is on partner, sales and crew accounts. Use a Super XP bid or a token bid instead.", "warn");
      if (actor.xpOwner.available + 1e-3 < tier.cost) return toast("Not enough XP", `An ${tier.label} costs ${numFmt(tier.cost)} XP. You have ${numFmt(actor.xpOwner.available)} XP available.`, "warn");
    } else if (tier.payWith !== "money") {
      const acct = actor.super;
      if (!acct) return toast("No Super XP account", "Sign in to bid with Super XP or a super token.", "warn");
      const haveXp = superXpBalance(acct.rec);
      if (tier.payWith === "token" && superTokensOf(acct.rec) < 1) return toast("Not enough Super XP", `A token bid costs 1 super token (${numFmt(SUPER_TOKEN_XP)} Super XP). You have ${numFmt(haveXp)} Super XP.`, "warn");
      if (tier.payWith === "super" && haveXp < tier.cost) return toast("Not enough Super XP", `A Super XP bid costs ${numFmt(tier.cost)} Super XP. You have ${numFmt(haveXp)} Super XP.`, "warn");
    }
    if (tier.payWith === "money" && moneyMethod === "stripe") {
      try {
        const res = await fetch("/api/market/payments/start", {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ listingId: l.id, listingTitle: l.title || "Tiger Market item" })
        });
        const out = await res.json().catch(() => ({}));
        if (!res.ok || !out || !out.ok || !out.url || !/^https?:\/\//i.test(String(out.url)) || !out.id) {
          return toast("Stripe could not start", out?.error || "Stripe could not start the card payment. No bid was placed and no fee was charged.", "warn");
        }
        marketPendingStripeSave({ sessionId: String(out.id), listingId: l.id, amount, email: me.email, at: (/* @__PURE__ */ new Date()).toISOString() });
        closeModal();
        window.location.assign(out.url);
        return;
      } catch {
        return toast("Stripe could not start", "Could not reach the office to start the Stripe payment. No bid was placed and no fee was charged.", "warn");
      }
    }
    const committed = marketCommitBid(s2, l, tier, amount, boost, boostQuote, actor, tier.payWith === "money" ? { method: moneyMethod } : {});
    if (!committed.ok) return toast(committed.errorTitle, committed.error, "warn");
    closeModal();
    const bid = committed.bid;
    const finalAmount = committed.finalAmount;
    const prevLead = committed.prevLead;
    const tierText = tier.label;
    const rewardText = marketRewardText(tier);
    const methodText = tier.payWith === "money" ? ` by ${marketBidPaymentLabel(moneyMethod)}` : "";
    const beatText = prevLead ? (finalAmount > (Number(prevLead.amount) || 0) + 0.004 ? "" : ` · matched the top dollar with a higher tier`) : "";
    toast("You are the highest bidder!", `${money(finalAmount)} on ${l.title}${boostQuote ? ` (base ${money(amount)} + ${marketBoostPct(boostQuote.pct)} boost)` : ""} · ${tierText} (${tier.costLabel})${methodText}${boostQuote ? ` + ${boost.label} (${boost.costLabel})` : ""} · ${rewardText ? `you get +${rewardText}` : "no XP reward"} · Tiger Striped keeps ${tier.profitLabel} profit${beatText}${bid.extendedClock ? ` · clock added ${MARKET_AUCTION_EXTEND_MINUTES} minutes` : ""} · ${countdown(committed.endIso)} left`, "ok");
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  },
  "market-auction-close": (id) => {
    const s2 = get();
    const m = marketStore(s2);
    const me = marketMe(s2);
    const l = m.listings.find((x) => x.id === id);
    if (!l) return toast("Listing not found", "It may have been removed.", "warn");
    if (l.status === "sold") return toast("Already sold", "That auction has closed.", "info");
    const office = ["admin", "sales"].includes(s2.role);
    if (!marketSameEmail(l.sellerEmail, me.email) && !office) return toast("Not yours to close", "Only the seller or the office can close the auction.", "warn");
    if (!marketBidsOf(l).length) return toast("No bids yet", "The auction needs at least one bid before it can be closed.", "warn");
    const won = marketSettleAuction(s2, l);
    if (!won) return toast("Could not close the auction", "Try again in a moment.", "warn");
    if (save() === false) return toast("Could not save the sale", "Free a little space on this device and try again.", "warn");
    closeModal();
    toast("Going, going, gone!", `${won.listing.title} · ${money(won.amount)} · ${won.bid.bidderName || "winner"} won with a ${won.bidTier.label} · seller keeps ${money(won.net)} · Tiger Striped keeps ${money(won.fee)}${won.sellerEarn ? ` · seller +${numFmt(won.sellerEarn.xp)} XP` : ""}${won.buyerEarn ? ` · buyer +${numFmt(won.buyerEarn.xp)} XP` : ""}`, "ok");
    if (typeof openMarketWinCut === "function") openMarketWinCut(marketWinnerDetail(won));
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  },
  "market-buy-open": (id) => {
    const s2 = get();
    const m = marketStore(s2);
    const me = marketMe(s2);
    const l = m.listings.find((x) => x.id === id);
    if (!l) return toast("Listing not found", "It may have been removed.", "warn");
    if (l.status === "sold") return toast("Already sold", "That one has gone.", "info");
    if (marketBidsOf(l).length) return toast("Auction is live", "Bidding has started, so Buy now is closed. Place a bid instead.", "warn");
    if (String(l.sellerEmail || "") === me.email) return toast("That is yours", "You cannot buy your own listing.", "warn");
    const spender = xpSpender(s2);
    const sellerPremium = marketSellerPremium(s2, l.sellerEmail);
    const feePctLabel = sellerPremium ? 3 : 5;
    const xpq = marketXpQuote(l.price, true, false, sellerPremium);
    const canUseXp = Boolean(spender && xpq.eligible && spender.available >= XP_MARKET_DISCOUNT.cost);
    const shortXp = Math.max(0, XP_MARKET_DISCOUNT.cost - Number(spender?.available || 0));
    const superTokens = spender ? superUpgradeTokens(spender.kind, spender.partnerId) : 0;
    const canSuperUp = canUseXp && superTokens >= 1;
    const xps = marketXpQuote(l.price, true, true, sellerPremium);
    openModal({
      title: "Buy it",
      subtitle: `${l.title} · ${money(l.price)}`,
      submitLabel: canUseXp ? "Confirm sale" : `Confirm · ${money(l.price)}`,
      action: "market-buy",
      body: `<div class="receipt">
        ${kv("Item", esc(l.title))}
        ${kv("Price", `<b>${money(l.price)}</b>`)}
        ${xpq.eligible && spender ? kv(`With ${numFmt(XP_MARKET_DISCOUNT.cost)} XP`, `${money(xpq.buyerPays)} from you · Tiger Striped covers ${money(xpq.discount)} · seller gets ${money(xpq.sellerGets)}`) : ""}
        ${xps.eligible && spender ? kv(`With ${numFmt(XP_MARKET_DISCOUNT.cost)} XP + 1 super token`, `${money(xps.buyerPays)} from you · Tiger Striped covers ${money(xps.discount)} · seller gets ${money(xps.sellerGets)}`) : ""}
        ${kv(`Tiger Striped's ${feePctLabel}%${sellerPremium ? " · Tiger Premium seller" : ""}`, canUseXp ? "Covered by XP if you tick the box below" : money(marketFeeFor(l.price, sellerPremium)))}
        ${kv("The seller keeps", canUseXp ? `${money(marketNetFor(l.price, sellerPremium))} normally · ${money(l.price)} with XP if you tick the box` : money(marketNetFor(l.price, sellerPremium)))}
        ${kv("Seller", `${esc(l.sellerName || "Crew")} · ${esc(marketRoleLabel(l.sellerRole))}`)}
        ${kv("Paying", "You and the seller settle it directly")}
      </div>
      ${spender ? (xpq.eligible
        ? (canUseXp
          ? `<label class="mk-xp-check" for="mk-use-xp"><input type="checkbox" id="mk-use-xp" value="1"> <span><b>Spend ${numFmt(XP_MARKET_DISCOUNT.cost)} XP</b> and save ${money(xpq.discount)}. You pay ${money(xpq.buyerPays)}; the seller still gets ${money(l.price)}. You have ${numFmt(spender.available)} XP available.</span></label>`
          : `<div class="tiny dim mt10" id="mk-xp-short">Spend ${numFmt(XP_MARKET_DISCOUNT.cost)} XP to save ${money(xpq.discount)}, but you need ${numFmt(shortXp)} more XP. You have ${numFmt(spender.available)} XP available.</div>`)
        : `<div class="tiny dim mt10" id="mk-xp-over">The XP discount is only for purchases up to ${money(XP_MARKET_DISCOUNT.maxPrice)}.</div>`) : ""}
      ${canSuperUp ? `<label class="mk-xp-check" for="mk-use-xp-super" id="mk-xp-super"><input type="checkbox" id="mk-use-xp-super" value="1"> <span><b>Super XP upgrade: add 1 super token (${numFmt(SUPER_TOKEN_XP)} Super XP)</b> and save ${money(xps.discount)} in all (10% covered). You pay ${money(xps.buyerPays)}; the seller still gets ${money(l.price)}. You have ${superTokensWord(superTokens)} to upgrade with.</span></label>` : ""}
      <div class="note mt12">${icon("shield")} Confirming records the sale and the ${feePctLabel}% Tiger Striped cut${sellerPremium ? " at the Tiger Premium seller rate" : ""}. It does not move any money: pay the seller by e-transfer or cash when you pick it up. Buying earns 100 XP per $333.33 spent in whole steps; the seller earns XP at the same rate on the sale price.</div>
      <input type="hidden" id="mk-buy-id" value="${esc(l.id)}">`
    });
  },
  "market-buy": () => {
    const s2 = get();
    const m = marketStore(s2);
    const me = marketMe(s2);
    const id = val("mk-buy-id") || val("mk-open-id");
    const l = m.listings.find((x) => x.id === id);
    if (!l) return toast("Listing not found", "It may have been removed.", "warn");
    if (l.status === "sold") return toast("Already sold", "Someone got there first.", "info");
    if (marketBidsOf(l).length) return toast("Auction is live", "Bidding has started, so Buy now is closed. Place a bid instead.", "warn");
    if (String(l.sellerEmail || "") === me.email) return toast("That is yours", "You cannot buy your own listing.", "warn");
    const price = round2(Number(l.price) || 0);
    if (!(price > 0)) return toast("No price on it", "Ask the seller to list it again with a price.", "warn");
    const spender = xpSpender(s2);
    const wantSuper = Boolean(document.getElementById("mk-use-xp-super")?.checked);
    const wantXp = Boolean(document.getElementById("mk-use-xp")?.checked || wantSuper);
    const sellerPremium = marketSellerPremium(s2, l.sellerEmail);
    const xpq = marketXpQuote(price, wantXp, wantSuper, sellerPremium);
    if (wantXp) {
      if (!xpq.eligible) return toast("XP discount not available", `Only on purchases up to ${money(XP_MARKET_DISCOUNT.maxPrice)}.`, "warn");
      if (!spender) return toast("No XP to spend", "Sign in as a partner, crew or sales associate to use XP.", "warn");
      if (spender.available < XP_MARKET_DISCOUNT.cost) return toast("Not enough XP", `You need ${numFmt(XP_MARKET_DISCOUNT.cost - spender.available)} more XP for the market discount.`, "warn");
    }
    if (wantSuper) {
      if (!spender || !superOwnerRecord(spender.kind, spender.partnerId)) return toast("No Super XP", "Only a partner, sales associate or crew member can add a Super XP upgrade.", "warn");
      if (superUpgradeTokens(spender.kind, spender.partnerId) < 1) return toast("Not enough Super XP", `You need 1 super token (${numFmt(SUPER_TOKEN_XP)} Super XP) for the upgrade.`, "warn");
    }
    let upgradeRow = null;
    if (xpq.upgraded && spender) {
      const up = superXpUpgradeSpend(spender.kind, spender.partnerId, { area: "market", itemId: XP_MARKET_SUPER_UPGRADE.id, name: XP_MARKET_SUPER_UPGRADE.name, refId: l.id, label: `Super XP upgrade \xB7 Tiger Market \xB7 ${l.title || l.id}` });
      if (!up.ok) return toast("Not enough Super XP", up.error, "warn");
      upgradeRow = up.row;
    }
    const upMeta = superUpgradeMeta(upgradeRow);
    let spendRow = null;
    if (xpq.applied && spender) {
      spendRow = xpSpendCreate({ kind: spender.kind, partnerId: spender.partnerId, crew: spender.crew, area: "market", itemId: xpq.upgraded ? XP_MARKET_SUPER_UPGRADE.id : XP_MARKET_DISCOUNT.id, name: xpq.upgraded ? XP_MARKET_SUPER_UPGRADE.name : XP_MARKET_DISCOUNT.name, cost: XP_MARKET_DISCOUNT.cost, meta: { listingId: l.id, discount: xpq.discount, xpPct: xpq.pct, ...upMeta } });
    }
    l.status = "sold";
    l.soldAt = (/* @__PURE__ */ new Date()).toISOString();
    l.saleType = "buy-now";
    l.buyerEmail = me.email;
    l.buyerName = me.name;
    l.salePrice = price;
    l.buyerPays = xpq.buyerPays;
    l.xpDiscount = xpq.discount;
    l.xpCovered = xpq.tigerCovered;
    l.xpSpent = xpq.cost;
    l.xpSpentBy = xpq.applied ? me.name : "";
    l.xpSpendId = spendRow ? spendRow.id : "";
    l.xpPct = xpq.applied ? xpq.pct : 0;
    l.xpSuperUpgrade = upMeta.superUpgrade;
    l.superTokens = upMeta.superTokens;
    l.superXpSpent = upMeta.superXpSpent;
    l.superUpgradeId = upMeta.superUpgradeId;
    l.fee = xpq.tigerFee;
    l.net = xpq.sellerGets;
    l.sellerPremium = sellerPremium;
    const buyerEarn = spender ? xpEarnCreate({
      kind: spender.kind,
      partnerId: spender.partnerId,
      crew: spender.crew,
      area: "market",
      action: "buy",
      refId: l.id,
      name: l.title,
      amount: xpq.buyerPays,
      meta: { listingId: l.id, sellerEmail: l.sellerEmail || "", buyerEmail: me.email }
    }) : null;
    const sellerOwner = xpOwnerForEmail(l.sellerEmail, s2);
    const sellerEarn = sellerOwner ? xpEarnCreate({
      kind: sellerOwner.kind,
      partnerId: sellerOwner.partnerId,
      crew: sellerOwner.crew,
      area: "market",
      action: "sell",
      refId: l.id,
      name: l.title,
      amount: price,
      meta: { listingId: l.id, sellerEmail: l.sellerEmail || "", buyerEmail: me.email }
    }) : null;
    l.buyerXpEarned = buyerEarn ? buyerEarn.xp : 0;
    l.buyerXpEarnId = buyerEarn ? buyerEarn.id : "";
    l.sellerXpEarned = sellerEarn ? sellerEarn.xp : 0;
    l.sellerXpEarnId = sellerEarn ? sellerEarn.id : "";
    addAudit({ action: "Market sale", subject: l.id, outcome: `${l.title} · ${money(price)}${xpq.applied ? ` · XP covered ${money(xpq.discount)} · buyer pays ${money(xpq.buyerPays)}` : ""}${xpq.upgraded ? ` · Super XP upgrade 1 super token (${numFmt(SUPER_TOKEN_XP)} Super XP) · Tiger Striped covers ${Math.round(xpq.pct * 100)}%` : ""} · Tiger fee ${money(l.fee)}${sellerPremium ? " (Tiger Premium seller 3%)" : ""} · ${me.name} bought from ${l.sellerName}${buyerEarn ? ` · buyer +${numFmt(buyerEarn.xp)} XP` : ""}${sellerEarn ? ` · seller +${numFmt(sellerEarn.xp)} XP` : ""}` });
    save();
    closeModal();
    toast("Sale recorded", xpq.applied ? `${l.title} · you pay ${money(xpq.buyerPays)} · Tiger Striped covers ${money(xpq.discount)} · ${l.sellerName || "the seller"} gets ${money(l.net)}. ${numFmt(xpq.cost)} XP spent.${xpq.upgraded ? ` Super XP upgrade: 1 super token (${numFmt(SUPER_TOKEN_XP)} Super XP).` : ""}${buyerEarn ? ` You earned ${numFmt(buyerEarn.xp)} XP.` : ""}${sellerEarn ? ` ${l.sellerName || "The seller"} earned ${numFmt(sellerEarn.xp)} XP.` : ""}` : `${l.title} · ${money(price)} · the seller keeps ${money(l.net)}.${buyerEarn ? ` You earned ${numFmt(buyerEarn.xp)} XP.` : ""}${sellerEarn ? ` ${l.sellerName || "The seller"} earned ${numFmt(sellerEarn.xp)} XP.` : ""} Arrange payment with ${l.sellerName || "the seller"}.`, "ok");
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  },
  "market-ask-open": (id) => {
    const s2 = get();
    const m = marketStore(s2);
    const me = marketMe(s2);
    const l = m.listings.find((x) => x.id === id);
    if (!l) return toast("Listing not found", "It may have been removed.", "warn");
    if (String(l.sellerEmail || "").toLowerCase() === String(me.email || "").toLowerCase()) return toast("That is yours", "You cannot ask yourself about your own listing.", "warn");
    if (l.status === "sold") return toast("Already sold", "This one has gone.", "info");
    openModal({
      title: "Ask the seller",
      subtitle: `${l.title} · ${money(l.price)}`,
      submitLabel: "Send question",
      action: "market-ask-submit",
      body: `<input type="hidden" id="mk-ask-id" value="${esc(l.id)}">
      ${field({ label: "Your question", id: "mk-ask-text", type: "textarea", rows: 3, placeholder: "Is it still available? Any wear on the battery? Could I pick it up Saturday?" })}
      <div class="note mt12">${icon("chat")} The seller sees your question on this item and can answer right here. You will see the answer when you open the item again.</div>`
    });
  },
  "market-ask-submit": () => {
    const s2 = get();
    const m = marketStore(s2);
    const me = marketMe(s2);
    const l = m.listings.find((x) => x.id === val("mk-ask-id"));
    if (!l) return toast("Listing not found", "It may have been removed.", "warn");
    if (l.status === "sold") return toast("Already sold", "This one has gone.", "info");
    if (String(l.sellerEmail || "").toLowerCase() === String(me.email || "").toLowerCase()) return toast("That is yours", "You cannot ask yourself about your own listing.", "warn");
    const text = String(val("mk-ask-text") || "").trim().slice(0, 400);
    if (text.length < 4) return toast("Type a question", "A few words is enough.", "warn");
    if (!Array.isArray(l.questions)) l.questions = [];
    const question = { id: uid("MQ"), byEmail: me.email, byName: me.name, at: (/* @__PURE__ */ new Date()).toISOString(), text, reply: "", replyAt: "" };
    l.questions.push(question);
    addAudit({ action: "Market question asked", subject: l.id, outcome: `${l.title} · ${me.name}: ${text.slice(0, 80)}` });
    if (save() === false) {
      l.questions = l.questions.filter((q) => q !== question);
      return toast("Could not save that", "Free a little space on this device and try again.", "warn");
    }
    closeModal();
    toast("Question sent", "The seller sees it on the item and can answer there.", "ok");
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  },
  "market-reply-open": (id, el) => {
    const s2 = get();
    const m = marketStore(s2);
    const me = marketMe(s2);
    const l = m.listings.find((x) => x.id === (el?.dataset?.lid || ""));
    const q = (l?.questions || []).find((x) => x.id === (el?.dataset?.qid || ""));
    if (!l || !q) return toast("Question not found", "It may have been removed.", "warn");
    const office = ["admin", "sales"].includes(s2.role);
    if (String(l.sellerEmail || "").toLowerCase() !== String(me.email || "").toLowerCase() && !office) return toast("The seller answers this", "Only the seller or the office can reply.", "warn");
    openModal({
      title: "Answer the question",
      subtitle: `${q.byName || "Buyer"} · ${l.title}`,
      submitLabel: "Send answer",
      action: "market-reply",
      body: `<div class="mk-q"><div class="small">${esc(q.text || "")}</div></div>
      ${field({ label: "Your answer", id: "mk-reply-text", type: "textarea", rows: 3, value: q.reply || "", placeholder: "Yes, still available. Battery holds a charge, pickup in the northeast." })}
      <input type="hidden" id="mk-reply-lid" value="${esc(l.id)}"><input type="hidden" id="mk-reply-qid" value="${esc(q.id)}">`
    });
  },
  "market-reply": () => {
    const s2 = get();
    const m = marketStore(s2);
    const me = marketMe(s2);
    const l = m.listings.find((x) => x.id === val("mk-reply-lid"));
    const q = (l?.questions || []).find((x) => x.id === val("mk-reply-qid"));
    if (!l || !q) return toast("Question not found", "It may have been removed.", "warn");
    const office = ["admin", "sales"].includes(s2.role);
    if (String(l.sellerEmail || "").toLowerCase() !== String(me.email || "").toLowerCase() && !office) return toast("The seller answers this", "Only the seller or the office can reply.", "warn");
    const text = String(val("mk-reply-text") || "").trim().slice(0, 400);
    if (text.length < 2) return toast("Type an answer", "A few words is enough.", "warn");
    const prevReply = q.reply || "";
    const prevAt = q.replyAt || "";
    q.reply = text;
    q.replyAt = (/* @__PURE__ */ new Date()).toISOString();
    addAudit({ action: "Market question answered", subject: l.id, outcome: `${l.title} · ${me.name}: ${text.slice(0, 80)}` });
    if (save() === false) {
      q.reply = prevReply;
      q.replyAt = prevAt;
      return toast("Could not save that", "Free a little space on this device and try again.", "warn");
    }
    closeModal();
    toast("Answer sent", "The buyer sees it on the item.", "ok");
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  },
  "market-chat-open": (id) => {
    const s2 = get();
    const m = marketStore(s2);
    const me = marketMe(s2);
    const l = m.listings.find((x) => x.id === id);
    if (!l) return toast("Listing not found", "It may have been removed.", "warn");
    if (!me.email) return toast("Sign in to join the chat", "Sign in to your account to read and send live auction messages.", "warn");
    const chat = marketChatOf(l);
    const live = l.status !== "sold";
    openModal({
      title: `Live auction chat · ${l.title || "Item"}`,
      subtitle: `${l.status === "sold" ? "Auction ended" : `${countdown(new Date(marketAuctionEnds(l)).toISOString())} left`} · ${chat.length} message${chat.length === 1 ? "" : "s"}`,
      wide: true,
      body: `<div class="mk-chat-modal-lines" id="mk-chat-modal-lines" data-chat-count="${chat.length}">${chat.length ? chat.map((msg) => `<div class="mk-chat-line"><b>${esc(msg.byName || "Member")}${msg.byRole && msg.byRole !== "member" ? ` <span class="tiny dim">${esc(marketChatRoleLabel(msg.byRole))}</span>` : ""}</b> <span class="tiny dim">${esc(fmtDateTime(msg.at || ""))}</span><div class="small">${esc(msg.text)}</div></div>`).join("") : `<div class="small muted">No messages yet. Start the conversation about this item.</div>`}</div>
      ${live ? `<div class="mk-chat-form mk-chat-form-modal mt12"><input id="mk-chat-modal-input" type="text" maxlength="400" placeholder="Message this live auction" aria-label="Live auction chat message" autocomplete="off" /><button type="button" class="btn sm primary" data-action="market-chat-send" data-id="${esc(l.id)}">${icon("send")}Send</button></div>
      <div class="tiny dim mt6">Everyone signed in sees these messages on the auction card. They update live while the auction runs. Keep it about the item, payment and handover.</div>` : `<div class="note mt10">${icon("check")} This auction has ended, so the chat is closed. The messages stay on the sale record.</div>`}
      <input type="hidden" id="mk-chat-listing" value="${esc(l.id)}">`
    });
  },
  "market-chat-send": (id, el) => {
    const s2 = get();
    const m = marketStore(s2);
    const me = marketMe(s2);
    const lid = String(el?.dataset?.id || id || val("mk-chat-listing") || "");
    const l = m.listings.find((x) => x.id === lid);
    if (!l) return toast("Listing not found", "It may have been removed.", "warn");
    if (!me.email) return toast("Sign in to chat", "Sign in to your account to send a live auction message.", "warn");
    if (l.status === "sold") return toast("Auction ended", "The live chat closes when the item sells.", "info");
    const formEl = el && el.closest ? el.closest(".mk-chat-form") : null;
    const input = (formEl && formEl.querySelector ? formEl.querySelector("input[type=text], input:not([type=hidden])") : null) || (el && el.querySelector ? el.querySelector("input[type=text], input:not([type=hidden])") : null) || document.getElementById(`mk-chat-${lid}`);
    const inputId = input && input.id ? input.id : `mk-chat-${lid}`;
    const text = String(input?.value || val(inputId) || "").trim().slice(0, 400);
    if (text.length < 1) return toast("Type a message", "Write a short question or note for the auction chat.", "warn");
    if (!Array.isArray(l.chat)) l.chat = [];
    const msg = { id: uid("MC"), byEmail: me.email, byName: me.name || "Member", byRole: marketChatRoleFor(l, me), at: (/* @__PURE__ */ new Date()).toISOString(), text };
    l.chat.push(msg);
    if (save() === false) {
      l.chat = l.chat.filter((x) => x && x.id !== msg.id);
      return toast("Could not send that", "Free a little space on this device and try again.", "warn");
    }
    const inModal = Boolean(el && el.closest && el.closest(".modal"));
    if (document.activeElement && typeof document.activeElement.blur === "function") document.activeElement.blur();
    if (inModal) {
      closeModal();
      if (typeof render === "function") render();
      handlersMarket["market-chat-open"](l.id);
    } else {
      if (typeof render === "function") render();
      else window.dispatchEvent(new HashChangeEvent("hashchange"));
    }
  },
  "market-ship-open": (id) => {
    const preselect = marketShipPreselect;
    marketShipPreselect = "";
    const s2 = get();
    const m = marketStore(s2);
    const me = marketMe(s2);
    const l = m.listings.find((x) => x.id === id);
    if (!l) return toast("Listing not found", "It may have been removed.", "warn");
    if (l.status !== "sold") return toast("Not sold yet", "Delivery options open after the item is sold.", "info");
    const isSeller = marketSameEmail(l.sellerEmail, me.email);
    const isBuyer = marketSameEmail(l.buyerEmail, me.email);
    const office = ["admin", "sales"].includes(s2.role);
    if (!isSeller && !isBuyer && !office) return toast("Buyer, seller or office only", "The delivery details and contract are saved for the two parties and the office.", "warn");
    const existing = marketDeliveryInfo(l) || { method: "", seller: marketDeliveryParty(null, l.sellerName || ""), buyer: marketDeliveryParty(null, l.buyerName || ""), buyerSigned: null, sellerSigned: null };
    const chosen = preselect || existing.method || "pickup";
    const canSeller = isSeller || office;
    const canBuyer = isBuyer || office;
    const pf = (label, fid, value, editable, placeholder = "") => field({ label, id: fid, value: value || "", placeholder, required: false, attrs: editable ? "" : "readonly", className: editable ? "" : "mk-readonly" });
    const tdSameCity = marketTdEligible(l, existing);
    openModal({
      title: "Delivery options & addresses",
      subtitle: `${l.title} · sold ${money(l.salePrice ?? l.price)} · Tool Delivery Driver: same city only, flat $100 + GST $5 = $105`,
      submitLabel: "Save delivery details",
      action: "market-shipment-save",
      wide: true,
      body: `<div class="receipt">
        ${kv("Item", esc(l.title || "Item"))}
        ${kv("Sale price", `<b>${money(l.salePrice ?? l.price)}</b> · paid directly between buyer and seller`)}
        ${kv("Seller", `${esc(l.sellerName || "Seller")}${l.sellerEmail ? ` · ${esc(l.sellerEmail)}` : ""}`)}
        ${kv("Buyer", `${esc(l.buyerName || "Buyer")}${l.buyerEmail ? ` · ${esc(l.buyerEmail)}` : ""}`)}
      </div>
      <div class="mk-delivery-options mt12">
        <div class="tiny dim mb6">Press a button to pick the delivery option. Press the Tool Delivery Driver button to use the same-city flat $100 + GST $5 = $105 delivery.</div>
        ${MARKET_DELIVERY_OPTIONS.map((o) => {
          const tdOff = o.id === "td_driver" && !tdSameCity;
          const isOn = chosen === o.id;
          return `<button type="button" class="mk-delivery-opt ts-zzz${isOn ? " on" : ""}" data-action="market-ship-pick" data-id="${o.id}" data-method="${o.id}" data-td-eligible="${o.id === "td_driver" ? (tdOff ? "0" : "1") : ""}" aria-pressed="${isOn ? "true" : "false"}"><span class="mk-delivery-opt-main"><b>${esc(o.id === "td_driver" ? "Use Tool Delivery Driver (same city)" : o.label)}</b><span class="tiny dim">${esc(o.blurb)}</span><span class="tiny"><b>${esc(tdOff ? "Same city only · enter matching buyer and seller cities to use flat $100 + GST $5 = $105" : o.priceLabel)}</b></span></span></button>`;
        }).join("")}
        <div class="tiny dim mt6" data-td-same-city="${tdSameCity ? "1" : "0"}">Tool Delivery Driver is same city only. Seller city: ${esc(existing.seller.city || l.city || "not entered")} · Buyer city: ${esc(existing.buyer.city || "not entered")}. To use it, pick the Tool Delivery Driver button, enter matching cities in both address blocks, then save.</div>
      </div>
      <input type="hidden" id="mk-ship-method" name="mk-ship-method" value="${esc(chosen)}">
      ${tdSameCity || chosen === "td_driver" ? tdFlatBreakdownHtml() : ""}
      <div class="grid g2 mt12">
        <div><div class="small" style="font-weight:650">Seller name &amp; address</div><div class="tiny dim">${canSeller ? "Type the seller's details." : "Only the seller or the office can change these."}</div>
          ${pf("Seller full name", "mk-ship-seller-name", existing.seller.name, canSeller, "Seller name")}
          ${pf("Street address", "mk-ship-seller-address", existing.seller.address, canSeller, "Street address")}
          <div class="grid g2" style="gap:8px">${pf("City", "mk-ship-seller-city", existing.seller.city, canSeller, "City")}${pf("Province", "mk-ship-seller-province", existing.seller.province || "Alberta", canSeller)}</div>
          <div class="grid g2" style="gap:8px">${pf("Postal code", "mk-ship-seller-postal", existing.seller.postal, canSeller, "T2A 1A1")}${pf("Phone", "mk-ship-seller-phone", existing.seller.phone, canSeller, "Optional")}</div>
        </div>
        <div><div class="small" style="font-weight:650">Buyer name &amp; address</div><div class="tiny dim">${canBuyer ? "Type the buyer's details." : "Only the buyer or the office can change these."}</div>
          ${pf("Buyer full name", "mk-ship-buyer-name", existing.buyer.name, canBuyer, "Buyer name")}
          ${pf("Street address", "mk-ship-buyer-address", existing.buyer.address, canBuyer, "Street address")}
          <div class="grid g2" style="gap:8px">${pf("City", "mk-ship-buyer-city", existing.buyer.city, canBuyer, "City")}${pf("Province", "mk-ship-buyer-province", existing.buyer.province || "Alberta", canBuyer)}</div>
          <div class="grid g2" style="gap:8px">${pf("Postal code", "mk-ship-buyer-postal", existing.buyer.postal, canBuyer, "T2A 1A1")}${pf("Phone", "mk-ship-buyer-phone", existing.buyer.phone, canBuyer, "Optional")}</div>
        </div>
      </div>
      <div class="note mt10">${icon("truck")} <b>Tool Delivery Driver</b> is same city only: buyer and seller city must match. Flat rate $100 + 5% GST ($5) = <b>$105</b>. Tiger Striped keeps <b>$20</b> and the driver gets <b>$80</b>. The driver saves the route snapshot and map tiles on the device so the pickup and drop-off still open with no service. <b>Canada Post price is TBD via Canada Post</b> for Regular Parcel and Xpresspost. Pickup and drop-off have no shipping charge. Changing the option, a name or an address after signing means both parties sign again.</div>
      <input type="hidden" id="mk-ship-listing" value="${esc(l.id)}">`
    });
  },
  "market-shipment-save": () => {
    const s2 = get();
    const m = marketStore(s2);
    const me = marketMe(s2);
    const l = m.listings.find((x) => x.id === val("mk-ship-listing"));
    if (!l) return toast("Listing not found", "It may have been removed.", "warn");
    if (l.status !== "sold") return toast("Not sold yet", "Delivery options open after the item is sold.", "info");
    const isSeller = marketSameEmail(l.sellerEmail, me.email);
    const isBuyer = marketSameEmail(l.buyerEmail, me.email);
    const office = ["admin", "sales"].includes(s2.role);
    if (!isSeller && !isBuyer && !office) return toast("Buyer, seller or office only", "The delivery details and contract are saved for the two parties and the office.", "warn");
    const method = val("mk-ship-method") || document.querySelector('input[name="mk-ship-method"]:checked')?.value || "";
    const opt = marketDeliveryOption(method);
    if (!opt) return toast("Choose a delivery option", "Pick pickup, drop off, Canada Post Regular Parcel, Canada Post Xpresspost or Tool Delivery Driver.", "warn");
    const readParty = (who) => marketDeliveryParty({
      name: val(`mk-ship-${who}-name`), address: val(`mk-ship-${who}-address`), city: val(`mk-ship-${who}-city`),
      province: val(`mk-ship-${who}-province`) || "Alberta", postal: val(`mk-ship-${who}-postal`), phone: val(`mk-ship-${who}-phone`)
    });
    const prev = marketDeliveryInfo(l) || { method: "", seller: marketDeliveryParty(null, l.sellerName || ""), buyer: marketDeliveryParty(null, l.buyerName || ""), buyerSigned: null, sellerSigned: null };
    const typedSeller = readParty("seller");
    const typedBuyer = readParty("buyer");
    const seller = (isSeller || office) ? typedSeller : { ...marketDeliveryParty(prev.seller, l.sellerName || ""), email: "" };
    const buyer = (isBuyer || office) ? typedBuyer : { ...marketDeliveryParty(prev.buyer, l.buyerName || ""), email: "" };
    const cp = marketIsCp(method);
    if (method === "td_driver" && !(typeof tdFlatSameCity === "function" ? tdFlatSameCity(seller.city, buyer.city) : (String(seller.city || "").trim().toLowerCase() === String(buyer.city || "").trim().toLowerCase() && Boolean(String(seller.city || "").trim())))) {
      return toast("Same city only", "Tool Delivery Driver works only when the buyer and seller are in the same city. Enter matching cities or choose another delivery option.", "warn");
    }
    if (office) {
      if (!marketDeliveryPartyReady(seller, cp)) return toast("Seller name and address needed", `Enter the seller's full name, street address and city${cp ? " and a valid postal code" : ""}.`, "warn");
      if (!marketDeliveryPartyReady(buyer, cp)) return toast("Buyer name and address needed", `Enter the buyer's full name, street address and city${cp ? " and a valid postal code" : ""}.`, "warn");
    } else if (isSeller && !marketDeliveryPartyReady(seller, cp)) {
      return toast("Seller name and address needed", `Enter your full name, street address and city${cp ? " and a valid postal code" : ""}.`, "warn");
    } else if (isBuyer && !marketDeliveryPartyReady(buyer, cp)) {
      return toast("Buyer name and address needed", `Enter your full name, street address and city${cp ? " and a valid postal code" : ""}.`, "warn");
    }
    const next = marketDeliveryNext(l, { method, seller, buyer }, me);
    if (!next) return toast("Could not save delivery details", "Try again in a moment.", "warn");
    if (method === "td_driver" && !next.tdRequestId && typeof tdFlatCreateRequest === "function") {
      const tdReq = tdFlatCreateRequest({
        source: "Tiger Market", sourceLabel: "Tiger Market", sourceRef: l.id,
        party: l.buyerName || buyer.name || "Buyer", requestedByName: me.name || buyer.name || "Buyer",
        email: l.buyerEmail || me.email || "", phone: buyer.phone || seller.phone || "",
        sellerCity: seller.city, buyerCity: buyer.city,
        pickupAddress: seller.address, dropoffAddress: buyer.address,
        tools: `Tiger Market item: ${l.title || "Item"} (listing ${l.id})`, toolCount: 1,
        notes: `Buyer pays flat $105 ($100 + $5 GST); Tiger Striped keeps $20; driver gets $80.`
      });
      if (!tdReq) return toast("Tool Delivery job not created", "Check both addresses and that the buyer and seller city match.", "warn");
      next.tdRequestId = tdReq.id;
    }
    const hadSig = Boolean(prev.buyerSigned || prev.sellerSigned);
    const cleared = hadSig && !next.buyerSigned && !next.sellerSigned;
    const previous = l.delivery === undefined ? null : JSON.parse(JSON.stringify(l.delivery));
    l.delivery = next;
    addAudit({ actor: me.name || "Member", action: "Market delivery option saved", subject: l.id, outcome: `${l.title || "Item"} · ${opt.label} · ${next.priceLabel}${method === "td_driver" ? ` · same city ${seller.city}/${buyer.city} · Tool Delivery job ${next.tdRequestId || ""}` : ""} · ${me.name || me.email}` });
    if (save() === false) {
      if (previous) l.delivery = previous; else delete l.delivery;
      return toast("Could not save delivery details", "Free a little space on this device and try again.", "warn");
    }
    closeModal();
    const ready = marketDeliveryReady(next);
    if (cleared) toast("Delivery details changed", "Both parties must sign the contract again because the option or an address changed.", "warn");
    else if (method === "td_driver") toast("Tool Delivery Driver saved", `Same city ${seller.city}/${buyer.city} · flat $100 + GST $5 = $105 · Tiger Striped keeps $20 · driver gets $80 · Tool Delivery job ${next.tdRequestId || ""} · driver saves the map for offline use`, "ok");
    else if (ready) toast("Delivery details saved", `${opt.label} · ${next.priceLabel}${next.buyerSigned || next.sellerSigned ? " · earlier signatures kept" : " · ready for signatures"}`, "ok");
    else toast("Delivery details saved", `${opt.label} · ${next.priceLabel}. Waiting for the other party to enter their name and address.`, "ok");
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    handlersMarket["market-contract-open"](l.id);
  },
  "market-contract-open": (id) => {
    const s2 = get();
    const m = marketStore(s2);
    const me = marketMe(s2);
    const l = m.listings.find((x) => x.id === id);
    if (!l) return toast("Listing not found", "It may have been removed.", "warn");
    if (l.status !== "sold") return toast("Not sold yet", "The sale and delivery contract opens after the item is sold.", "info");
    const isSeller = marketSameEmail(l.sellerEmail, me.email);
    const isBuyer = marketSameEmail(l.buyerEmail, me.email);
    const office = ["admin", "sales"].includes(s2.role);
    if (!isSeller && !isBuyer && !office) return toast("Buyer, seller or office only", "The contract is saved for the two parties and the office.", "warn");
    const info = marketDeliveryInfo(l);
    const ready = marketDeliveryReady(info);
    const status = marketDeliveryStatus(l);
    const canBuyerSign = ready && isBuyer && !info.buyerSigned;
    const canSellerSign = ready && isSeller && !info.sellerSigned;
    openModal({
      title: "Buy and sell & delivery contract",
      subtitle: `${l.title || "Item"} · contract TSM-${l.id} · ${status.label}`,
      wide: true,
      body: `${marketContractHtml(l, info)}
      <div class="btn-row mt12">
        <button type="button" class="btn ghost sm" data-action="market-ship-open" data-id="${esc(l.id)}">${icon("truck")}Edit delivery option &amp; addresses</button>
        ${canBuyerSign ? `<button type="button" class="btn primary sm" data-action="market-sign-open" data-id="${esc(l.id)}" data-role="buyer">${icon("file")}Sign as buyer</button>` : ""}
        ${canSellerSign ? `<button type="button" class="btn primary sm" data-action="market-sign-open" data-id="${esc(l.id)}" data-role="seller">${icon("file")}Sign as seller</button>` : ""}
      </div>
      <div class="note mt10">${icon("shield")} ${!ready ? "Add the delivery option and both parties' names and addresses before signing." : status.fullySigned ? "Both parties signed. This signed contract is saved here, in the other party's portal and in the office Market ledger." : "Both parties must sign from their own account before handover or shipping."}</div>
      ${!isBuyer && !isSeller && office ? `<div class="tiny dim mt6">Office view: the buyer and seller each sign from their own account. The office can update delivery details for either side.</div>` : ""}`
    });
  },
  "market-sign-open": (id, el) => {
    const s2 = get();
    const m = marketStore(s2);
    const me = marketMe(s2);
    const lid = String(el?.dataset?.id || id || "");
    const role = String(el?.dataset?.role || "");
    const l = m.listings.find((x) => x.id === lid);
    if (!l) return toast("Listing not found", "It may have been removed.", "warn");
    if (l.status !== "sold") return toast("Not sold yet", "Signing opens after the item is sold.", "info");
    if (!["buyer", "seller"].includes(role)) return toast("Choose a signing role", "Open the contract and choose sign as buyer or sign as seller.", "warn");
    const isBuyer = marketSameEmail(l.buyerEmail, me.email);
    const isSeller = marketSameEmail(l.sellerEmail, me.email);
    if (role === "buyer" && !isBuyer) return toast("Buyer signs this side", "Only the buyer's own account can sign as buyer.", "warn");
    if (role === "seller" && !isSeller) return toast("Seller signs this side", "Only the seller's own account can sign as seller.", "warn");
    const info = marketDeliveryInfo(l);
    if (!marketDeliveryReady(info)) return toast("Delivery details first", "Choose the delivery option and enter both parties' names and addresses before signing.", "warn");
    if (role === "buyer" && info.buyerSigned) return toast("Buyer already signed", "The buyer signature is on the contract.", "info");
    if (role === "seller" && info.sellerSigned) return toast("Seller already signed", "The seller signature is on the contract.", "info");
    openModal({
      title: `Sign as ${role}`,
      subtitle: `${l.title || "Item"} · contract TSM-${l.id} · ${info.methodLabel} · ${info.priceLabel}`,
      submitLabel: "Sign contract",
      action: "market-sign-submit",
      wide: true,
      body: `${marketContractHtml(l, info)}
      <label class="mk-xp-check mt12" for="mk-sign-agree"><input type="checkbox" id="mk-sign-agree" value="1" /> <span><b>I have read and agree to the buy and sell and delivery option contract.</b> I am signing as the ${esc(role)}.</span></label>
      ${field({ label: "Type your full name to sign", id: "mk-sign-name", value: me.name || "", placeholder: "Full name", hint: "Typing your name and ticking the box is your electronic signature on this contract." })}
      <input type="hidden" id="mk-sign-id" value="${esc(l.id)}"><input type="hidden" id="mk-sign-role" value="${esc(role)}">`
    });
  },
  "market-sign-submit": () => {
    const s2 = get();
    const m = marketStore(s2);
    const me = marketMe(s2);
    const l = m.listings.find((x) => x.id === val("mk-sign-id"));
    if (!l) return toast("Listing not found", "It may have been removed.", "warn");
    if (l.status !== "sold") return toast("Not sold yet", "Signing opens after the item is sold.", "info");
    const role = String(val("mk-sign-role") || "");
    const isBuyer = marketSameEmail(l.buyerEmail, me.email);
    const isSeller = marketSameEmail(l.sellerEmail, me.email);
    if ((role === "buyer" && !isBuyer) || (role === "seller" && !isSeller)) return toast("That signature is not yours to sign", "Each party signs from their own account.", "warn");
    const info = marketDeliveryInfo(l);
    if (!marketDeliveryReady(info)) return toast("Delivery details first", "Choose the delivery option and enter both parties' names and addresses before signing.", "warn");
    if (!document.getElementById("mk-sign-agree")?.checked) return toast("Agree to the contract", "Tick the box to confirm you have read and agree to the buy and sell and delivery option contract.", "warn");
    const name = String(val("mk-sign-name") || "").trim().slice(0, 80);
    if (name.length < 2) return toast("Type your full name", "Your typed full name is your signature.", "warn");
    const signedAt = (/* @__PURE__ */ new Date()).toISOString();
    const sig = { name, at: signedAt, agreement: "TSM-BSD-2026-12" };
    const next = marketDeliveryNext(l, role === "buyer" ? { buyerSigned: sig } : { sellerSigned: sig }, me);
    if (!next) return toast("Could not sign", "Try again in a moment.", "warn");
    const previous = l.delivery === undefined ? null : JSON.parse(JSON.stringify(l.delivery));
    l.delivery = next;
    addAudit({ actor: me.name || role, action: "Market delivery contract signed", subject: l.id, outcome: `${l.title || "Item"} · signed as ${role} by ${name} · ${next.methodLabel} · ${next.priceLabel}` });
    if (save() === false) {
      if (previous) l.delivery = previous; else delete l.delivery;
      return toast("Could not save the signature", "Free a little space on this device and try again.", "warn");
    }
    closeModal();
    const status = marketDeliveryStatus(l);
    toast("Contract signed", status.fullySigned ? `${l.title || "Item"} · both parties signed. The signed contract is saved in both portals and the office ledger.` : `${l.title || "Item"} · ${role} signed as ${name}. Waiting for the other party's signature.`, "ok");
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    handlersMarket["market-contract-open"](l.id);
  },
  "market-stock-open": (id) => {
    const s2 = get();
    const m = marketStore(s2);
    const me = marketMe(s2);
    const l = m.listings.find((x) => x.id === id);
    if (!l) return toast("Listing not found", "It may have been removed.", "warn");
    if (!marketSameEmail(l.sellerEmail, me.email) && !["admin", "sales"].includes(s2.role)) return toast("Seller only", "Only the seller or the office can change the stock count.", "warn");
    if (l.status === "sold") return toast("Already sold", "Stock cannot be changed on a sold listing.", "info");
    const n = marketStockOf(l);
    openModal({
      title: "Edit stock",
      subtitle: `${l.title} · ${n === null ? "not counted" : marketStockText(l)}`,
      submitLabel: "Save stock",
      action: "market-stock-save",
      body: `${field({ label: "Stock count", id: "mk-stock-edit", type: "number", min: "0", step: "1", value: n === null ? "" : String(n), placeholder: "How many you have", hint: "How many you have now. Type 0 for sold out. Leave it blank for not counted.", required: false })}
      <div class="note mt10">${icon("archive")} The stock count shows on the Market listing cards and the phone swipe deck while the office Market stock bar is open. Change it any time your stock changes.</div>
      <input type="hidden" id="mk-stock-listing" value="${esc(l.id)}">`
    });
  },
  "market-stock-save": () => {
    const s2 = get();
    const m = marketStore(s2);
    const me = marketMe(s2);
    const l = m.listings.find((x) => x.id === val("mk-stock-listing"));
    if (!l) return toast("Listing not found", "It may have been removed.", "warn");
    if (!marketSameEmail(l.sellerEmail, me.email) && !["admin", "sales"].includes(s2.role)) return toast("Seller only", "Only the seller or the office can change the stock count.", "warn");
    if (l.status === "sold") return toast("Already sold", "Stock cannot be changed on a sold listing.", "info");
    const raw = String(val("mk-stock-edit") || "").trim();
    const num = raw === "" ? null : Number(raw);
    if (num !== null && (!Number.isFinite(num) || num < 0 || Math.round(num) !== num || num > 9999)) return toast("Check that stock count", "Type a whole number from 0 to 9999, or leave it blank for not counted.", "warn");
    const prev = l.stock;
    const prevAt = l.stockUpdatedAt || "";
    const prevBy = l.stockUpdatedBy || "";
    l.stock = num;
    l.stockUpdatedAt = (/* @__PURE__ */ new Date()).toISOString();
    l.stockUpdatedBy = me.name || me.email;
    addAudit({ action: "Market stock changed", subject: l.id, outcome: `${l.title} · ${marketStockText({ stock: prev })} to ${num === null ? "Not counted" : marketStockText(l)} · ${me.name || me.email}` });
    if (save() === false) {
      l.stock = prev;
      l.stockUpdatedAt = prevAt;
      l.stockUpdatedBy = prevBy;
      return toast("Could not save the stock", "Free a little space on this device and try again.", "warn");
    }
    closeModal();
    toast("Stock updated", `${l.title} · ${marketStockText(l)}`, "ok");
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  },
  "market-remove": (id) => {
    const s2 = get();
    const m = marketStore(s2);
    const me = marketMe(s2);
    const l = m.listings.find((x) => x.id === id);
    if (!l) return;
    if (l.status === "sold") return toast("Sold sales stay on the books", "The sale and its 5% fee are in the ledger. Ask the office if it needs correcting.", "warn");
    if (marketBidsOf(l).length) return toast("Bids are in", "An auction with bids cannot be removed. Close and award it instead.", "warn");
    if (String(l.sellerEmail || "") !== me.email && !["admin", "sales"].includes(s2.role)) return toast("Not yours to remove", "Only the seller or the office can take a listing down.", "warn");
    const before = m.listings.slice();
    m.listings = m.listings.filter((x) => x.id !== id);
    addAudit({ action: "Market listing removed", subject: l.id, outcome: `${l.title} · ${me.name}` });
    if (save() === false) {
      m.listings = before;
      return toast("Could not remove that", "Free a little space on this device and try again.", "warn");
    }
    closeModal();
    toast("Listing removed", l.title, "info");
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  }
};
