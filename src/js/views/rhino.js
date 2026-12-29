  // files/js/views/rhino.js
  var jobRow = (w) => {
    const unit = tradeUnit(w);
    const count = w.counts ? w.bundles : w.trade === "stone" ? w.squares * 100 : w.bundles;
    return `<a class="card rhino-job" href="#/job/${w.id}" style="text-decoration:none;color:inherit;display:block">
    <div class="between">
      <div class="flex gap8" style="align-items:center">${badge(w.trade === "stone" ? "Masonry stone" : "Vinyl siding", "viking")}<span class="tiny dim">${esc(w.id)}</span></div>
      <span class="tiny dim">${esc(w.city)}, AB</span>
    </div>
    <div style="font-weight:650;margin-top:8px">${esc(w.address)}</div>
    <div class="tiny muted">${esc(w.product)}</div>
    <div class="between mt10">
      <span class="tiny dim">${numFmt(Math.round(count))} ${unit} \xB7 ${numFmt(w.areaSqft)} sq ft measured</span>
      <span class="tiny" style="font-weight:600">${money(w.auction.listedPerBundle)} / ${unit === "sq ft" ? "sq ft" : "square"}</span>
    </div>
  </a>`;
  };
  function index4() {
    const s2 = get();
    const persona = currentPersona();
    const jobs = s2.roofing.workOrders.filter((w) => w.trade === "siding" || w.trade === "stone");
    const sidingJobs = jobs.filter((w) => w.trade === "siding");
    const stoneJobs2 = jobs.filter((w) => w.trade === "stone");
    const live2 = jobs.filter((w) => auctionOpen(w.auction));
    const squares = sidingJobs.reduce((n4, w) => n4 + (w.counts ? Number(w.bundles) || 0 : w.squares || 0), 0);
    const canCreate = s2.role === "sales" || s2.role === "admin";
    const guest = isSignedOut(s2);
    const best = SIDING_BRANDS[0];
    const all = s2.roofing.workOrders || [];
    const counts = {
      roofing: all.filter((w) => !w.trade || w.trade === "roofing").length,
      rhino: all.filter((w) => w.trade === "siding").length,
      honeybadger: all.filter((w) => w.trade === "stone").length,
      solar: all.filter((w) => w.trade === "solar").length
    };
    return {
      title: "Siding",
      eyebrow: "Tiger Striped",
      html: `
      ${tradePortalNav("rhino", counts)}
      <div class="rhino-head">
        <div class="rhino-mark">${icon("home")}</div>
        <div>
          <div class="tiny" style="letter-spacing:.14em;text-transform:uppercase;color:var(--rhino)">Tiger Striped</div>
          <h1>Vinyl siding, soffit and stone</h1>
          <div class="lede">The siding half of the business. Walls are measured in squares, stone in square feet, and every job goes to auction the same way a roof does \u2014 contractors bid under the posted rate, five to a job.</div>
        </div>
      </div>

      <div class="btn-row mt16">
        ${canCreate ? `<a class="btn primary" href="#/work-orders">${icon("plus")}New siding or stone work order</a>` : `<a class="btn primary" href="${guest ? "#/contractor-apply" : "#/auction-portal"}">${icon("gavel")}${guest ? "Become a partner to bid" : "Bid on siding jobs"}</a>`}
        <a class="btn ghost" href="#/quote">${icon("send")}Request a quote</a>
        ${guest ? "" : `<a class="btn ghost" href="#/support">${icon("chat")}Ask the assistant about vinyl</a>`}
      </div>

      <div class="grid g4 mt18">
        ${stat({ k: "Siding jobs", v: String(sidingJobs.length), s: `${numFmt(Math.round(squares))} squares on the board`, tone: "accent" })}
        ${stat({ k: "Stone jobs", v: String(stoneJobs2.length), s: "Masonry stone veneer" })}
        ${stat({ k: "Bidding now", v: String(live2.length), s: "Open to contractors" })}
        ${stat({ k: "Premium panel", v: best.thickness, s: `${best.brand} \xB7 best in class` })}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("hammer")}Siding and stone jobs</h3><div class="right">${badge(`${jobs.length} on file`, "muted")}</div></div>
        ${guest ? `<div class="note">Job boards, customer addresses and live bid prices are for signed-in partners. <a href="#/contractor-apply">Become a partner</a> to see the work on the board.</div>` : jobs.length ? `<div class="grid g2">${jobs.map(jobRow).join("")}</div>` : `<div class="note">No siding or stone work orders yet. Sales can create one under <a href="#/work-orders">Work orders</a> by choosing Siding or Masonry stone as the trade.</div>`}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Vinyl siding, ranked</h3><div class="right">${badge("Alberta climate", "viking")}</div></div>
        <p class="small muted">Ranked on panel thickness, wind rating, colour system, accessory range and how the line behaves through a prairie freeze-thaw cycle. Thickness is the number that predicts whether the wall is still straight in fifteen years.</p>
        <div class="col gap10 mt14">
          ${SIDING_BRANDS.map((b) => `<div class="rhino-brand">
            <div class="between">
              <div class="flex gap10" style="align-items:center">
                <span class="rhino-rank">${b.rank}</span>
                <div><div style="font-weight:650">${esc(b.brand)}</div><div class="tiny dim">${esc(b.lines)}</div></div>
              </div>
              <div class="right"><div class="num" style="font-weight:700">${b.score}</div><div class="tiny dim">${esc(b.verdict)}</div></div>
            </div>
            <div class="tiny muted mt8">${esc(b.why)}</div>
            <div class="tiny dim mt6">${icon("alert")} ${esc(b.watch)}</div>
            <div class="tiny dim mt4">Thickness ${esc(b.thickness)}</div>
          </div>`).join("")}
        </div>
      </div>

      <div class="grid g2 mt18">
        <div class="card">
          <div class="card-head"><h3>What actually makes siding good</h3></div>
          <div class="col gap10">
            ${SIDING_QUALITY.map((q) => `<div><div class="between"><span style="font-weight:600">${esc(q.factor)}</span>${badge(q.weight, q.weight === "Highest" ? "tiger" : "muted")}</div><div class="tiny muted">${esc(q.detail)}</div></div>`).join("")}
          </div>
        </div>
        <div class="card">
          <div class="card-head"><h3>Profiles and what they suit</h3></div>
          <div class="col gap8">
            ${SIDING_PROFILES.map((p) => `<div><div style="font-weight:600">${esc(p.name)}</div><div class="tiny muted">${esc(p.note)}</div></div>`).join("")}
          </div>
          <div class="receipt mt14">
            ${SIDING_FACTS.map((f) => `<div class="kv"><span class="k">${esc(f.k)}</span><span class="v">${esc(f.v)}</span></div>`).join("")}
          </div>
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Installing vinyl in Alberta</h3><div class="right">${badge("Eight rules", "tiger")}</div></div>
        <div class="grid g2" style="gap:12px">
          <div>
            ${SIDING_INSTALL.map((r, i) => `<div class="tiny muted" style="margin-bottom:7px"><b style="color:var(--text)">${i + 1}.</b> ${esc(r)}</div>`).join("")}
          </div>
          <div class="col gap10">
            ${SIDING_CLIMATE.map((c) => `<div><div style="font-weight:600">${esc(c.title)}</div><div class="tiny muted">${esc(c.body)}</div></div>`).join("")}
          </div>
        </div>
      </div>

      <div class="grid g2 mt18">
        <div class="card">
          <div class="card-head"><h3>Alberta installed prices</h3><div class="right">${badge("2026", "muted")}</div></div>
          <div class="tbl-wrap"><table class="tbl">
            <thead><tr><th>Item</th><th class="r">Low</th><th class="r">High</th><th>Unit</th></tr></thead>
            <tbody>${SIDING_COSTS.map((c) => `<tr><td class="small">${esc(c.item)}</td><td class="r num">$${c.low.toFixed(2)}</td><td class="r num">$${c.high.toFixed(2)}</td><td class="tiny dim">${esc(c.unit)}</td></tr>`).join("")}</tbody>
          </table></div>
          <div class="note mt14">A typical two-storey wall is 18\u201324 squares. Premium vinyl installed lands near ${money(18e3)}\u2013${money(26e3)} on a house that size before soffit, fascia and tear-off.</div>
        </div>
        <div class="card">
          <div class="card-head"><h3>Vinyl against the other walls</h3></div>
          <div class="tbl-wrap"><table class="tbl">
            <thead><tr><th>Product</th><th>Cost</th><th>Life</th><th>Hail</th></tr></thead>
            <tbody>${SIDING_COMPARE.map((r) => `<tr><td class="small"><div style="font-weight:560">${esc(r.product)}</div><div class="tiny dim">${esc(r.best)}</div></td><td class="tiny">${esc(r.cost)}</td><td class="tiny">${esc(r.life)}</td><td class="tiny">${esc(r.hail)}</td></tr>`).join("")}</tbody>
          </table></div>
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Installed vinyl, city by city</h3><div class="right">${badge("Per square \xB7 CAD", "viking")}</div></div>
        <div class="tbl-wrap"><table class="tbl">
          <thead><tr><th>City</th><th class="r">Builder 0.040"</th><th class="r">Standard 0.044"</th><th class="r">Premium 0.046"</th><th class="r">Insulated</th></tr></thead>
          <tbody>${sidingCityTable().map((r) => `<tr><td class="small"><div style="font-weight:560">${esc(r.city)}</div><div class="tiny dim">${esc(r.note)}</div></td><td class="r num">${money(r.builder)}</td><td class="r num">${money(r.standard)}</td><td class="r num">${money(r.premium)}</td><td class="r num">${money(r.insulated)}</td></tr>`).join("")}</tbody>
        </table></div>
        <div class="note mt14">Prices are installed per square (100 sq ft) including panels, accessories and labour. The work order rate resets to the city price when you change city or siding line.</div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Installer labour, city by city</h3><div class="right">${badge("Per square \xB7 labour only", "viking")}</div></div>
        <p class="small muted">What a siding crew is paid to hang the wall, separate from panels, trim and accessories. Calgary anchors the metro market, the southern cities run cheapest and the north carries a travel premium. A siding auction opens at this rate per square for the line chosen, with the reserve set below the opening price.</p>
        <div class="tbl-wrap"><table class="tbl">
          <thead><tr><th>City</th><th class="r">Builder 0.040"</th><th class="r">Standard 0.044"</th><th class="r">Premium 0.046"</th><th class="r">Insulated</th></tr></thead>
          <tbody>${sidingLabourTable().map((r) => `<tr><td class="small"><div style="font-weight:560">${esc(r.city)}</div><div class="tiny dim">${esc(r.note)}</div></td><td class="r num">${money(r.builder)}</td><td class="r num">${money(r.standard)}</td><td class="r num">${money(r.premium)}</td><td class="r num">${money(r.insulated)}</td></tr>`).join("")}</tbody>
        </table></div>
        <div class="note mt14">Labour only, per square (100 sq ft). Materials and trim sit on top; a standard vinyl re-side in Calgary lands near $7\u2013$10 per sq ft all in, and the crew share is roughly $2.30 of that.</div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Straight answers</h3><div class="right">${badge("FAQ", "muted")}</div></div>
        <div class="col gap8">
          ${SIDING_FAQ.map((f) => `<details><summary style="cursor:pointer;font-weight:600">${esc(f.q)}</summary><div class="tiny muted mt6">${esc(f.a)}</div></details>`).join("")}
        </div>
      </div>

      <div class="note mt18">${icon("lock")} Siding and stone jobs are written straight into the same work order list as every other trade \u2014 pick the trade when sales enters the job. Siding is priced and bid per square, stone per square foot, and the sold price stays hidden from contractors exactly as it does on a roof. ${esc(persona.label)} view.</div>
    `
    };
  }

