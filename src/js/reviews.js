  // files/js/reviews.js
  var TRADE_LABEL = { roofing: "Roofing", siding: "Siding", stone: "Stone", solar: "Solar", hvac: "Heating & cooling", electrical: "Electrical", plumbing: "Plumbing", steam: "Steamfitting", carpentry: "Carpentry", drywall: "Drywall", welding: "Welding", windows: "Windows", eavestrough: "Eavestrough", painting: "Painting", insulation: "Insulation", concrete: "Concrete" };
  var tradeName = (t) => TRADE_LABEL[t] || "Trade";
  var hashOf = (text) => {
    let h = 2166136261;
    for (let i = 0; i < String(text).length; i += 1) {
      h ^= String(text).charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };
  var pick = (list2, seed2) => list2[hashOf(seed2) % list2.length];
  var reviewList = () => {
    const s2 = get();
    if (!Array.isArray(s2.roofing.reviews)) s2.roofing.reviews = [];
    return s2.roofing.reviews;
  };
  var sorted = () => reviewList().slice().sort((a, b) => new Date(b.at) - new Date(a.at));
  var customerOf = (w) => w?.customer || "A homeowner";
  var cityOf = (w) => w?.city || "Alberta";
  /* A rating with no written review is saved as a star rating only. Never put
     an invented story in a customer's mouth or attach a canned office reply to it. */
  var makeReview = ({ w, c, stars: stars2, at, id }) => {
    const trade = w?.trade || "roofing";
    const stars3 = Math.min(5, Math.max(1, Math.round(Number(stars2) || 5)));
    return {
      id: id || uid("REV"),
      at: at || (/* @__PURE__ */ new Date()).toISOString(),
      stars: stars3,
      title: `Rated ${stars3} out of 5`,
      body: "",
      customer: customerOf(w),
      city: cityOf(w),
      trade,
      woId: w?.id || "",
      contractorId: c?.id || w?.auction?.winnerId || null,
      contractorCompany: c?.company || "the crew",
      reply: null,
      ratingOnly: true
    };
  };
  /* The office keeps one customer review and one office review per job. When
     another phone saved the same review first, the office refuses this phone's
     review and answers with the review it kept. This phone drops its own copy
     (or, when the refused review was a change to a review the office already
     had, puts the office's copy back), takes the review the office kept, saves,
     draws the screen, and says so, so every phone and the office show one
     review. */
  var applyReviewLock = (locked) => {
    const drops = Array.isArray(locked) ? locked : [];
    if (!drops.length) return 0;
    const s2 = get();
    s2.roofing = s2.roofing && typeof s2.roofing === "object" ? s2.roofing : {};
    s2.roofing.reviews = Array.isArray(s2.roofing.reviews) ? s2.roofing.reviews : [];
    const list2 = s2.roofing.reviews;
    const findOne = (id) => list2.findIndex((r) => r && String(r.id) === id);
    drops.forEach((one) => {
      const id = String(one && one.id || "");
      if (!id) return;
      const at = findOne(id);
      if (one && one.oldReview && one.oldReview.id) {
        if (at >= 0) list2[at] = { ...one.oldReview };
        else list2.unshift({ ...one.oldReview });
        return;
      }
      if (at >= 0) list2.splice(at, 1);
      if (typeof rowRemoved === "function") rowRemoved("roofingReviews", id);
      const keep = one && one.review;
      if (keep && keep.id) {
        const keepId = String(keep.id);
        const at2 = findOne(keepId);
        if (at2 >= 0) list2[at2] = { ...keep };
        else list2.unshift({ ...keep });
      }
    });
    save();
    if (typeof render === "function") render();
    else if (typeof rerender === "function") rerender();
    if (typeof toast === "function") {
      toast("Review saved on another phone", `Another phone saved ${drops.length === 1 ? "this review" : `${drops.length} of these reviews`} first. The office kept one review, and this phone took the office's copy.`, "warn");
    }
    return drops.length;
  };
  var addLiveReview = ({ w, c, stars: stars2 }) => {
    const review = makeReview({ w, c, stars: stars2, at: (/* @__PURE__ */ new Date()).toISOString() });
    const r = get().roofing;
    r.reviews = [review, ...reviewList()];
    save();
    return review;
  };
  var addCustomerReview = ({ w, c, stars: stars2, title, body, customer }) => {
    const already = reviewList().find((r2) => r2.woId === w?.id && r2.byCustomer);
    if (already) return already;
    const review = {
      id: uid("REV"),
      at: (/* @__PURE__ */ new Date()).toISOString(),
      stars: Math.min(5, Math.max(1, Number(stars2) || 5)),
      title: String(title || "").trim(),
      body: String(body || "").trim(),
      customer: customer || customerOf(w),
      city: cityOf(w),
      trade: w?.trade || "roofing",
      woId: w?.id || "",
      contractorId: c?.id || w?.auction?.winnerId || null,
      contractorCompany: c?.company || "the crew",
      reply: null,
      byCustomer: true
    };
    const r = get().roofing;
    r.reviews = [review, ...reviewList().filter((x) => x.woId !== w?.id)];
    save();
    return review;
  };
  var reviewForJob = (woId) => reviewList().find((r) => r.woId === woId && r.byCustomer) || null;
  /* End-of-job ratings. After both sides accept the finished work and the
     completion money leaves escrow, the customer rates the work and Tiger
     Striped itself in one pop-up. Those stars update the partner company, the
     named crew and Tiger Striped's own rating, everywhere cards read them. */
  var companyReviewsList = () => {
    const list2 = get().roofing?.companyReviews;
    return Array.isArray(list2) ? list2.slice().sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0)) : [];
  };
  var companyRatingSummary = () => {
    const rows = companyReviewsList();
    return {
      rating: rows.length ? round2(rows.reduce((n4, r) => n4 + (Number(r.stars) || 0), 0) / rows.length) : 0,
      reviews: rows.length,
      list: rows
    };
  };
  var crewReviewsList = () => {
    const list2 = get().roofing?.crewReviews;
    return Array.isArray(list2) ? list2 : [];
  };
  var crewRatingFor = (partnerId, crewName) => {
    const pid = String(partnerId || "");
    const key = String(crewName || "").trim().toLowerCase();
    if (!pid || !key) return { rating: 0, reviews: 0 };
    const rows = crewReviewsList().filter((r) => r && String(r.contractorId || "") === pid && String(r.crew || "").trim().toLowerCase() === key);
    if (!rows.length) return { rating: 0, reviews: 0 };
    return {
      rating: round2(rows.reduce((n4, r) => n4 + (Number(r.stars) || 0), 0) / rows.length),
      reviews: rows.length
    };
  };
  var jobRatingFor = (woId) => companyReviewsList().find((r) => r && String(r.woId || "") === String(woId || "")) || null;
  var jobEscrowReleased = (w) => {
    const id = w?.id || w;
    return (get().escrows || []).some((e) => e && String(e.woId || "") === String(id || "") && String(e.status || "") === "released");
  };
  /* One rating per job. The contractor company rating goes through the same
     customer-review path as every other review, so the roster standard and the
     rating reward stay in step. The crew and Tiger Striped ratings are saved on
     the company record so every card can read them live. */
  var recordJobRating = ({ w, crewStars, companyStars, body, customer }) => {
    if (!w) return null;
    const s2 = get();
    const r = s2.roofing;
    if (!Array.isArray(r.companyReviews)) r.companyReviews = [];
    if (!Array.isArray(r.crewReviews)) r.crewReviews = [];
    if (!Array.isArray(r.outsidePartnerReviews)) r.outsidePartnerReviews = [];
    if (jobRatingFor(w.id)) return { already: true };
    const at = (/* @__PURE__ */ new Date()).toISOString();
    const workStars = Math.min(5, Math.max(1, Math.round(Number(crewStars) || 5)));
    const tsStars = Math.min(5, Math.max(1, Math.round(Number(companyStars) || 5)));
    const text = String(body || "").trim();
    const who = customer || customerOf(w);
    const c = w.auction?.winnerId && typeof contractorById === "function" ? contractorById(w.auction.winnerId) : null;
    const namedCrew = (typeof crewOnJob === "function" ? crewOnJob(w) : "") || String(w.auction?.crewName || "").trim() || Object.keys(w.crewInstalled || {})[0] || (c && typeof partnerCrewNames === "function" && partnerCrewNames(c).length === 1 ? partnerCrewNames(c)[0] : "");
    let outcome = null;
    let review = null;
    if (c) {
      const title = text ? (text.split(/[.!?\n]/)[0].trim().slice(0, 90) || "Customer review") : "";
      if (typeof recordCustomerReview === "function") {
        outcome = recordCustomerReview({ w, c, stars: workStars, title, body: text, customer: who });
        review = outcome?.review || null;
      }
    }
    if (namedCrew) {
      r.crewReviews.unshift({
        id: uid("CREWREV"),
        at,
        stars: workStars,
        body: text,
        woId: w.id,
        contractorId: c?.id || w.auction?.winnerId || "",
        crew: namedCrew,
        customer: who,
        city: cityOf(w),
        trade: w.trade || "roofing"
      });
      if (c) {
        const key = String(namedCrew).trim().toLowerCase();
        const agg = r.crewReviews.filter((x) => x && String(x.contractorId || "") === String(c.id) && String(x.crew || "").trim().toLowerCase() === key);
        c.crewRatings = c.crewRatings && typeof c.crewRatings === "object" ? c.crewRatings : {};
        c.crewRatings[namedCrew] = {
          rating: round2(agg.reduce((n4, x) => n4 + (Number(x.stars) || 0), 0) / agg.length),
          reviews: agg.length,
          lastAt: at
        };
      }
    }
    const partnerId = w.outsidePartnerId || w.partnerId || "";
    if (partnerId) {
      r.outsidePartnerReviews.unshift({ id: uid("OPREV"), at, stars: workStars, body: text, woId: w.id, partnerId, customer: who });
      const op = (r.outsidePartners || []).find((p) => p && String(p.id) === String(partnerId));
      if (op) {
        const prior = Number(op.reviews) || 0;
        op.rating = round2(((Number(op.rating) || 0) * prior + workStars) / (prior + 1));
        op.reviews = prior + 1;
        op.lastRatingAt = at;
      }
    }
    r.companyReviews.unshift({
      id: uid("TSREV"),
      at,
      stars: tsStars,
      workStars,
      body: text,
      woId: w.id,
      customer: who,
      city: cityOf(w),
      trade: w.trade || "roofing",
      contractorId: c?.id || w.auction?.winnerId || null,
      contractorCompany: c?.company || "",
      crew: namedCrew,
      /* Google and Facebook publishing is ready to connect when those APIs
         are added; the rating is kept here and builds Tiger Striped's average. */
      share: { google: true, facebook: true },
      external: { google: null, facebook: null }
    });
    w.jobRatedAt = at;
    w.jobRatingStars = workStars;
    w.companyRatingAt = at;
    w.companyRatingStars = tsStars;
    w.ratingDescription = text;
    if (typeof addAudit === "function") {
      addAudit({ actor: who, action: "Customer job rating received", subject: w.id, outcome: `${workStars}/5 work${c ? ` \xB7 ${c.company}` : ""}${namedCrew ? ` \xB7 crew ${namedCrew}` : ""} \xB7 ${tsStars}/5 Tiger Striped \xB7 ${text ? "with description" : "stars only"}` });
    }
    if (typeof addAlert === "function") {
      addAlert({ tone: "viking", title: "Job rating received", body: `${who} rated ${w.id}: ${workStars} \u2605 for the work and ${tsStars} \u2605 for Tiger Striped.`, icon: "star", link: "#/reviews" });
    }
    save();
    return { ok: true, review, outcome, crew: namedCrew, contractor: c, workStars, companyStars: tsStars };
  };
  var reviewsForContractor = (contractorId, limit = 3) => sorted().filter((r) => r.contractorId === contractorId).slice(0, limit);
  var latestReviews = (n4 = 8) => sorted().slice(0, n4);
  var reviewById = (id) => reviewList().find((x) => x.id === id) || null;
  var average = (list2) => list2.length ? round2(list2.reduce((a, r) => a + (Number(r.stars) || 0), 0) / list2.length) : 0;
  var barItem = (rev, idx) => `<button class="revbar-item${idx === 0 ? " is-current" : ""}" data-action="review-open" data-id="${esc(rev.id)}" type="button">
  <span class="revbar-stars">${"\u2605".repeat(rev.stars)}${"\u2606".repeat(5 - rev.stars)}</span>
  <span class="revbar-head">${esc(rev.title)}</span>
  <span class="revbar-who">${esc(rev.customer)} \xB7 ${esc(rev.city)} \xB7 ${esc(tradeName(rev.trade))}</span>
</button>`;
  function reviewsBar() {
    const s2 = get();
    if (s2.role === "customer") return "";
    const list2 = latestReviews(6);
    if (!list2.length) return "";
    return `<div class="revbar" id="revbar" aria-label="Latest customer reviews">
    <div class="revbar-label">${icon("star")}<span>Latest reviews</span>${badge(`${average(sorted()).toFixed(2)} \u2605`, "tiger")}</div>
    <div class="revbar-track" id="revbar-track">${list2.map(barItem).join("")}</div>
    <a class="revbar-all" href="#/reviews">Read them all</a>
  </div>`;
  }
  function wireReviewsBar() {
    const track = document.getElementById("revbar-track");
    if (!track) return;
    if (window.__revbarTimer) {
      clearInterval(window.__revbarTimer);
      window.__revbarTimer = null;
    }
    const items = [...track.querySelectorAll(".revbar-item")];
    if (items.length < 2) return;
    let idx = 0;
    const show2 = (next) => {
      items.forEach((el, i) => {
        el.classList.toggle("is-current", i === next);
        el.classList.toggle("is-past", i < next);
      });
      idx = next;
    };
    const step2 = () => show2((idx + 1) % items.length);
    const bar3 = document.getElementById("revbar");
    const start = () => {
      window.__revbarTimer = setInterval(step2, 6500);
    };
    if (bar3) {
      bar3.addEventListener("mouseenter", () => {
        if (window.__revbarTimer) {
          clearInterval(window.__revbarTimer);
          window.__revbarTimer = null;
        }
      });
      bar3.addEventListener("mouseleave", start);
    }
    start();
  }
  function openReview(id) {
    const rev = reviewById(id);
    if (!rev) return;
    openModal({
      title: rev.title,
      subtitle: `${"\u2605".repeat(rev.stars)}${"\u2606".repeat(5 - rev.stars)} \xB7 ${rev.customer} \xB7 ${rev.city} \xB7 ${fmtDateTime(rev.at)}`,
      body: `<div class="col gap12">
      <div class="small" style="line-height:1.65">${esc(rev.body)}</div>
      <div class="receipt">
        <div class="between"><span class="tiny dim">Work order</span><a class="small" href="#/job/${esc(rev.woId)}">${esc(rev.woId)}</a></div>
        <div class="between"><span class="tiny dim">Crew</span><span class="small"><a href="#/contractor/${esc(rev.contractorId || "")}">${esc(rev.contractorCompany)}</a></span></div>
        <div class="between"><span class="tiny dim">Trade</span><span class="small">${esc(tradeName(rev.trade))}</span></div>
        <div class="between"><span class="tiny dim">Left</span><span class="small">${fmtDateTime(rev.at)}</span></div>
      </div>
      ${rev.reply ? `<div class="card tint-viking">
        <div class="tiny dim">${esc(rev.reply.by)} \xB7 ${fmtDateTime(rev.reply.at)}</div>
        <div class="small mt6" style="line-height:1.6">${esc(rev.reply.body)}</div>
      </div>` : ""}
      <div class="tiny dim">Written reviews are shown as written and are not shortened on the record. A star-only rating is shown as a rating with no written review.</div>
    </div>`,
      action: "",
      hideCancel: true,
      submitLabel: ""
    });
  }
  var handlers3 = {
    "review-open": (id) => {
      closeModal();
      openReview(id);
    }
  };
  var starsLine = (n4) => `<span class="rev-stars">${"\u2605".repeat(n4)}${"\u2606".repeat(5 - n4)}</span>`;
  function reviewsPage() {
    const list2 = sorted();
    const avg = average(list2);
    const five = list2.filter((r) => r.stars === 5).length;
    const four = list2.filter((r) => r.stars === 4).length;
    const three = list2.filter((r) => r.stars === 3).length;
    const low = list2.filter((r) => r.stars <= 2).length;
    const pct3 = (n4) => list2.length ? Math.round(n4 / list2.length * 100) : 0;
    return {
      title: "Customer reviews",
      eyebrow: "Customer reviews",
      html: `
      <div class="page-head">
        <div>
          <div class="flex gap8 mb6">${badge(`${numFmt(list2.length)} reviews`, "tiger")}${badge("Kept word for word", "viking")}</div>
          <h1>Customer reviews</h1>
          <div class="lede">Every customer review on file is shown in full, with the office's reply when one was sent. A star-only rating shows as a rating with no written review. The newest ones ride up the bar at the top of the portal, and the record stays here with the date and time each one came in.</div>
        </div>
        <div class="actions"><a class="btn ghost" href="#/contractors">${icon("user")}Contractor cards</a></div>
      </div>

      ${(() => {
        const ts = companyRatingSummary();
        return `<div class="card mb18" id="tiger-striped-rating">
          <div class="card-head"><h3>${icon("star")}Tiger Striped's own rating</h3><div class="right">${ts.reviews ? badge(`${ts.rating.toFixed(2)} \u2605 \xB7 ${numFmt(ts.reviews)} rating${ts.reviews === 1 ? "" : "s"}`, "tiger") : badge("No ratings yet", "muted")}</div></div>
          <div class="small muted">Homeowners rate Tiger Striped itself in the end-of-job pop-up, right after both sides accept the work and the completion money leaves escrow. Those stars build Tiger Striped's own rating here. Publishing to Google and Facebook is ready to connect when those APIs are added.</div>
          ${ts.reviews ? `<div class="receipt mt12">
            ${kv("Average Tiger Striped rating", `${ts.rating.toFixed(2)} \u2605 from ${numFmt(ts.reviews)} customer${ts.reviews === 1 ? "" : "s"}`)}
            ${kv("Google review feed", "Not connected yet")}
            ${kv("Facebook review feed", "Not connected yet")}
          </div>
          <div class="col gap8 mt12">${ts.list.slice(0, 5).map((x) => `<div style="border-top:1px solid var(--line);padding-top:8px"><div class="flex gap8 wrap" style="align-items:center"><span class="rev-stars">${`\u2605`.repeat(Number(x.stars) || 0)}${`\u2606`.repeat(5 - (Number(x.stars) || 0))}</span><span class="tiny dim">${esc(x.customer || "Customer")}${x.city ? ` \xB7 ${esc(x.city)}` : ""}${x.woId ? ` \xB7 ${esc(x.woId)}` : ""} \xB7 ${fmtDate(x.at)}</span></div>${x.body ? `<div class="small mt6" style="line-height:1.6">${esc(x.body)}</div>` : ""}</div>`).join("")}</div>` : ""}
        </div>`;
      })()}

      <div class="grid g4 mb18">
        ${stat({ k: "Average rating", v: avg.toFixed(2), s: `${numFmt(list2.length)} reviews on file`, tone: "accent" })}
        ${stat({ k: "Five stars", v: `${pct3(five)}%`, s: `${five} of ${list2.length}` })}
        ${stat({ k: "Four stars", v: `${pct3(four)}%`, s: `${four} of ${list2.length}` })}
        ${stat({ k: "Three or below", v: `${pct3(three + low)}%`, s: `${three + low} of ${list2.length}` })}
      </div>

      <div class="card mb18">
        <div class="card-head"><h3>How the ratings fall</h3><div class="right">${badge("All trades", "muted")}</div></div>
        ${[5, 4, 3, 2, 1].map((n4) => {
        const count = list2.filter((r) => r.stars === n4).length;
        return `<div class="between" style="gap:12px;padding:5px 0">
            <div class="small nowrap" style="width:78px">${starsLine(n4)}</div>
            <div style="flex:1"><div class="bar-track"><div class="bar-fill" style="width:${pct3(count)}%"></div></div></div>
            <div class="tiny dim nowrap" style="width:64px;text-align:right">${count} \xB7 ${pct3(count)}%</div>
          </div>`;
      }).join("")}
        <div class="tiny dim mt10">The bars show how the ratings on file fall. Ratings are read at the Monday meeting and answered by the office.</div>
      </div>

      <div class="col gap14">
        ${list2.map((rev) => `<div class="card">
          <div class="between wrap" style="gap:10px">
            <div style="min-width:0">
              <div class="flex gap8 wrap" style="align-items:center">
                ${starsLine(rev.stars)}
                ${badge(tradeName(rev.trade), rev.trade === "roofing" ? "tiger" : rev.trade === "siding" ? "viking" : rev.trade === "solar" ? "accent" : rev.trade === "hvac" ? "ok" : rev.trade === "electrical" || rev.trade === "plumbing" || rev.trade === "steam" || rev.trade === "carpentry" || rev.trade === "drywall" || rev.trade === "welding" ? "viking" : "warn")}
                <span class="tiny dim">${fmtDateTime(rev.at)}</span>
              </div>
              <div class="mt6" style="font-weight:700;font-size:19.7px">${esc(rev.title)}</div>
              <div class="tiny muted">${esc(rev.customer)} \xB7 ${esc(rev.city)} \xB7 <a href="#/job/${esc(rev.woId)}">${esc(rev.woId)}</a> \xB7 <a href="#/contractor/${esc(rev.contractorId || "")}">${esc(rev.contractorCompany)}</a></div>
            </div>
            <div class="right"><span class="tiny dim">${fmtDate(rev.at)}</span></div>
          </div>
          ${rev.body ? `<div class="small mt10" style="line-height:1.7">${esc(rev.body)}</div>` : `<div class="tiny dim mt10">Star rating only \u2014 no written review was left.</div>`}
          ${rev.reply ? `<div class="mt12" style="border-left:2px solid var(--tiger);padding-left:12px">
            <div class="tiny dim">${esc(rev.reply.by)} replied \xB7 ${fmtDateTime(rev.reply.at)}</div>
            <div class="small muted mt4" style="line-height:1.6">${esc(rev.reply.body)}</div>
          </div>` : (rev.body ? `<div class="tiny dim mt10">No office reply is on file for this review.</div>` : "")}
        </div>`).join("") || `<div class="card">${stat({ k: "No reviews yet", v: "\u2014", s: "Reviews appear after a finished job." })}</div>`}
      </div>`
    };
  }

