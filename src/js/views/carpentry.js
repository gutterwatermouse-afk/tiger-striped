  // files/js/views/carpentry.js
  var carpentryJobs = () => get().roofing.workOrders.filter((w) => w.trade === "carpentry");
  var kindOf2 = (w) => {
    const p = CARPENTRY_PRODUCTS.find((x) => x.label === w.product);
    return p ? p.kind === "house" ? "house frame" : p.kind === "house2" ? "hand-cut frame" : p.kind === "basement" ? "basement" : p.kind === "deck" ? "deck" : p.kind === "garage" ? "garage" : p.kind === "addition" ? "addition" : p.kind === "reno" ? "renovation" : "mass timber" : "framing";
  };
  var jobRow8 = (w) => `<a class="card hvac-job" href="#/job/${w.id}" style="text-decoration:none;color:inherit;display:block">
  <div class="between">
    <div class="flex gap8" style="align-items:center">${badge("Carpentry", "warn")}<span class="tiny dim">${esc(w.id)}</span></div>
    <span class="tiny dim">${esc(w.city)}, AB</span>
  </div>
  <div style="font-weight:650;margin-top:8px">${esc(w.address)}</div>
  <div class="tiny muted">${esc(w.product)}</div>
  <div class="between mt10">
    <span class="tiny dim">${numFmt(w.areaSqft)} sq ft \xB7 ${esc(kindOf2(w))}</span>
    <span class="tiny" style="font-weight:600">${money(w.auction.listedPerBundle)} / sq ft</span>
  </div>
</a>`;
  function index11() {
    const s2 = get();
    const jobs = carpentryJobs();
    const live2 = jobs.filter((w) => auctionOpen(w.auction));
    const framed = jobs.reduce((n4, w) => n4 + (Number(w.areaSqft) || 0), 0);
    const canCreate = s2.role === "sales" || s2.role === "admin";
    const guest = isSignedOut(s2);
    const calgary = carpentryCityTable().find((c) => c.city === "Calgary");
    const all = s2.roofing.workOrders || [];
    const counts = {
      roofing: all.filter((w) => !w.trade || w.trade === "roofing").length,
      rhino: all.filter((w) => w.trade === "siding").length,
      honeybadger: all.filter((w) => w.trade === "stone").length,
      solar: all.filter((w) => w.trade === "solar").length,
      hvac: all.filter((w) => w.trade === "hvac").length,
      electrical: all.filter((w) => w.trade === "electrical").length,
      plumbing: all.filter((w) => w.trade === "plumbing").length,
      steam: all.filter((w) => w.trade === "steam").length,
      carpentry: jobs.length
    };
    return {
      title: "Carpentry",
      eyebrow: "Carpentry & framing",
      html: `
      ${tradePortalNav("carpentry", counts)}
      <div class="hb-head">
        <div class="hb-mark">${icon("hammer")}</div>
        <div>
          <div class="tiny" style="letter-spacing:.14em;text-transform:uppercase;color:var(--viking)">Tiger Striped</div>
          <h1>Straight, square and tied down</h1>
          <div class="lede">The ninth trade, and the one that builds everything the others work inside. A frame is measured by the floor area it carries \u2014 basement, floors, walls and roof \u2014 and priced per square foot framed. The studs, engineered joists, LVL and glulam beams, sheathing, trusses or rafters, housewrap, every hanger and hold-down, the permit and the engineer\u2019s stamp are inside that number. Contractors bid under the posted crew rate, five to a job, and the sold price never shows to a contractor.</div>
        </div>
      </div>

      <div class="btn-row mt16">
        ${canCreate ? `<button class="btn primary" data-action="new-trade-job" data-id="carpentry">${icon("plus")}New carpentry work order</button>` : `<a class="btn primary" href="${guest ? "#/contractor-apply" : "#/auction-portal"}">${icon("gavel")}${guest ? "Become a partner to bid" : "Bid on framing jobs"}</a>`}
        <a class="btn ghost" href="#/quote">${icon("send")}Request a quote</a>
        ${guest ? "" : `<a class="btn ghost" href="#/auction-portal">${icon("gavel")}Auction portal</a>`}
        <a class="btn ghost" href="#/contractor-apply">${icon("check")}Contractors: apply to join</a>
      </div>

      <div class="grid g4 mt18">
        ${stat({ k: "Carpentry jobs", v: String(jobs.length), s: `${numFmt(framed)} sq ft on the board`, tone: "accent" })}
        ${stat({ k: "Bidding now", v: String(live2.length), s: "Open to contractors" })}
        ${stat({ k: "Calgary installed", v: `${money(calgary.house)}/sq ft`, s: "Full house frame, before GST" })}
        ${stat({ k: "Crew rate", v: `${money(calgary.labour)}/sq ft`, s: "Calgary \xB7 reserve set below opening" })}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("hammer")}Carpentry and framing jobs</h3><div class="right">${badge(`${jobs.length} on file`, "muted")}</div></div>
        ${guest ? `<div class="note">Job boards, customer addresses and live bid prices are for signed-in partners. <a href="#/contractor-apply">Become a partner</a> to see the work on the board.</div>` : jobs.length ? `<div class="grid g2">${jobs.map(jobRow8).join("")}</div>` : `<div class="note">No carpentry work orders yet. Sales can create one under <a href="#/work-orders">Work orders</a> by choosing Carpentry as the trade.</div>`}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Framing scopes we sell</h3><div class="right">${badge("Alberta residential", "viking")}</div></div>
        <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Scope</th><th>Material package</th><th>Line</th><th class="r">Installed / sq ft</th></tr></thead><tbody>
          ${CARPENTRY_PRODUCTS.map((p) => `<tr><td><b>${esc(p.label)}</b></td><td class="tiny">${esc(p.brand)}</td><td>${badge(p.tier, p.tier === "Premium" ? "tiger" : p.tier === "Value" ? "muted" : "ok")}</td><td class="r num">${money(p.rate)}</td></tr>`).join("")}
        </tbody></table></div>
        <div class="note mt12">Prices are the installed price per square foot framed, before GST: dimension lumber and studs, engineered floor joists, LVL or glulam beams and PSL posts, wall and floor sheathing, roof trusses or rafters, housewrap, connectors, fasteners, the building permit and cleanup. A 2,000 sq ft house frame is about $80,000 at the top line; a basement or a renovation is a fraction of that per square foot.</div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>The scopes, and what each one costs</h3><div class="right">${badge("Six scopes", "ok")}</div></div>
        <div class="col gap10 mt14">
          ${CARPENTRY_SYSTEMS.map((x) => `<div class="hb-brand">
            <div class="between wrap" style="gap:8px">
              <div><div style="font-weight:650">${esc(x.name)}</div><div class="tiny dim">${esc(x.best)}</div></div>
              <div class="num" style="font-weight:650">${esc(x.range)}</div>
            </div>
            <div class="tiny muted mt8">${esc(x.note)}</div>
          </div>`).join("")}
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Lumber, engineered wood and the brands, ranked</h3><div class="right">${badge("Alberta supply", "warn")}</div></div>
        <p class="small muted">Ranked on what a yard in the province actually stocks, how the product holds up in an Alberta freeze-thaw cycle, and what it costs the homeowner over the life of the frame rather than on the day.</p>
        <div class="col gap10 mt14">
          ${CARPENTRY_BRANDS.map((b) => `<div class="hb-brand">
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
          <div class="card-head"><h3>What the trade is judged on</h3></div>
          <div class="col gap10">
            ${CARPENTRY_QUALITY.map((q) => `<div><div class="between"><span style="font-weight:600">${esc(q.factor)}</span>${badge(q.weight, q.weight === "Highest" ? "tiger" : "muted")}</div><div class="tiny muted">${esc(q.detail)}</div></div>`).join("")}
          </div>
        </div>
        <div class="card">
          <div class="card-head"><h3>The numbers behind a frame</h3></div>
          <div class="receipt">
            ${CARPENTRY_FACTS.map((f) => `<div class="kv"><span class="k">${esc(f.k)}</span><span class="v">${esc(f.v)}</span></div>`).join("")}
          </div>
          <div class="note mt12">A 2,000 sq ft Alberta house carries about 5,000 sq ft of wall area (2.5 sq ft of wall per sq ft of floor, as the material takeoff assumes), 2,000 sq ft of floor and 2,400 sq ft of roof. The square footage of floor is what the quote is built from; the wall and roof area are what the material takeoff follows.</div>
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Scope of work \u2014 start to finish</h3><div class="right">${badge("10 steps", "ok")}</div></div>
        <p class="small muted">From the permit to the framing inspection, this is the sequence the crew works to and what the homeowner gets at the end.</p>
        <div class="col gap10 mt14">
          ${CARPENTRY_STEPS.map((x) => `<div class="rhino-brand"><div class="flex gap10" style="align-items:flex-start"><span class="rhino-rank">${x.n}</span><div><div style="font-weight:650">${esc(x.t)}</div><div class="tiny muted mt6">${esc(x.d)}</div></div></div></div>`).join("")}
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("hammer")}Every material in a wood frame</h3><div class="right">${badge("Lumber \xB7 engineered wood", "viking")}</div></div>
        <p class="small muted">What each material does, and the one thing a carpenter has to get right with it.</p>
        <div class="tbl-wrap mt12"><table class="tbl"><thead><tr><th>Material</th><th>What it does</th><th>What to know</th></tr></thead><tbody>
          ${CARPENTRY_MATERIALS_GUIDE.map((d) => `<tr><td><div style="font-weight:600">${esc(d.part)}</div></td><td class="tiny dim">${esc(d.job)}</td><td class="tiny muted">${esc(d.note)}</td></tr>`).join("")}
        </tbody></table></div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>How a frame gets joined</h3><div class="right">${badge("The trade skill", "muted")}</div></div>
        <div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>Method</th><th>Where it belongs</th><th>What to know</th><th>Code</th></tr></thead><tbody>
          ${CARPENTRY_JOINTS.map((d) => `<tr><td><div style="font-weight:600">${esc(d.name)}</div></td><td class="tiny dim">${esc(d.where)}</td><td class="tiny muted">${esc(d.note)}</td><td class="tiny dim">${esc(d.code)}</td></tr>`).join("")}
        </tbody></table></div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Alberta rules that protect the homeowner</h3><div class="right">${badge("NBC 2023 Alberta Edition", "warn")}</div></div>
        <div class="grid g2" style="gap:14px">
          ${CARPENTRY_RULES.map((r) => `<div><div style="font-weight:650">${esc(r.title)}</div><div class="tiny muted mt4">${esc(r.body)}</div></div>`).join("")}
        </div>
      </div>

      <div class="grid g2 mt18">
        <div class="card">
          <div class="card-head"><h3>Alberta installed prices</h3><div class="right">${badge("2026", "muted")}</div></div>
          <div class="tbl-wrap"><table class="tbl">
            <thead><tr><th>Item</th><th class="r">Low</th><th class="r">High</th><th>Unit</th></tr></thead>
            <tbody>${CARPENTRY_COSTS.map((c) => `<tr><td class="small">${esc(c.item)}</td><td class="r num">${money(c.low)}</td><td class="r num">${money(c.high)}</td><td class="tiny dim">${esc(c.unit)}</td></tr>`).join("")}</tbody>
          </table></div>
          <div class="note mt14">Reference ranges before GST for a straightforward residential frame, current to the Alberta market. A custom roof, an engineered floor over a garage, a mass timber frame or an engineer\u2019s design moves the number.</div>
        </div>
        <div class="card">
          <div class="card-head"><h3>Installed price and crew labour, per sq ft</h3><div class="right">${badge("City by city", "viking")}</div></div>
          <div class="tbl-wrap"><table class="tbl compact">
            <thead><tr><th>City</th><th class="r">House</th><th class="r">Hand-cut</th><th class="r">Deck</th><th class="r">Timber</th><th class="r">Labour</th></tr></thead>
            <tbody>${carpentryCityTable().map((r) => `<tr><td class="small"><div style="font-weight:560">${esc(r.city)}</div><div class="tiny dim">${esc(r.note)}</div></td><td class="r num">${money(r.house)}</td><td class="r num">${money(r.handcut)}</td><td class="r num">${money(r.deck)}</td><td class="r num">${money(r.timber)}</td><td class="r num">${money(r.labour)}</td></tr>`).join("")}</tbody>
          </table></div>
          <div class="note mt14">The auction opens at the crew labour rate per square foot \u2014 ${money(carpentryLabourRate("Calgary", CARPENTRY_PRODUCTS[0].label))} in Calgary for a house frame \u2014 with the reserve set below the opening price. The lumber, engineered wood, sheathing, trusses, connectors and permit are in the material takeoff; the labour is what lays out, cuts, stands, braces, sheets and straightens the frame.</div>
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Carpentry companies in Alberta</h3><div class="right">${badge("Province-wide", "viking")}</div></div>
        <p class="small muted">Who frames houses, basements, decks and mass timber in Alberta in 2026, where they work and what they are known for.</p>
        <div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>Company</th><th>Base</th><th>Covers</th><th>Known for</th></tr></thead><tbody>
          ${ALBERTA_CARPENTRY_COMPANIES.map((c) => `<tr><td><b>${esc(c.name)}</b></td><td class="tiny">${esc(c.city)}</td><td class="tiny dim">${esc(c.covers)}</td><td class="tiny muted">${esc(c.note)}</td></tr>`).join("")}
        </tbody></table></div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Straight answers</h3><div class="right">${badge("FAQ", "muted")}</div></div>
        <div class="col gap8">
          ${CARPENTRY_FAQ.map((f) => `<details><summary style="cursor:pointer;font-weight:600">${esc(f.q)}</summary><div class="tiny muted mt6">${esc(f.a)}</div></details>`).join("")}
        </div>
      </div>

      <div class="note mt18">${icon("lock")} Carpentry jobs are written into the same work order list as every other trade \u2014 pick Carpentry when sales enters the job. They are priced per square foot framed, bid by contractors under the posted crew rate, five to a job, and the sold price never shows to a contractor.</div>
    `
    };
  }

