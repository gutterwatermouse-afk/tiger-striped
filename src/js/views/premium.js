  // files/js/views/premium.js
  /* Tiger Premium: the premium side of the Tiger Striped Store. It has a Month
     preset and a Quarter preset, a premium storefront, store reviews and a
     checkout that records the payment and starts the membership. */
  var PREMIUM_GST_RATE = 0.05;
  var PREMIUM_DEVICE_CATEGORY = "Devices";
  /* Member benefit rates used by Pawn, Market, TradeSbook and Tool Delivery. */
  var PREM_PAWN_LOAN_FEE_PCT = 0.2;
  var PREM_PAWN_LAYAWAY_DOWN_PCT = 0.1;
  var PREM_MARKET_FEE_PCT = 0.03;
  var PREM_TRADESBOOK_BOOST_OFF = 0.5;
  var PREM_DELIVERY_FEE_OFF = 0.15;
  var PREMIUM_PLANS = [
    {
      id: "month",
      label: "Monthly",
      badge: "Month preset",
      base: 19.99,
      days: 30,
      note: "One month at a time. Renews every 30 days.",
      points: ["30 days of Tiger Premium", "Renews every 30 days", "One payment by e-Transfer or store credit", "All member benefits on Pawn, Market, TradeSbook, ads and Tool Delivery"]
    },
    {
      id: "quarter",
      label: "Quarterly",
      badge: "Quarter preset",
      base: 49.99,
      days: 90,
      device: true,
      note: "Three months in one payment. Includes one free Tiger Striped device. Saves $10.48 against three monthly payments.",
      points: ["90 days of Tiger Premium", "One free Tiger Striped device from the Devices collection", "Saves $10.48 against three monthly payments", "Renews every 90 days", "All member benefits on Pawn, Market, TradeSbook, ads and Tool Delivery"]
    }
  ];
  var premiumPlan = (id) => PREMIUM_PLANS.find((p) => p.id === id) || PREMIUM_PLANS[0];
  var premiumTotals = (plan) => {
    const p = plan || PREMIUM_PLANS[0];
    const base = round2(Number(p.base) || 0);
    const gst = round2(base * PREMIUM_GST_RATE);
    return { base, gst, total: round2(base + gst) };
  };
  var premiumDayEnd = (day) => {
    const key = String(day || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return 0;
    const stamp = new Date(`${key}T23:59:59`).getTime();
    return Number.isFinite(stamp) ? stamp : 0;
  };
  var premiumSeedReviews = () => {
    const ago = (days) => (/* @__PURE__ */ new Date(Date.now() - days * 864e5)).toISOString();
    return [
      { id: "PRV-SEED-1", name: "Dana K.", email: "", role: "Tiger Premium member", rating: 5, title: "The Black & Copper watch is stunning", body: "Ordered the Tiger Striped Black & Copper Watch on a Tuesday and it was at my door in Calgary by Friday. The dial looks even better in person. The box and the cloth were a nice touch.", at: ago(4) },
      { id: "PRV-SEED-2", name: "Marcus T.", email: "", role: "Store customer", rating: 5, title: "Diamond pendant arrived safe and on time", body: "The 0.50 ct diamond pendant necklace came insured, tracked and on time. The office emailed the tracking number the same day. My wife has not taken it off since.", at: ago(11) },
      { id: "PRV-SEED-3", name: "Priya S.", email: "", role: "Tiger Premium member", rating: 4, title: "Work boots are tough and true to size", body: "The work boots fit true to size and the lug sole is holding up on site. Delivery took one extra day. Checkout was quick and the renewal date showed right away.", at: ago(19) },
      { id: "PRV-SEED-4", name: "Jordan M.", email: "", role: "Store customer", rating: 5, title: "Easy checkout and fast answers", body: "Paid by e-Transfer and had a reply from the store within the hour. The hoodie and the tumbler both arrived in the same parcel. I will order again.", at: ago(27) }
    ];
  };
  /* One state object is cleaned one time. The handler that checks a member
     and then writes the payment must hold the same premium object as the
     state, so a second call never replaces it with a fresh copy. */
  var premiumReadyStates = typeof WeakSet === "function" ? /* @__PURE__ */ new WeakSet() : null;
  var premiumEnsure = (s2 = get()) => {
    if (!s2 || typeof s2 !== "object") return { plan: "month", members: {}, reviews: [], payments: [], seedVersion: 1 };
    if (premiumReadyStates && premiumReadyStates.has(s2) && s2.premium && typeof s2.premium === "object" && !Array.isArray(s2.premium)) return s2.premium;
    const held = s2.premium && typeof s2.premium === "object" && !Array.isArray(s2.premium) ? s2.premium : {};
    const members = {};
    const rawMembers = held.members && typeof held.members === "object" && !Array.isArray(held.members) ? held.members : {};
    Object.keys(rawMembers).forEach((key) => {
      const row = rawMembers[key];
      if (!row || typeof row !== "object") return;
      const email = String(row.email || key || "").trim().toLowerCase().slice(0, 160);
      if (!email || !email.includes("@")) return;
      const day = String(row.expiresAt || "").slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
      members[email] = {
        email,
        name: String(row.name || "").slice(0, 80),
        planId: premiumPlan(row.planId).id,
        startedAt: typeof row.startedAt === "string" ? row.startedAt.slice(0, 40) : "",
        expiresAt: day,
        paymentId: String(row.paymentId || "").slice(0, 60),
        deviceId: String(row.deviceId || "").slice(0, 60),
        deviceName: String(row.deviceName || "").slice(0, 100),
        method: row.method === "store-credit" ? "store-credit" : "etransfer",
        status: row.status === "cancelled" ? "cancelled" : "active"
      };
    });
    const rawReviews = Array.isArray(held.reviews) ? held.reviews : [];
    const reviews = rawReviews.filter((r) => r && r.id && String(r.body || "").trim()).map((r) => ({
      id: String(r.id).slice(0, 60),
      name: String(r.name || "Store customer").slice(0, 60),
      email: String(r.email || "").trim().toLowerCase().slice(0, 160),
      role: String(r.role || "").slice(0, 60),
      rating: Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5))),
      title: String(r.title || "").slice(0, 100),
      body: String(r.body || "").replace(/\s+/g, " ").trim().slice(0, 1200),
      at: typeof r.at === "string" && r.at ? r.at.slice(0, 40) : ""
    }));
    const seedVersion = Math.max(0, Number(held.seedVersion) || 0);
    if (!reviews.length && seedVersion < 1) reviews.push(...premiumSeedReviews());
    const rawPays = Array.isArray(held.payments) ? held.payments : [];
    const payments = rawPays.filter((p) => p && p.id && p.email).slice(-500).map((p) => {
      const pl = premiumPlan(p.planId);
      return {
        id: String(p.id).slice(0, 60),
        at: typeof p.at === "string" ? p.at.slice(0, 40) : "",
        email: String(p.email || "").trim().toLowerCase().slice(0, 160),
        name: String(p.name || "").slice(0, 80),
        planId: pl.id,
        planLabel: pl.label,
        base: round2(Number(p.base) || 0),
        gst: round2(Number(p.gst) || 0),
        total: round2(Number(p.total) || 0),
        method: p.method === "store-credit" ? "store-credit" : "etransfer",
        status: "paid",
        reference: String(p.reference || "").slice(0, 60),
        deviceId: String(p.deviceId || "").slice(0, 60),
        deviceName: String(p.deviceName || "").slice(0, 100),
        renewedFrom: typeof p.renewedFrom === "string" ? p.renewedFrom.slice(0, 10) : ""
      };
    });
    s2.premium = {
      plan: premiumPlan(held.plan).id,
      members,
      reviews: reviews.slice(-1000),
      payments,
      seedVersion: Math.max(1, seedVersion)
    };
    if (premiumReadyStates) premiumReadyStates.add(s2);
    return s2.premium;
  };
  var premiumGuest = (s2 = get()) => Boolean(s2 && s2.auth && (s2.auth.signedOut || !s2.auth.onboarded));
  var premiumCurrentEmail = (s2 = get()) => {
    try {
      if (typeof tigerStoreMe === "function") return String(tigerStoreMe(s2).email || "").trim().toLowerCase();
    } catch (err) {
    }
    return String(s2?.auth?.email || s2?.remote?.email || "").trim().toLowerCase();
  };
  var premiumMemberAny = (s2 = get(), email = "") => {
    const data = premiumEnsure(s2);
    const key = String(email || premiumCurrentEmail(s2) || "").trim().toLowerCase();
    return key ? data.members[key] || null : null;
  };
  var premiumMember = (s2 = get(), email = "") => {
    const row = premiumMemberAny(s2, email);
    if (!row || row.status === "cancelled") return null;
    const end = premiumDayEnd(row.expiresAt);
    if (!end || end <= Date.now()) return null;
    return { ...row, active: true };
  };
  var premiumIsActive = (s2 = get(), email = "") => Boolean(premiumMember(s2, email));
  var premiumReviewSummary = (reviews) => {
    const list = Array.isArray(reviews) ? reviews : [];
    const count = list.length;
    const total = list.reduce((n, r) => n + Math.min(5, Math.max(1, Math.round(Number(r.rating) || 0))), 0);
    const average = count ? Math.round(total / count * 10) / 10 : 0;
    const dist = [5, 4, 3, 2, 1].map((n) => ({ stars: n, count: list.filter((r) => Math.round(Number(r.rating) || 0) === n).length }));
    return { count, total, average, dist };
  };
  var premiumIsMemberReview = (r) => /tiger premium/i.test(String(r && r.role || ""));
  var premiumBadgeHtml = (small = false, title = "Tiger Premium member") => `<span class="prem-badge${small ? " sm" : ""}" data-premium-badge="1" title="${esc(title)}">${icon("star")}Premium</span>`;
  /* Devices in the Tiger Striped Store that a Quarter preset member can pick
     as the free device included with the 90-day membership. */
  var premiumDevices = (s2 = get()) => {
    const data = typeof tigerStoreData === "function" ? tigerStoreData(s2) : { items: [] };
    return (Array.isArray(data.items) ? data.items : []).filter((i) => i && i.active !== false && String(i.category || "") === PREMIUM_DEVICE_CATEGORY && (typeof tigerStoreStock !== "function" || tigerStoreStock(i.stock) === null || tigerStoreStock(i.stock) > 0));
  };
  var premiumDeviceById = (id, s2 = get()) => premiumDevices(s2).find((i) => String(i.id) === String(id || "")) || null;
  var premReviewUi = { stars: "all", type: "all", sort: "newest", q: "" };
  var premiumReviewSortList = [
    { id: "newest", label: "Newest first" },
    { id: "oldest", label: "Oldest first" },
    { id: "highest", label: "Highest rating" },
    { id: "lowest", label: "Lowest rating" }
  ];
  var premiumReviewMatches = (r, ui = premReviewUi) => {
    if (!r) return false;
    const stars = String(ui.stars || "all");
    if (stars !== "all" && Math.round(Number(r.rating) || 0) !== Number(stars)) return false;
    const type = String(ui.type || "all");
    if (type === "member" && !premiumIsMemberReview(r)) return false;
    if (type === "customer" && premiumIsMemberReview(r)) return false;
    const words = String(ui.q || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length) {
      const hay = [r.name, r.title, r.body, r.role].join(" ").toLowerCase();
      if (!words.every((w) => hay.includes(w))) return false;
    }
    return true;
  };
  var premiumReviewSort = (list, sort = premReviewUi.sort) => {
    const rows = (Array.isArray(list) ? list : []).slice();
    const at = (r) => String(r && r.at || "");
    if (sort === "oldest") return rows.sort((a, b) => at(a).localeCompare(at(b)));
    if (sort === "highest") return rows.sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0) || at(b).localeCompare(at(a)));
    if (sort === "lowest") return rows.sort((a, b) => (Number(a.rating) || 0) - (Number(b.rating) || 0) || at(b).localeCompare(at(a)));
    return rows.sort((a, b) => at(b).localeCompare(at(a)));
  };
  /* One compact "Store reviews" card that sits on the Tiger Striped Store page
     and points to the full review list on the Tiger Premium storefront. */
  var tigerStoreReviewsCard = (s2 = get()) => {
    const data = premiumEnsure(s2);
    const sum = premiumReviewSummary(data.reviews);
    const latest = data.reviews.slice().sort((a, b) => String(b.at || "").localeCompare(String(a.at || ""))).slice(0, 2);
    return `<div class="card mb18 ts-reviews-card" id="tiger-store-reviews" data-review-count="${sum.count}" data-review-average="${sum.average}">
      <div class="card-head"><h3>${icon("star")}Store reviews</h3><div class="right flex gap8 wrap">${badge(`${sum.count} review${sum.count === 1 ? "" : "s"}`, "viking")}${sum.count ? badge(`${sum.average.toFixed(1)} out of 5`, "ok") : ""}</div></div>
      <div class="ts-reviews-row">
        <div class="ts-reviews-score">${sum.count ? `<b class="num">${sum.average.toFixed(1)}</b>${stars(sum.average)}<span class="tiny dim">${sum.count} review${sum.count === 1 ? "" : "s"} from shoppers</span>` : `<span class="small muted">No store reviews yet.</span>`}</div>
        <div class="small muted">Read what buyers say about Tiger Striped Store items, or write your own review. Reviews live on the Tiger Premium storefront.</div>
        <div class="btn-row"><a class="btn primary sm" href="#/premium" id="ts-reviews-open-premium">${icon("star")}Read store reviews</a><a class="btn ghost sm" href="#/premium" id="ts-reviews-open-premium-join">${icon("card")}Tiger Premium</a></div>
      </div>
      ${latest.length ? `<div class="ts-reviews-strip">${latest.map((r) => `<div class="ts-review-quote" data-review-id="${esc(r.id)}"><div class="tiny dim">${stars(r.rating)} ${esc(r.title || "Store review")}</div><div class="small">\u201C${esc(r.body.length > 140 ? `${r.body.slice(0, 140)}\u2026` : r.body)}\u201D</div><div class="tiny dim">\u2014 ${esc(r.name || "Store customer")}</div></div>`).join("")}</div>` : ""}
    </div>`;
  };
  var premiumFeatured = (s2 = get()) => {
    const data = typeof tigerStoreData === "function" ? tigerStoreData(s2) : { items: [] };
    const live = (Array.isArray(data.items) ? data.items : []).filter((i) => i && i.active !== false);
    const wanted = ["ts-tiger-watch", "ts-watch-diamond-steel", "ts-necklace-diamond-solitaire", "ts-necklace-diamond-pave"];
    const picks = wanted.map((id) => live.find((i) => i.id === id)).filter(Boolean);
    if (picks.length < 4) {
      live.filter((i) => ["Watches", "Jewelry"].includes(i.category || "")).forEach((i) => {
        if (!picks.includes(i) && picks.length < 4) picks.push(i);
      });
    }
    return picks.slice(0, 4);
  };
  var premiumProductHtml = (item, tag = "") => {
    const price = typeof tigerStoreCash === "function" ? tigerStoreCash(item.price) : null;
    const gallery = typeof tsItemGallery === "function" ? tsItemGallery(item) : [];
    const photo = String(gallery[0] || item.photo || "");
    const photoCount = gallery.length;
    return `<a class="prem-product" href="#/premium-product/${encodeURIComponent(item.id)}" data-premium-product="${esc(item.id)}" data-photo-count="${photoCount}">
      <span class="prem-product-media">${photo ? `<img src="${esc(photo)}" alt="${esc(item.name || "Tiger Striped Store item")}" loading="lazy" decoding="async">` : `<span class="prem-product-fallback">${icon("star")}</span>`}${photoCount > 1 ? `<span class="prem-photo-count" aria-hidden="true">${photoCount} photos</span>` : ""}</span>
      <span class="prem-product-body"><span class="prem-product-cat">${tag ? `<span class="prem-device-tag">${esc(tag)}</span>` : `\n        ${esc(item.category || "Store")}`}</span><b>${esc(item.name || "Tiger Striped item")}</b><span class="prem-product-price">${price ? `${money(price)} <em>CAD</em>` : "See price in store"}</span></span>
    </a>`;
  };
  /* A Tiger Premium product page: the full store product page with the premium
     storefront look, a premium collection banner and a link back to the presets. */
  function premiumProductPage(param) {
    const s2 = get();
    const raw = (() => {
      try {
        return decodeURIComponent(String(param || "")).trim();
      } catch (err) {
        return String(param || "").trim();
      }
    })();
    const base = tigerStoreProductPage(raw);
    const item = typeof tigerStoreItemById === "function" ? tigerStoreItemById(raw, s2) : null;
    const live = Boolean(item && item.active !== false);
    const guest = premiumGuest(s2);
    const monthTotal = premiumTotals(premiumPlan("month")).total;
    const quarterTotal = premiumTotals(premiumPlan("quarter")).total;
    const hero = live ? `<div class="prem-product-banner" id="prem-product-banner" data-premium-product-id="${esc(item.id)}">
        <div class="prem-crown">${icon("star")} TIGER STRIPED MEMBERSHIP \xB7 PREMIUM COLLECTION</div>
        <div class="prem-product-banner-row">
          <div><b>${esc(item.name || "Tiger Striped item")}</b><span class="small">${esc(item.category || "Store")} \xB7 Delivered by mail \xB7 Month preset ${esc(money(monthTotal))} CAD or Quarter preset ${esc(money(quarterTotal))} CAD</span></div>
          <div class="btn-row"><a class="btn xs ghost" href="#/premium" id="prem-product-plans">${icon("star")}Tiger Premium plans</a><a class="btn xs ghost" href="#/tiger-store" id="prem-product-store">${icon("card")}Shop all items</a></div>
        </div>
      </div>` : "";
    const cta = live ? `<section class="prem-section prem-product-cta" id="prem-product-cta">
        <div class="prem-section-head"><h2>${icon("star")}Shop with Tiger Premium</h2><div class="right flex gap8 wrap">${badge(`Month preset \xB7 ${money(monthTotal)}`, "viking")}${badge(`Quarter preset \xB7 ${money(quarterTotal)}`, "viking")}</div></div>
        <div class="small muted">Tiger Premium gives you a membership card with your renewal date and a one-step premium checkout. Choose the Month preset for ${premiumPlan("month").days} days or the Quarter preset for ${premiumPlan("quarter").days} days. Every item on this page is a regular Tiger Striped Store item and uses your saved address at store checkout.</div>
        <div class="btn-row mt10"><a class="btn primary sm" href="#/premium" id="prem-product-join">${icon("card")}${guest ? "See Tiger Premium" : "Open Tiger Premium"}</a></div>
      </section>` : "";
    let html = String(base.html || "");
    html = html.replace('class="ts-store ts-product-page"', 'class="ts-store ts-premium ts-product-page"');
    html = html.replace(/href="#\/product\//g, 'href="#/premium-product/');
    html = html.replace(/<a class="btn ghost sm" href="#\/tiger-store" id="product-back">[\s\S]*?<\/a>/, `<a class="btn ghost sm" href="#/premium" id="product-back">${icon("star")}Back to Tiger Premium</a>`);
    if (live) {
      html = html.replace('<div class="ts-product-top">', `${hero}<div class="ts-product-top">`);
      html = html.replace("</article>", `</article>${cta}`);
    }
    return {
      title: `${live ? item.name || "Product" : "Product not found"} \xB7 Tiger Premium`,
      eyebrow: "Tiger Premium",
      html
    };
  }
  var premiumPresetTabs = (selectedId) => `<div class="prem-presets" id="prem-presets" role="tablist" aria-label="Tiger Premium preset">
    ${PREMIUM_PLANS.map((p) => {
      const t = premiumTotals(p);
      const on = p.id === selectedId;
      return `<button class="prem-preset${on ? " on" : ""}" type="button" role="tab" aria-selected="${on}" data-action="premium-preset" data-id="${p.id}" id="prem-preset-${p.id}"><span class="prem-preset-name">${esc(p.badge)}</span><span class="prem-preset-sub">${esc(money(t.total))} CAD \xB7 ${p.days} days</span></button>`;
    }).join("")}
  </div>`;
  var premiumPlanCard = (p, selectedId) => {
    const t = premiumTotals(p);
    const on = p.id === selectedId;
    return `<div class="prem-plan${on ? " on" : ""}" data-plan-card="${p.id}" data-plan-price="${t.total}" data-plan-base="${t.base}" data-plan-gst="${t.gst}">
      <div class="prem-plan-top"><span class="prem-plan-tag">${esc(p.badge)}</span>${badge(p.id === "quarter" ? "Best value \xB7 free device" : "Flexible", p.id === "quarter" ? "viking" : "muted")}</div>
      <h3>${esc(p.label)} membership</h3>
      <div class="prem-price"><span class="prem-cur">$</span><b class="num">${t.total.toFixed(2)}</b><span class="prem-per">CAD / ${p.id === "month" ? "month" : "quarter"}</span></div>
      <div class="prem-break">${esc(money(t.base))} + ${esc(money(t.gst))} GST (5%) \xB7 ${p.days} days</div>
      <ul class="prem-plan-pts">${p.points.map((line) => `<li>${icon("check")}${esc(line)}</li>`).join("")}</ul>
      <button class="btn ${on ? "primary" : "ghost"} block prem-plan-btn" type="button" data-action="premium-checkout-open" data-id="${p.id}" id="prem-join-${p.id}">${icon("card")}${on ? "Checkout" : "Choose & check out"} \xB7 ${esc(money(t.total))}</button>
    </div>`;
  };
  var premiumReviewCard = (r, hidden = false) => {
    const isMember = premiumIsMemberReview(r);
    const roleLabel = isMember ? "Tiger Premium member" : (r.role || "Store customer");
    return `<article class="prem-review" data-review-id="${esc(r.id)}" data-rating="${r.rating}" data-review-type="${isMember ? "member" : "customer"}" data-search="${esc([r.name, r.title, r.body, roleLabel].join(" ").toLowerCase())}"${hidden ? " hidden" : ""}>
    <div class="prem-review-top"><div><b>${esc(r.name || "Store customer")}</b> ${isMember ? premiumBadgeHtml(true) : (r.role ? `<span class="prem-review-role">${esc(r.role)}</span>` : `<span class="prem-review-role">${esc(roleLabel)}</span>`)}</div><span class="tiny dim">${r.at ? esc(fmtDate(r.at, true)) : ""}</span></div>
    <div class="prem-review-stars">${stars(r.rating)}<b class="num">${r.rating}.0</b></div>
    ${r.title ? `<div class="prem-review-title">${esc(r.title)}</div>` : ""}
    <p class="prem-review-body">${esc(r.body)}</p>
  </article>`;
  };
  function premiumStorefrontPage() {
    const s2 = get();
    const data = premiumEnsure(s2);
    const guest = premiumGuest(s2);
    const me = typeof tigerStoreMe === "function" ? tigerStoreMe(s2) : { email: "", name: "" };
    const email = guest ? "" : premiumCurrentEmail(s2);
    const member = guest ? null : premiumMember(s2, email);
    const row = guest ? null : premiumMemberAny(s2, email);
    const selected = premiumPlan(data.plan);
    const selectedTotals = premiumTotals(selected);
    const monthTotal = premiumTotals(premiumPlan("month")).total;
    const quarterTotal = premiumTotals(premiumPlan("quarter")).total;
    const sum = premiumReviewSummary(data.reviews);
    const sorted = premiumReviewSort(data.reviews, "newest");
    const reviewList = premiumReviewSort(data.reviews.filter((r) => premiumReviewMatches(r, { ...premReviewUi, q: "" })), premReviewUi.sort);
    const shownReviews = data.reviews.filter((r) => premiumReviewMatches(r)).length;
    const myReview = email ? sorted.find((r) => r.email && r.email === email) : null;
    const myPays = email ? data.payments.filter((p) => p.email === email).slice().reverse().slice(0, 12) : [];
    const featured = premiumFeatured(s2);
    const devices = premiumDevices(s2);
    const starCounts = (n) => data.reviews.filter((r) => Math.round(Number(r.rating) || 0) === n).length;
    const memberReviewCount = data.reviews.filter((r) => premiumIsMemberReview(r)).length;
    const rowPlan = row ? premiumPlan(row.planId) : null;
    const statusHtml = member
      ? `<div class="card mb18 prem-status on" id="prem-status" data-member="1" data-plan="${member.planId}" data-expires="${esc(member.expiresAt)}">
          <div class="card-head"><h3>${icon("star")}Your Tiger Premium membership</h3><div class="right flex gap8 wrap">${badge("Active", "ok")}${badge(`${rowPlan.label} preset`, "viking")}</div></div>
          <div class="prem-member-grid">
            ${kv("Member", esc(member.name || me.name || "Tiger Premium member"))}
            ${kv("Account", esc(email))}
            ${kv("Plan", `${esc(rowPlan.label)} preset \xB7 ${rowPlan.days} days \xB7 ${esc(money(premiumTotals(rowPlan).total))} incl. GST`)}
            ${kv("Member since", member.startedAt ? esc(fmtDate(member.startedAt, true)) : "\u2014")}
            ${kv("Renews", `<b>${esc(fmtDate(member.expiresAt, true))}</b>`)}
            ${kv("Last payment", `${member.method === "store-credit" ? "Store credit" : "e-Transfer"} \xB7 ${esc(member.paymentId || "recorded")}`)}
            ${member.planId === "quarter" && member.deviceName ? kv("Quarter device", `${esc(member.deviceName)} \xB7 shipped free` ) : ""}
          </div>
          <div class="small prem-member-note">${icon("calendar")} Renew before ${esc(fmtDate(member.expiresAt, true))} and the new term adds days to your current end date.</div>
          <div class="btn-row mt10">
            <button class="btn primary sm" type="button" data-action="premium-checkout-open" data-id="${member.planId}" id="prem-extend-btn">${icon("card")}Extend ${esc(rowPlan.label)} \xB7 ${esc(money(premiumTotals(rowPlan).total))}</button>
            ${member.planId === "month" ? `<button class="btn ghost sm" type="button" data-action="premium-preset" data-id="quarter" id="prem-status-switch">${icon("star")}Switch to Quarter preset</button>` : `<button class="btn ghost sm" type="button" data-action="premium-preset" data-id="month" id="prem-status-switch">${icon("star")}Switch to Month preset</button>`}
            <a class="btn ghost sm" href="#tiger-premium-reviews" id="prem-status-reviews">${icon("chat")}Read reviews</a>
          </div>
        </div>`
      : row && rowPlan
        ? `<div class="card mb18 prem-status ended" id="prem-status" data-member="0" data-plan="${rowPlan.id}" data-expires="${esc(row.expiresAt)}">
            <div class="card-head"><h3>${icon("star")}Your Tiger Premium membership</h3><div class="right flex gap8 wrap">${badge("Ended", "warn")}${badge(`${rowPlan.label} preset`, "muted")}</div></div>
            <div class="small muted">Your ${esc(rowPlan.label)} membership for ${esc(email)} ended on ${esc(fmtDate(row.expiresAt, true))}. Start a new Month or Quarter preset below and the membership begins again today.</div>
          </div>`
        : `<div class="card mb18 prem-status" id="prem-status" data-member="0">
            <div class="card-head"><h3>${icon("user")}${guest ? "Not signed in" : "You are not a Tiger Premium member yet"}</h3><div class="right">${badge("Visitor", "muted")}</div></div>
            <div class="small muted">${guest ? `Anyone can browse the Tiger Premium storefront, the Month and Quarter presets, and the store reviews. Sign in or create a customer account to check out a preset and write a review.` : `Pick the Month preset or the Quarter preset below, then press Checkout. The payment is recorded on ${esc(email)}, and your membership card with its renewal date appears here.`}</div>
            ${guest ? `<div class="btn-row mt10"><a class="btn primary sm" href="#/customer" id="prem-guest-signin">${icon("user")}Sign in or create an account</a><a class="btn ghost sm" href="#tiger-premium-plans" id="prem-guest-plans">${icon("card")}See the presets</a></div>` : ""}
          </div>`;
    const plansHtml = `<section class="prem-section" id="tiger-premium-plans" data-selected-plan="${selected.id}">
      <div class="prem-section-head"><h2>${icon("card")}Month and quarter presets</h2>${badge(`Selected: ${selected.badge} \xB7 ${money(selectedTotals.total)} CAD`, "viking")}</div>
      ${premiumPresetTabs(selected.id)}
      <div class="prem-plans">${PREMIUM_PLANS.map((p) => premiumPlanCard(p, selected.id)).join("")}</div>
      <div class="tiny prem-fine">Prices are in Canadian dollars. GST is 5% and is shown before you pay. The Quarter preset is ${money(quarterTotal)} for ${premiumPlan("quarter").days} days; three Month presets cost ${money(round2(monthTotal * 3))}, so the Quarter preset saves ${money(round2(monthTotal * 3 - quarterTotal))}.</div>
    </section>`;
    const benefits = [
      { id: "membership", icon: "card", title: "Membership card & renewal date", text: "Your plan, start date, renewal date and last payment live on your account, with a Premium badge beside your name.", href: "#/premium" },
      { id: "presets", icon: "calendar", title: "Month and Quarter presets", text: "Choose 30 days or 90 days. Extend before the renewal date and the new days add to your current end date.", href: "#/premium" },
      { id: "device", icon: "star", title: "Free device with Quarter", text: "The Quarter preset includes one free Tiger Striped device from the Devices collection, mailed to your saved address.", href: "#/premium" },
      { id: "store", icon: "star", title: "Premium collection & one-step checkout", text: "First look at watches, jewelry and gear in the Tiger Striped Store, with the premium collection pages and one-step checkout.", href: "#/tiger-store" },
      { id: "reviews", icon: "chat", title: "Store reviews & member voice", text: "Read every store review and post your own. Your reviews carry the Tiger Premium member badge.", href: "#/premium" },
      { id: "pawn", icon: "money", title: "TIGERS PAW-N · 20% loan fee & 10% layaway down", text: `Pay a ${Math.round(PREM_PAWN_LOAN_FEE_PCT * 100)}% pawn loan fee instead of 30% ($20 per $100, a $10 saving on every $100 borrowed). Start a layaway with ${Math.round(PREM_PAWN_LAYAWAY_DOWN_PCT * 100)}% down instead of 20%.`, href: "#/tigers-pawn" },
      { id: "market", icon: "gavel", title: "Tiger Market · 3% seller fee", text: `Keep 97% of every market sale. The Tiger Striped seller fee drops from 5% to ${Math.round(PREM_MARKET_FEE_PCT * 100)}% when you list and sell as a Premium member.`, href: "#/market" },
      { id: "tradesbook", icon: "spark", title: "TradeSbook · 50% off post boosts", text: `Boost your own TradeSbook post for ${Math.round(250 * (1 - PREM_TRADESBOOK_BOOST_OFF))} XP instead of 250 XP. The Super XP upgrade stays available for 72 hours pinned.`, href: "#/tradesbook" },
      { id: "advertising", icon: "star", title: "Advertising · priority review & first placement", text: "Premium advertisers get first place in the office review queue, a Tiger Premium advertiser badge on the live ad, and first placement when two ads share a page.", href: "#/advertising" },
      { id: "delivery", icon: "truck", title: "Tool Delivery · 15% off the Tiger Striped fee", text: `Premium members save ${Math.round(PREM_DELIVERY_FEE_OFF * 100)}% on the Tiger Striped fee on every tool delivery request. The driver payout stays the same.`, href: "#/tool-delivery" }
    ];
    const perksHtml = `<section class="prem-section prem-perks" id="tiger-premium-perks" data-premium-benefits="${benefits.length}">
      <div class="prem-section-head"><h2>${icon("spark")}Everything you get with Tiger Premium</h2>${member ? badge("Your benefits are active", "ok") : badge(`${benefits.length} member benefits`, "muted")}</div>
      <div class="small muted mb12">Tiger Premium works across the Tiger Striped Store, TIGERS PAW-N, Tiger Market, TradeSbook, Advertising and Tool Delivery. Join the Month or Quarter preset to turn every benefit on.</div>
      <div class="prem-perk-grid prem-benefit-grid">
        ${benefits.map((b) => `<div class="prem-perk" data-premium-benefit="${esc(b.id)}"><span class="prem-perk-ic">${icon(b.icon)}</span><b>${esc(b.title)}</b><span class="small">${esc(b.text)}</span><a class="btn xs ghost mt6" href="${esc(b.href)}" id="prem-benefit-${esc(b.id)}">Open ${esc(b.id === "presets" || b.id === "membership" || b.id === "device" || b.id === "reviews" ? "Tiger Premium" : b.id === "store" ? "the store" : b.id === "pawn" ? "TIGERS PAW-N" : b.id === "market" ? "Tiger Market" : b.id === "tradesbook" ? "TradeSbook" : b.id === "advertising" ? "Advertising" : "Tool Delivery")}</a></div>`).join("")}
      </div>
    </section>`;
    const deviceSection = devices.length
      ? `<section class="prem-section prem-devices" id="tiger-premium-devices" data-device-count="${devices.length}">
          <div class="prem-section-head"><h2>${icon("bolt")}Quarter preset devices</h2><div class="right flex gap8 wrap">${badge("Free with Quarter", "viking")}<a class="btn xs ghost" href="#/tiger-store" id="prem-devices-store">${icon("star")}See all devices</a></div></div>
          <div class="small muted">The Quarter preset includes one free Tiger Striped device from the Devices collection. Pick your device and enter the delivery address at checkout; we mail the device with your membership.</div>
          <div class="prem-products prem-device-grid">${devices.map((item) => premiumProductHtml(item, "Free with Quarter")).join("")}</div>
        </section>`
      : "";
    const collectionHtml = featured.length
      ? `<section class="prem-section" id="tiger-premium-collection">
          <div class="prem-section-head"><h2>${icon("star")}Premium collection</h2><div class="right flex gap8 wrap">${badge("From the Tiger Striped Store", "muted")}<a class="btn xs ghost" href="#/tiger-store" id="prem-collection-store">${icon("star")}Shop all items</a></div></div>
          <div class="prem-products">${featured.map((item) => premiumProductHtml(item)).join("")}</div>
        </section>`
      : "";
    const distribution = `<div class="prem-dist">${sum.dist.map((d) => `<div class="prem-dist-row" data-stars="${d.stars}"><span class="tiny">${d.stars} star${d.stars === 1 ? "" : "s"}</span><span class="prem-dist-bar"><i style="width:${sum.count ? Math.round(d.count / sum.count * 100) : 0}%"></i></span><span class="tiny num">${d.count}</span></div>`).join("")}</div>`;
    const reviewForm = guest
      ? `<div class="prem-review-form guest" id="prem-review-signin"><b>${icon("user")}Write a store review</b><div class="small">Sign in or create a customer account to write a store review. One review is kept for each account.</div><div class="btn-row mt8"><a class="btn primary sm" href="#/customer" id="prem-review-signin-btn">${icon("user")}Sign in to review</a></div></div>`
      : myReview
        ? `<div class="prem-review-form done" id="prem-review-done"><b>${icon("check")}Your review is live</b><div class="small">You posted a ${myReview.rating} star review${myReview.title ? ` titled \u201C${esc(myReview.title)}\u201D` : ""} on ${esc(fmtDate(myReview.at, true))}. One store review is kept for each account.</div></div>`
        : `<form class="prem-review-form" id="prem-review-form" data-action="premium-review-submit">
            <b>${icon("chat")}Write a store review</b>
            <div class="small muted">Signed in as ${esc(me.name || email)}. Tell other shoppers about the item and the delivery.</div>
            <div class="prem-review-fields">
              ${field({ label: "Star rating", id: "prem-review-rating", type: "select", value: "5", options: [{ value: "5", label: "5 stars \u2014 Excellent" }, { value: "4", label: "4 stars \u2014 Good" }, { value: "3", label: "3 stars \u2014 Okay" }, { value: "2", label: "2 stars \u2014 Poor" }, { value: "1", label: "1 star \u2014 Bad" }] })}
              ${field({ label: "Review title", id: "prem-review-title", value: "", placeholder: "For example: fast delivery and great quality", required: false })}
            </div>
            ${field({ label: "Your review", id: "prem-review-body", type: "textarea", rows: 3, value: "", placeholder: "What did you buy? How was the quality, the fit and the delivery?", required: true })}
            <div class="btn-row mt10"><button class="btn primary sm" type="submit" id="prem-review-submit">${icon("check")}Post review</button></div>
          </form>`;
    const starOptions = ["all", 5, 4, 3, 2, 1];
    const reviewFiltersHtml = `<div class="prem-review-filters" id="prem-review-filters" data-stars="${esc(premReviewUi.stars)}" data-type="${esc(premReviewUi.type)}" data-sort="${esc(premReviewUi.sort)}" data-query="${esc(premReviewUi.q)}" data-total="${sum.count}">
        <label class="field prem-review-search" for="prem-review-search"><span>${icon("search")}Search reviews</span><input type="search" id="prem-review-search" value="${esc(premReviewUi.q)}" placeholder="Name, title or words" autocomplete="off"></label>
        <div class="prem-filter-row"><span class="tiny dim">Stars</span><div class="prem-filter-chips" role="group" aria-label="Filter reviews by star rating">${starOptions.map((v) => { const active = String(premReviewUi.stars) === String(v); const label = v === "all" ? `All (${sum.count})` : `${v} star${v === 1 ? "" : "s"} (${starCounts(v)})`; return `<button class="btn xs ${active ? "primary" : "ghost"} prem-filter-chip" type="button" data-action="premium-review-filter" data-id="stars:${v}" id="prem-review-stars-${v}" aria-pressed="${active}">${v === "all" ? label : `${stars(v)} ${label}`}</button>`; }).join("")}</div></div>
        <div class="prem-filter-row"><span class="tiny dim">From</span><div class="prem-filter-chips" role="group" aria-label="Filter reviews by reviewer type">${[["all", "All reviewers"], ["member", `Premium members (${memberReviewCount})`], ["customer", `Store customers (${sum.count - memberReviewCount})`]].map(([v, label]) => { const active = premReviewUi.type === v; return `<button class="btn xs ${active ? "primary" : "ghost"} prem-filter-chip" type="button" data-action="premium-review-filter" data-id="type:${v}" id="prem-review-type-${v}" aria-pressed="${active}">${esc(label)}</button>`; }).join("")}</div></div>
        <div class="prem-filter-row prem-filter-last">
          <label class="field prem-review-sort" for="prem-review-sort"><span>Sort by</span><select id="prem-review-sort">${premiumReviewSortList.map((o) => `<option value="${o.id}"${premReviewUi.sort === o.id ? " selected" : ""}>${esc(o.label)}</option>`).join("")}</select></label>
          <div class="tiny dim prem-review-showing" id="prem-review-showing">Showing ${shownReviews} of ${sum.count} review${sum.count === 1 ? "" : "s"}</div>
          <button class="btn xs ghost prem-filter-clear" type="button" data-action="premium-review-clear" id="prem-review-clear"${premReviewUi.stars !== "all" || premReviewUi.type !== "all" || premReviewUi.sort !== "newest" || premReviewUi.q ? "" : " hidden"}>${icon("x")}Clear filters</button>
        </div>
      </div>`;
    const reviewsHtml = `<section class="prem-section" id="tiger-premium-reviews" data-review-count="${sum.count}" data-review-average="${sum.average}">
      <div class="prem-section-head"><h2>${icon("chat")}Store reviews</h2><div class="right flex gap8 wrap">${badge(`${sum.count} review${sum.count === 1 ? "" : "s"}`, "viking")}${sum.count ? badge(`${sum.average.toFixed(1)} out of 5`, "ok") : ""}</div></div>
      <div class="prem-reviews-layout">
        <div class="prem-reviews-main">
          <div class="prem-reviews-summary">
            <div class="prem-score"><b class="num">${sum.count ? sum.average.toFixed(1) : "\u2014"}</b>${stars(sum.average)}<span class="tiny">${sum.count ? `${sum.count} store review${sum.count === 1 ? "" : "s"}` : "No reviews yet"}</span></div>
            ${distribution}
          </div>
          ${reviewFiltersHtml}
          <div class="prem-review-list" id="prem-review-list">${reviewList.map((r) => premiumReviewCard(r, !premiumReviewMatches(r))).join("")}<div class="small muted" id="prem-review-empty"${shownReviews ? " hidden" : ""}>${sum.count ? "No reviews match these filters. Pick another star rating or clear the filters." : "No store reviews yet. Be the first to write one."}</div></div>
        </div>
        <div class="prem-reviews-side">${reviewForm}</div>
      </div>
    </section>`;
    const paysHtml = myPays.length
      ? `<section class="prem-section" id="tiger-premium-payments">
          <div class="prem-section-head"><h2>${icon("bill")}Your premium payments</h2>${badge(`${myPays.length} payment${myPays.length === 1 ? "" : "s"}`, "muted")}</div>
          <div class="tbl-wrap"><table class="tbl compact" id="prem-payments-table"><thead><tr><th>Date</th><th>Plan</th><th>Method</th><th class="r">Before GST</th><th class="r">GST</th><th class="r">Total</th><th>Reference</th></tr></thead><tbody>
            ${myPays.map((p) => `<tr data-payment-id="${esc(p.id)}" data-total="${p.total}"><td class="small">${esc(fmtDate(p.at, true))}</td><td class="small">${esc(p.planLabel)} preset</td><td class="small">${p.method === "store-credit" ? "Store credit" : "e-Transfer"}</td><td class="r num">${money(p.base)}</td><td class="r num">${money(p.gst)}</td><td class="r num"><b>${money(p.total)}</b></td><td class="small">${esc(p.reference || p.id)}</td></tr>`).join("")}
          </tbody></table></div>
        </section>`
      : "";
    return {
      title: "Tiger Premium \xB7 Tiger Striped Store",
      eyebrow: "Tiger Striped Store",
      html: `<div class="ts-store ts-premium" id="tiger-premium" data-plan="${selected.id}">
        <div class="page-head prem-hero">
          <div>
            <div class="prem-crown">${icon("star")} TIGER STRIPED MEMBERSHIP</div>
            <h1>Tiger Premium</h1>
            <div class="lede">The premium side of the Tiger Striped Store. Pick the Month preset or the Quarter preset, check out in one step, and keep your membership card with its renewal date in your account. The Quarter preset includes one free Tiger Striped device. Every shopper can read store reviews; signed-in customers can write one. Members also save on TIGERS PAW-N, Tiger Market, TradeSbook, Advertising and Tool Delivery.</div>
            <div class="prem-hero-chips">${badge(`Month preset \xB7 ${money(monthTotal)} CAD`, "viking")}${badge(`Quarter preset \xB7 ${money(quarterTotal)} CAD \xB7 free device`, "viking")}${badge("Member savings on Pawn, Market, TradeSbook, ads & Tool Delivery", "viking")}${badge(`${sum.count} store review${sum.count === 1 ? "" : "s"} \xB7 ${sum.count ? sum.average.toFixed(1) : "\u2014"} avg`, "muted")}</div>
          </div>
          <div class="actions">
            <button class="btn primary" type="button" data-action="premium-checkout-open" data-id="${selected.id}" id="prem-hero-checkout">${icon("card")}${guest ? "Sign in to join" : `Checkout \xB7 ${esc(selected.label)} ${esc(money(selectedTotals.total))}`}</button>
            <a class="btn ghost" href="#/tiger-store" id="prem-hero-store">${icon("star")}Open the store</a>
          </div>
        </div>

        ${statusHtml}
        ${plansHtml}
        ${perksHtml}
        ${deviceSection}
        ${collectionHtml}
        ${reviewsHtml}
        ${paysHtml}
      </div>`
    };
  }
  var premiumPresetSelect = (id) => {
    const s2 = get();
    const data = premiumEnsure(s2);
    const plan = premiumPlan(id);
    data.plan = plan.id;
    save();
  };
  var premiumCheckoutOpen = (id) => {
    const s2 = get();
    if (premiumGuest(s2)) {
      toast("Sign in to join Tiger Premium", "Create a customer account or sign in, then check out the Month or Quarter preset.", "warn");
      location.hash = "#/customer";
      return;
    }
    const data = premiumEnsure(s2);
    const plan = premiumPlan(id || data.plan);
    const totals = premiumTotals(plan);
    const email = premiumCurrentEmail(s2);
    const me = typeof tigerStoreMe === "function" ? tigerStoreMe(s2) : { email, name: "" };
    if (!email) {
      toast("Account email missing", "Your account needs an email address before Tiger Premium checkout.", "warn");
      return;
    }
    const member = premiumMember(s2, email);
    const credit = typeof tigerStoreCreditBalance === "function" ? tigerStoreCreditBalance(s2, email) : 0;
    const canCredit = credit >= totals.total;
    const today = todayISO();
    const renew = addDays(member ? member.expiresAt : today, plan.days);
    const methods = [{ value: "etransfer", label: "e-Transfer (record the payment and start today)" }];
    if (canCredit) methods.push({ value: "store-credit", label: `Store credit (balance ${money(credit)})` });
    const other = plan.id === "month" ? premiumPlan("quarter") : premiumPlan("month");
    const otherTotal = premiumTotals(other).total;
    const devices = plan.id === "quarter" ? premiumDevices(s2) : [];
    const prefill = plan.id === "quarter" && typeof tigerStoreSavedAddresses === "function" ? (tigerStoreSavedAddresses(s2, email)[0] || null) : null;
    const deviceField = plan.id !== "quarter" ? "" : devices.length
      ? field({ label: "Free device (included with Quarter)", id: "prem-checkout-device", type: "select", value: devices[0].id, options: devices.map((d) => { const st = typeof tigerStoreStock === "function" ? tigerStoreStock(d.stock) : null; const c = typeof tigerStoreCash === "function" ? tigerStoreCash(d.price) : null; return { value: d.id, label: `${d.name}${c ? ` \xB7 ${money(c)} value` : ""}${st !== null ? ` \xB7 ${st} left` : ""}` }; }), required: true, hint: "One free Tiger Striped device is included with the Quarter preset." })
      : `<div class="note warn mb12">${icon("alert")} <b>Devices are out of stock right now.</b> Your Quarter membership starts today, and the office will contact you about your free device.</div>`;
    const shipFields = plan.id !== "quarter" ? "" : `<div class="prem-checkout-ship" id="prem-checkout-ship">
        <div class="prem-checkout-ship-head"><span class="prem-ship-title">${icon("truck")} Device delivery address</span><span class="tiny dim">Free with the Quarter preset</span></div>
        ${field({ label: "Full name", id: "prem-ship-name", value: prefill?.name || me.name || "", required: Boolean(devices.length) })}
        ${field({ label: "Street address", id: "prem-ship-street", value: prefill?.street || "", required: Boolean(devices.length) })}
        ${field({ label: "City", id: "prem-ship-city", value: prefill?.city || "", required: Boolean(devices.length) })}
        ${field({ label: "Postal code", id: "prem-ship-postal", value: prefill?.postal || "", required: Boolean(devices.length) })}
        ${field({ label: "Province", id: "prem-ship-province", value: prefill?.province || "Alberta", required: false })}
        ${field({ label: "Phone (optional)", id: "prem-ship-phone", value: prefill?.phone || "", required: false })}
      </div>`;
    const body = `<div class="prem-checkout" id="prem-checkout" data-plan="${plan.id}" data-total="${totals.total}" data-gst="${totals.gst}">
      <input type="hidden" id="prem-checkout-plan" value="${plan.id}">
      <div class="prem-checkout-tag">${icon("star")} ${esc(plan.label)} preset \xB7 ${plan.days} days</div>
      <div class="prem-receipt">
        ${kv("Account", esc(email))}
        ${kv("Preset", `${esc(plan.badge)} \xB7 ${plan.days} days`)}
        ${kv("Price before GST", esc(money(totals.base)))}
        ${kv("GST (5%)", esc(money(totals.gst)))}
        ${kv("Total due today", `<b>${esc(money(totals.total))}</b>`)}
        ${kv("Starts", esc(fmtDate(today, true)))}
        ${kv("Renews", `<b>${esc(fmtDate(renew, true))}</b>`)}
        ${member ? kv("Current membership", `Active to ${esc(fmtDate(member.expiresAt, true))} \xB7 adds ${plan.days} days`) : ""}
        ${plan.id === "quarter" ? kv("Quarter device", "1 free Tiger Striped device included") : ""}
      </div>
      ${deviceField}
      ${shipFields}
      ${field({ label: "Payment method", id: "prem-checkout-method", type: "select", value: "etransfer", options: methods, required: true })}
      <div class="tiny dim mt8">${canCredit ? `Store credit covers the full ${esc(money(totals.total))}. Your store credit balance is ${esc(money(credit))}.` : `Your store credit is ${esc(money(credit))}. Store credit can pay when it covers the full ${esc(money(totals.total))}.`} e-Transfer records the payment on your account and starts the membership today.</div>
      <div class="note mt12">${icon("card")} <b>Month or quarter?</b> The ${esc(other.badge)} is ${esc(money(otherTotal))} for ${other.days} days. <button class="btn xs ghost" type="button" data-action="premium-checkout-switch" data-id="${other.id}" id="prem-checkout-switch">Switch to ${esc(other.label)}</button></div>
    </div>`;
    openModal({
      title: "Tiger Premium checkout",
      subtitle: `${plan.label} preset \xB7 ${money(totals.base)} + ${money(totals.gst)} GST = ${money(totals.total)}${plan.id === "quarter" ? " \xB7 free device" : ""}`,
      body,
      action: "premium-checkout-pay",
      submitLabel: `Pay ${money(totals.total)} and ${member ? "extend" : "join"}`
    });
    const dialog = document.querySelector("#modal-root .modal");
    if (dialog) dialog.classList.add("prem-checkout-modal");
  };
  var premiumCheckoutSwitch = (id) => {
    const s2 = get();
    const data = premiumEnsure(s2);
    data.plan = premiumPlan(id).id;
    save();
    closeModal();
    premiumCheckoutOpen(id);
  };
  var premiumCheckoutPay = () => {
    const s2 = get();
    if (premiumGuest(s2)) {
      closeModal();
      return toast("Sign in to join Tiger Premium", "Create a customer account or sign in first.", "warn");
    }
    const email = premiumCurrentEmail(s2);
    if (!email) {
      closeModal();
      return toast("Account email missing", "Add an email to your account, then try checkout again.", "warn");
    }
    const me = typeof tigerStoreMe === "function" ? tigerStoreMe(s2) : { email, name: "" };
    const data = premiumEnsure(s2);
    const plan = premiumPlan(val("prem-checkout-plan") || data.plan);
    const totals = premiumTotals(plan);
    const credit = typeof tigerStoreCreditBalance === "function" ? tigerStoreCreditBalance(s2, email) : 0;
    let method = val("prem-checkout-method") === "store-credit" ? "store-credit" : "etransfer";
    if (method === "store-credit" && credit < totals.total) method = "etransfer";
    const devicePick = plan.id === "quarter" ? premiumDeviceById(val("prem-checkout-device"), s2) : null;
    if (plan.id === "quarter" && premiumDevices(s2).length && !devicePick) {
      return toast("Pick your free device", "Choose one device from the Devices collection for your Quarter membership.", "warn");
    }
    const shipName = plan.id === "quarter" ? String(val("prem-ship-name") || me.name || "").trim().slice(0, 80) : "";
    const shipStreet = plan.id === "quarter" ? String(val("prem-ship-street") || "").trim().slice(0, 120) : "";
    const shipCity = plan.id === "quarter" ? String(val("prem-ship-city") || "").trim().slice(0, 80) : "";
    const shipProvince = plan.id === "quarter" ? String(val("prem-ship-province") || "Alberta").trim().slice(0, 40) : "";
    const shipPostal = plan.id === "quarter" ? String(val("prem-ship-postal") || "").trim().slice(0, 20) : "";
    const shipPhone = plan.id === "quarter" ? String(val("prem-ship-phone") || "").trim().slice(0, 40) : "";
    if (plan.id === "quarter" && devicePick && (!shipName || !shipStreet || !shipCity || !shipPostal)) {
      return toast("Add the delivery address", "Full name, street address, city and postal code are needed to mail your free device.", "warn");
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const today = todayISO();
    const current = premiumMember(s2, email);
    const priorRow = data.members[email] || null;
    const snapshot = JSON.stringify(data);
    const storeData = plan.id === "quarter" && typeof tigerStoreData === "function" ? tigerStoreData(s2) : null;
    const deviceStockBefore = devicePick && typeof tigerStoreStock === "function" ? tigerStoreStock(devicePick.stock) : null;
    if (devicePick && deviceStockBefore !== null && deviceStockBefore <= 0) {
      return toast("Device sold out", "Pick another free device, or switch to the Month preset.", "warn");
    }
    const fundsBefore = Number(s2.store?.funds) || 0;
    const ledgerBefore = Array.isArray(s2.store?.ledger) ? s2.store.ledger.length : 0;
    let moved = null;
    if (method === "store-credit") {
      moved = typeof tigerStoreCreditMove === "function" ? tigerStoreCreditMove(s2, email, -totals.total, { kind: "premium-membership", note: `Tiger Premium \xB7 ${plan.label} preset \xB7 ${plan.days} days`, by: email, at: now, name: me.name || "" }) : { ok: false, error: "Store credit is not open right now." };
      if (!moved || !moved.ok) {
        closeModal();
        return toast("Store credit could not be used", moved?.error || "Try e-Transfer at checkout instead.", "warn");
      }
    }
    const payment = {
      id: uid("PRMP"),
      at: now,
      email,
      name: me.name || "",
      planId: plan.id,
      planLabel: plan.label,
      base: totals.base,
      gst: totals.gst,
      total: totals.total,
      method,
      status: "paid",
      reference: uid("PRMREF"),
      deviceId: devicePick ? devicePick.id : "",
      deviceName: devicePick ? devicePick.name : "",
      renewedFrom: priorRow ? String(priorRow.expiresAt || "") : ""
    };
    data.payments.push(payment);
    if (data.payments.length > 500) data.payments.splice(0, data.payments.length - 500);
    const startedAt = current && current.startedAt ? current.startedAt : now;
    const expiresAt = addDays(current ? current.expiresAt : today, plan.days);
    data.members[email] = { email, name: me.name || "", planId: plan.id, startedAt, expiresAt, paymentId: payment.id, deviceId: devicePick ? devicePick.id : priorRow?.deviceId || "", deviceName: devicePick ? devicePick.name : priorRow?.deviceName || "", method, status: "active" };
    data.plan = plan.id;
    let deviceOrder = null;
    if (plan.id === "quarter" && devicePick && storeData) {
      const orderId = uid("TSO");
      const sizes = typeof tigerStoreSizeOptions === "function" ? tigerStoreSizeOptions(devicePick, "Male") : ["One size"];
      deviceOrder = {
        id: orderId, groupId: orderId, at: now, itemId: devicePick.id, itemName: devicePick.name, category: devicePick.category || PREMIUM_DEVICE_CATEGORY,
        gender: "One size", size: sizes[0] || "One size", qty: 1, pay: "cash", unitPrice: 0, xpCost: typeof tigerStoreXp === "function" ? tigerStoreXp(devicePick.xp) : null,
        subtotal: 0, bundleSave: 0, bundleDeal: "", discountCode: "", discountLabel: "", discountSave: 0, amountDue: 0, creditUsed: 0,
        stockCountedAtSale: deviceStockBefore !== null, stockBeforeSale: deviceStockBefore, xpListPrice: 0, xpSuperSave: 0, xpSpent: 0,
        paymentMethod: "premium-quarter", paymentStatus: "Included with Quarter preset", payment: "Included with Tiger Premium Quarter preset", delivery: "Mail", status: "To mail",
        buyerKind: s2.role, partnerId: "", crew: "", buyerName: shipName, buyerEmail: email, buyerRole: s2.role,
        shipTo: { name: shipName, street: shipStreet, city: shipCity, province: shipProvince || "Alberta", postal: shipPostal, phone: shipPhone },
        gift: false, giftMessage: "", premiumPaymentId: payment.id, premiumPlanId: "quarter"
      };
      if (deviceStockBefore !== null) devicePick.stock = Math.max(0, deviceStockBefore - 1);
      storeData.orders.unshift(deviceOrder);
      if (typeof addAudit === "function") addAudit({ action: "Tiger Premium device order", subject: email, outcome: `${devicePick.name} included free with Quarter preset \xB7 order ${orderId} \xB7 mail to ${shipStreet}, ${shipCity}` });
    }
    if (typeof creditCompanyFunds === "function") creditCompanyFunds(totals.total, `Tiger Premium \xB7 ${plan.label} preset \xB7 ${email} \xB7 ${plan.days} days`, { kind: "premium-charge", base: totals.base, gst: totals.gst });
    if (typeof addAudit === "function") addAudit({ action: "Tiger Premium joined", subject: email, outcome: `${plan.label} preset \xB7 ${money(totals.base)} + ${money(totals.gst)} GST = ${money(totals.total)} \xB7 ${method === "store-credit" ? "Store credit" : "e-Transfer"} \xB7 renews ${fmtDate(expiresAt, true)}${devicePick ? ` \xB7 free device ${devicePick.name}` : ""}` });
    if (typeof addAlert === "function") addAlert({ tone: "ok", icon: "star", title: "Tiger Premium payment", body: `${me.name || email} (${email}) ${current ? "extended" : "joined"} Tiger Premium \xB7 ${plan.label} preset \xB7 ${money(totals.total)} incl. GST \xB7 ${method === "store-credit" ? "paid from store credit" : "e-Transfer recorded"} \xB7 renews ${fmtDate(expiresAt, true)}.${devicePick ? ` Free device: ${devicePick.name} for mail.` : ""}`, link: "#/premium", roles: ["admin"] });
    if (save() === false) {
      s2.premium = JSON.parse(snapshot);
      if (s2.store) {
        s2.store.funds = fundsBefore;
        if (Array.isArray(s2.store.ledger)) s2.store.ledger.length = ledgerBefore;
      }
      if (deviceOrder && storeData) {
        storeData.orders = storeData.orders.filter((o) => o && o.id !== deviceOrder.id);
        if (devicePick && deviceOrder.stockBeforeSale !== null) devicePick.stock = deviceOrder.stockBeforeSale;
      }
      if (moved && typeof tigerStoreCreditUndo === "function") tigerStoreCreditUndo(s2, moved);
      closeModal();
      return toast("Tiger Premium could not be saved", "Nothing was charged. Free a little space on this device and try again.", "warn");
    }
    closeModal();
    toast(current ? "Tiger Premium extended" : "Tiger Premium is active", `${plan.label} preset \xB7 ${money(totals.total)} paid \xB7 renews ${fmtDate(expiresAt, true)}${devicePick ? ` \xB7 free ${devicePick.name} on the way` : ""}`, "ok");
  };
  var premiumApplyReviewFilterDom = () => {
    const wrap = document.getElementById("prem-review-filters");
    if (!wrap) return;
    const words = String(premReviewUi.q || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    document.querySelectorAll("#prem-review-list [data-review-id]").forEach((card) => {
      const hay = String(card.dataset.search || "").toLowerCase();
      const ok = words.every((w) => hay.includes(w));
      card.hidden = !ok;
      if (ok) shown += 1;
    });
    const total = Math.max(0, Number(wrap.dataset.total) || 0);
    wrap.dataset.query = premReviewUi.q;
    const note = document.getElementById("prem-review-showing");
    if (note) note.textContent = `Showing ${shown} of ${total} review${total === 1 ? "" : "s"}`;
    const empty = document.getElementById("prem-review-empty");
    if (empty) empty.hidden = shown !== 0;
    const clear = document.getElementById("prem-review-clear");
    if (clear) clear.hidden = !(premReviewUi.stars !== "all" || premReviewUi.type !== "all" || premReviewUi.sort !== "newest" || premReviewUi.q);
  };
  var premiumReviewSubmit = () => {
    const s2 = get();
    if (premiumGuest(s2)) {
      toast("Sign in to write a review", "Create a customer account or sign in to review the store.", "warn");
      return;
    }
    const email = premiumCurrentEmail(s2);
    const me = typeof tigerStoreMe === "function" ? tigerStoreMe(s2) : { email, name: "" };
    if (!email) {
      toast("Account email missing", "Add an email to your account, then write your review.", "warn");
      return;
    }
    const data = premiumEnsure(s2);
    const rating = Math.round(Number(val("prem-review-rating")) || 0);
    const title = String(val("prem-review-title") || "").slice(0, 100);
    const body = String(val("prem-review-body") || "").replace(/\s+/g, " ").trim().slice(0, 1200);
    if (rating < 1 || rating > 5) {
      toast("Pick a star rating", "Choose one to five stars for the store.", "warn");
      return;
    }
    if (body.length < 12) {
      toast("Write a little more", "Tell other shoppers what you bought and how it went. Use at least 12 characters.", "warn");
      return;
    }
    if (data.reviews.some((r) => r.email && r.email === email)) {
      toast("You already reviewed the store", "Only one store review is kept for each account.", "warn");
      return;
    }
    const member = premiumMember(s2, email);
    const review = {
      id: uid("PRV"),
      name: (me.name || "Store customer").slice(0, 60),
      email,
      role: member && member.active ? "Tiger Premium member" : "Store customer",
      rating,
      title: title || "Store review",
      body,
      at: (/* @__PURE__ */ new Date()).toISOString()
    };
    data.reviews.push(review);
    if (typeof addAudit === "function") addAudit({ action: "Store review posted", subject: email, outcome: `${rating} star review \xB7 ${review.title}` });
    if (save() === false) {
      data.reviews = data.reviews.filter((r) => r.id !== review.id);
      toast("Review could not be saved", "Nothing was posted. Free a little space on this device and try again.", "warn");
      return;
    }
    toast("Thank you for the review", `${rating} star${rating === 1 ? "" : "s"} \xB7 your review is live on the storefront`, "ok");
  };
  var handlersPremium = {
    "premium-preset": (id) => {
      premiumPresetSelect(id);
    },
    "premium-checkout-open": (id) => {
      premiumCheckoutOpen(id);
    },
    "premium-checkout-switch": (id) => {
      premiumCheckoutSwitch(id);
    },
    "premium-checkout-pay": () => {
      premiumCheckoutPay();
    },
    "premium-review-submit": () => {
      premiumReviewSubmit();
    },
    "premium-review-filter": (id) => {
      const raw = String(id || "");
      const at = raw.indexOf(":");
      const key = at > 0 ? raw.slice(0, at) : "";
      const value = at > 0 ? raw.slice(at + 1) : "";
      if (key === "stars") premReviewUi.stars = ["all", "5", "4", "3", "2", "1"].includes(value) ? value : "all";
      else if (key === "type") premReviewUi.type = ["all", "member", "customer"].includes(value) ? value : "all";
      else if (key === "sort") premReviewUi.sort = premiumReviewSortList.some((o) => o.id === value) ? value : "newest";
    },
    "premium-review-clear": () => {
      premReviewUi.stars = "all";
      premReviewUi.type = "all";
      premReviewUi.sort = "newest";
      premReviewUi.q = "";
    }
  };
  document.addEventListener("change", (e) => {
    if (!e.target || e.target.id !== "prem-review-sort") return;
    const value = String(e.target.value || "newest");
    premReviewUi.sort = premiumReviewSortList.some((o) => o.id === value) ? value : "newest";
    if (typeof render === "function") render();
  });
  document.addEventListener("input", (e) => {
    if (!e.target || e.target.id !== "prem-review-search") return;
    premReviewUi.q = String(e.target.value || "").slice(0, 80);
    premiumApplyReviewFilterDom();
  });
