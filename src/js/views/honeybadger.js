  // files/js/views/honeybadger.js
  var stoneJobs = () => get().roofing.workOrders.filter((w) => w.trade === "stone");
  var jobRow2 = (w) => `<a class="card hb-job" href="#/job/${w.id}" style="text-decoration:none;color:inherit;display:block">
  <div class="between">
    <div class="flex gap8" style="align-items:center">${badge("Masonry stone", "warn")}<span class="tiny dim">${esc(w.id)}</span></div>
    <span class="tiny dim">${esc(w.city)}, AB</span>
  </div>
  <div style="font-weight:650;margin-top:8px">${esc(w.address)}</div>
  <div class="tiny muted">${esc(w.product)}</div>
  <div class="between mt10">
    <span class="tiny dim">${numFmt(w.bundles)} sq ft ordered \xB7 ${numFmt(w.areaSqft)} sq ft measured</span>
    <span class="tiny" style="font-weight:600">${money(w.auction.listedPerBundle)} / sq ft</span>
  </div>
</a>`;
  function index5() {
    const s2 = get();
    const persona = currentPersona();
    const jobs = stoneJobs();
    const live2 = jobs.filter((w) => auctionOpen(w.auction));
    const sqft = jobs.reduce((n4, w) => n4 + (w.bundles || 0), 0);
    const canCreate = s2.role === "sales" || s2.role === "admin";
    const guest = isSignedOut(s2);
    const best = STONE_BRANDS[0];
    const all = s2.roofing.workOrders || [];
    const counts = {
      roofing: all.filter((w) => !w.trade || w.trade === "roofing").length,
      rhino: all.filter((w) => w.trade === "siding").length,
      honeybadger: all.filter((w) => w.trade === "stone").length,
      solar: all.filter((w) => w.trade === "solar").length
    };
    return {
      title: "Masonry stone",
      eyebrow: "Tiger Striped",
      html: `
      ${tradePortalNav("honeybadger", counts)}
      <div class="hb-head">
        <div class="hb-mark">${icon("hammer")}</div>
        <div>
          <div class="tiny" style="letter-spacing:.14em;text-transform:uppercase;color:var(--hb)">Tiger Striped</div>
          <h1>Stone veneer, done to stay</h1>
          <div class="lede">Manufactured and natural stone for entries, foundations, columns and full facades. Priced by the square foot, bid by contractors under the posted rate, and built on a drained wall \u2014 because in Alberta it is water behind the stone that kills it, not the cold.</div>
        </div>
      </div>

      <div class="btn-row mt16">
        ${canCreate ? `<button class="btn primary" data-action="new-trade-job" data-id="stone">${icon("plus")}New stone work order</button>` : `<a class="btn primary" href="${guest ? "#/contractor-apply" : "#/auction-portal"}">${icon("gavel")}${guest ? "Become a partner to bid" : "Bid on stone jobs"}</a>`}
        <a class="btn ghost" href="#/quote">${icon("send")}Request a quote</a>
        ${guest ? "" : `<a class="btn ghost" href="#/auction-portal">${icon("gavel")}Auction portal</a>`}
      </div>

      <div class="grid g4 mt18">
        ${stat({ k: "Stone jobs", v: String(jobs.length), s: `${numFmt(sqft)} sq ft on the board`, tone: "accent" })}
        ${stat({ k: "Bidding now", v: String(live2.length), s: "Open to contractors" })}
        ${stat({ k: "Installed range", v: "$18\u2013$40", s: "Per sq ft, Alberta" })}
        ${stat({ k: "Top ranked", v: String(best.score), s: `${best.brand} \xB7 ${best.verdict}` })}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("ruler")}Stone jobs</h3><div class="right">${badge(`${jobs.length} on file`, "muted")}</div></div>
        ${guest ? `<div class="note">Job boards, customer addresses and live bid prices are for signed-in partners. <a href="#/contractor-apply">Become a partner</a> to see the work on the board.</div>` : jobs.length ? `<div class="grid g2">${jobs.map(jobRow2).join("")}</div>` : `<div class="note">No stone work orders yet. Sales can create one under <a href="#/work-orders">Work orders</a> by choosing Masonry stone as the trade.</div>`}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Stone brands, ranked</h3><div class="right">${badge("Alberta climate", "warn")}</div></div>
        <p class="small muted">Ranked on cast detail, face variation, corner system, colour consistency and how the units hold up through freeze-thaw. Dense units and a drained wall matter more than any brochure claim.</p>
        <div class="col gap10 mt14">
          ${STONE_BRANDS.map((b) => `<div class="hb-brand">
            <div class="between">
              <div class="flex gap10" style="align-items:center">
                <span class="hb-rank">${b.rank}</span>
                <div><div style="font-weight:650">${esc(b.brand)}</div><div class="tiny dim">${esc(b.lines)}</div></div>
              </div>
              <div class="right"><div class="num" style="font-weight:700">${b.score}</div><div class="tiny dim">${esc(b.verdict)}</div></div>
            </div>
            <div class="tiny muted mt8">${esc(b.why)}</div>
            <div class="tiny dim mt6">${icon("alert")} ${esc(b.watch)}</div>
            <div class="tiny dim mt4">${esc(b.type)}</div>
          </div>`).join("")}
        </div>
      </div>

      <div class="grid g2 mt18">
        <div class="card">
          <div class="card-head"><h3>What actually makes stone good</h3></div>
          <div class="col gap10">
            ${STONE_QUALITY.map((q) => `<div><div class="between"><span style="font-weight:600">${esc(q.factor)}</span>${badge(q.weight, q.weight === "Highest" ? "tiger" : "muted")}</div><div class="tiny muted">${esc(q.detail)}</div></div>`).join("")}
          </div>
        </div>
        <div class="card">
          <div class="card-head"><h3>Profiles and what they suit</h3></div>
          <div class="col gap8">
            ${STONE_TYPES.map((t) => `<div><div style="font-weight:600">${esc(t.name)}</div><div class="tiny muted">${esc(t.note)}</div></div>`).join("")}
          </div>
          <div class="receipt mt14">
            ${STONE_FACTS.map((f) => `<div class="kv"><span class="k">${esc(f.k)}</span><span class="v">${esc(f.v)}</span></div>`).join("")}
          </div>
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Building stone in Alberta</h3><div class="right">${badge("Eight rules", "warn")}</div></div>
        <div class="grid g2" style="gap:12px">
          <div>
            ${STONE_INSTALL.map((r, i) => `<div class="tiny muted" style="margin-bottom:7px"><b style="color:var(--text)">${i + 1}.</b> ${esc(r)}</div>`).join("")}
          </div>
          <div class="col gap10">
            ${STONE_CLIMATE.map((c) => `<div><div style="font-weight:600">${esc(c.title)}</div><div class="tiny muted">${esc(c.body)}</div></div>`).join("")}
          </div>
        </div>
      </div>

      <div class="grid g2 mt18">
        <div class="card">
          <div class="card-head"><h3>Alberta installed prices</h3><div class="right">${badge("2026", "muted")}</div></div>
          <div class="tbl-wrap"><table class="tbl">
            <thead><tr><th>Item</th><th class="r">Low</th><th class="r">High</th><th>Unit</th></tr></thead>
            <tbody>${STONE_COSTS.map((c) => `<tr><td class="small">${esc(c.item)}</td><td class="r num">$${c.low.toFixed(2)}</td><td class="r num">$${c.high.toFixed(2)}</td><td class="tiny dim">${esc(c.unit)}</td></tr>`).join("")}</tbody>
          </table></div>
          <div class="note mt14">A 600\u2013900 sq ft entry and foundation band is the common Honey Badger job: ${money(18e3)}\u2013${money(3e4)} installed, depending on profile, height and corner work.</div>
        </div>
        <div class="card">
          <div class="card-head"><h3>Stone against the other walls</h3></div>
          <div class="tbl-wrap"><table class="tbl">
            <thead><tr><th>Product</th><th>Cost</th><th>Life</th><th>Freeze-thaw</th></tr></thead>
            <tbody>${STONE_COMPARE.map((r) => `<tr><td class="small"><div style="font-weight:560">${esc(r.product)}</div><div class="tiny dim">${esc(r.best)}</div></td><td class="tiny">${esc(r.cost)}</td><td class="tiny">${esc(r.life)}</td><td class="tiny">${esc(r.freeze)}</td></tr>`).join("")}</tbody>
          </table></div>
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Every stone type we quote</h3><div class="right">${badge("Per sq ft \xB7 CAD", "warn")}</div></div>
        <div class="tbl-wrap"><table class="tbl">
          <thead><tr><th>Stone type</th><th>Kind</th><th class="r">Calgary rate</th></tr></thead>
          <tbody>${STONE_PRODUCTS.map((p) => `<tr><td class="small">${esc(p.label)}</td><td class="tiny dim">${esc(p.kind)}</td><td class="r num">${money(p.rate)}</td></tr>`).join("")}</tbody>
        </table></div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Installed stone, city by city</h3><div class="right">${badge("Per sq ft \xB7 CAD", "warn")}</div></div>
        <div class="tbl-wrap"><table class="tbl">
          <thead><tr><th>City</th><th class="r">Manufactured</th><th class="r">Cast</th><th class="r">Panel system</th><th class="r">Natural thin</th></tr></thead>
          <tbody>${stoneCityTable().map((r) => `<tr><td class="small"><div style="font-weight:560">${esc(r.city)}</div><div class="tiny dim">${esc(r.note)}</div></td><td class="r num">${money(r.manufactured)}</td><td class="r num">${money(r.premium)}</td><td class="r num">${money(r.panel)}</td><td class="r num">${money(r.natural)}</td></tr>`).join("")}</tbody>
        </table></div>
        <div class="note mt14">Prices are installed per square foot including lath, scratch coat, mortar and labour. The work order rate resets to the city price when you change city or stone type.</div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Installer labour, city by city</h3><div class="right">${badge("Per sq ft \xB7 labour only", "warn")}</div></div>
        <p class="small muted">What a masonry crew is paid to set the stone, separate from veneer, lath, mortar and ties. Manufactured stone sits around $8\u2013$10 a square foot of labour in Calgary, cast stone and panels run close to it, and natural thin veneer costs more to handle. A stone auction opens at this rate per square foot, with the reserve set below the opening price.</p>
        <div class="tbl-wrap"><table class="tbl">
          <thead><tr><th>City</th><th class="r">Manufactured</th><th class="r">Cast</th><th class="r">Panel system</th><th class="r">Natural thin</th></tr></thead>
          <tbody>${stoneLabourTable().map((r) => `<tr><td class="small"><div style="font-weight:560">${esc(r.city)}</div><div class="tiny dim">${esc(r.note)}</div></td><td class="r num">${money(r.manufactured)}</td><td class="r num">${money(r.cast)}</td><td class="r num">${money(r.panel)}</td><td class="r num">${money(r.natural)}</td></tr>`).join("")}</tbody>
        </table></div>
        <div class="note mt14">Labour only, per square foot of face area. A manufactured-stone entry and foundation band in Calgary lands near $20\u2013$24 per sq ft installed, of which roughly $8.50 is the crew.</div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Straight answers</h3><div class="right">${badge("FAQ", "muted")}</div></div>
        <div class="col gap8">
          ${STONE_FAQ.map((f) => `<details><summary style="cursor:pointer;font-weight:600">${esc(f.q)}</summary><div class="tiny muted mt6">${esc(f.a)}</div></details>`).join("")}
        </div>
      </div>

      <div class="note mt18">${icon("lock")} Stone jobs are written into the same work order list as every other trade \u2014 pick Masonry stone when sales enters the job. They are priced per square foot, bid by contractors under the posted rate, five to a job, and the sold price never shows to a contractor. ${esc(persona.label)} view.</div>
    `
    };
  }

