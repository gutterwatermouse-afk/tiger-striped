  // files/js/views/drywall.js
  var drywallJobs = () => get().roofing.workOrders.filter((w) => w.trade === "drywall");
  var kindOf3 = (w) => {
    const p = DRYWALL_PRODUCTS.find((x) => x.label === w.product);
    return p ? p.kind === "standard" ? "Level 4" : p.kind === "fire" ? "fire-rated" : p.kind === "moisture" ? "moisture board" : p.kind === "level5" ? "Level 5 skim" : p.kind === "basement" ? "basement" : p.kind === "ceiling" ? "ceiling" : p.kind === "sound" ? "sound wall" : "patch" : "board";
  };
  var jobRow9 = (w) => `<a class="card hvac-job" href="#/job/${w.id}" style="text-decoration:none;color:inherit;display:block">
  <div class="between">
    <div class="flex gap8" style="align-items:center">${badge("Drywall", "ok")}<span class="tiny dim">${esc(w.id)}</span></div>
    <span class="tiny dim">${esc(w.city)}, AB</span>
  </div>
  <div style="font-weight:650;margin-top:8px">${esc(w.address)}</div>
  <div class="tiny muted">${esc(w.product)}</div>
  <div class="between mt10">
    <span class="tiny dim">${numFmt(w.areaSqft)} sq ft of board \xB7 ${esc(kindOf3(w))}</span>
    <span class="tiny" style="font-weight:600">${money(w.auction.listedPerBundle)} / sq ft</span>
  </div>
</a>`;
  function index12() {
    const s2 = get();
    const jobs = drywallJobs();
    const live2 = jobs.filter((w) => auctionOpen(w.auction));
    const board2 = jobs.reduce((n4, w) => n4 + (Number(w.areaSqft) || 0), 0);
    const canCreate = s2.role === "sales" || s2.role === "admin";
    const guest = isSignedOut(s2);
    const calgary = drywallCityTable().find((c) => c.city === "Calgary");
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
      carpentry: all.filter((w) => w.trade === "carpentry").length,
      drywall: jobs.length
    };
    return {
      title: "Drywall",
      eyebrow: "Drywall & finishing",
      html: `
      ${tradePortalNav("drywall", counts)}
      <div class="hb-head">
        <div class="hb-mark">${icon("card")}</div>
        <div>
          <div class="tiny" style="letter-spacing:.14em;text-transform:uppercase;color:var(--viking)">Tiger Striped</div>
          <h1>Flat walls, straight corners, no shadows</h1>
          <div class="lede">The tenth trade, and the one that decides what every other trade looks like when it is painted. Drywall is measured by the surface it covers \u2014 walls plus ceilings \u2014 and priced per square foot of board hung and finished. The board, screws, compound, tape, corner bead, texture and cleanup are inside that number, and the finish level is named: GA-214 Level 4 for a standard painted wall, Level 5 with a full skim coat where light rakes across the surface. Contractors bid under the posted crew rate, five to a job, and the sold price never shows to a contractor.</div>
        </div>
      </div>

      <div class="btn-row mt16">
        ${canCreate ? `<button class="btn primary" data-action="new-trade-job" data-id="drywall">${icon("plus")}New drywall work order</button>` : `<a class="btn primary" href="${guest ? "#/contractor-apply" : "#/auction-portal"}">${icon("gavel")}${guest ? "Become a partner to bid" : "Bid on drywall jobs"}</a>`}
        <a class="btn ghost" href="#/quote">${icon("send")}Request a quote</a>
        ${guest ? "" : `<a class="btn ghost" href="#/auction-portal">${icon("gavel")}Auction portal</a>`}
        <a class="btn ghost" href="#/contractor-apply">${icon("check")}Contractors: apply to join</a>
      </div>

      <div class="grid g4 mt18">
        ${stat({ k: "Drywall jobs", v: String(jobs.length), s: `${numFmt(board2)} sq ft of board on the board`, tone: "accent" })}
        ${stat({ k: "Bidding now", v: String(live2.length), s: "Open to contractors" })}
        ${stat({ k: "Calgary installed", v: `${money(calgary.value)}/sq ft`, s: "Level 4, board and finish" })}
        ${stat({ k: "Crew rate", v: `${money(calgary.labour)}/sq ft`, s: "Calgary \xB7 reserve set below opening" })}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("card")}Drywall and finishing jobs</h3><div class="right">${badge(`${jobs.length} on file`, "muted")}</div></div>
        ${guest ? `<div class="note">Job boards, customer addresses and live bid prices are for signed-in partners. <a href="#/contractor-apply">Become a partner</a> to see the work on the board.</div>` : jobs.length ? `<div class="grid g2">${jobs.map(jobRow9).join("")}</div>` : `<div class="note">No drywall work orders yet. Sales can create one under <a href="#/work-orders">Work orders</a> by choosing Drywall as the trade.</div>`}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Board types and levels of finish</h3><div class="right">${badge("GA-214", "viking")}</div></div>
        <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Scope</th><th>Board / system</th><th>Line</th><th class="r">Installed / sq ft</th></tr></thead><tbody>
          ${DRYWALL_PRODUCTS.map((p) => `<tr><td><b>${esc(p.label)}</b></td><td class="tiny">${esc(p.brand)}</td><td>${badge(p.tier, p.tier === "Premium" ? "tiger" : p.tier === "Value" ? "muted" : "ok")}</td><td class="r num">${money(p.rate)}</td></tr>`).join("")}
        </tbody></table></div>
        <div class="note mt12">Prices are the installed price per square foot of board before GST: the gypsum board, screws, joint compound, paper tape, metal corner bead, texture where the scope calls for it, the lift, the bin and the labour to hang, tape, coat and sand to the named level. A 2,000 sq ft house is about 6,800 sq ft of board, so the top line of a quote runs into five figures.</div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>The levels of finish, which is what you are really buying</h3><div class="right">${badge("GA-214 Levels 0\u20135", "warn")}</div></div>
        <p class="small muted">Level 4 is the residential default. Level 5 adds a skim coat for critical lighting or gloss paint. A cheap drywall quote is usually a lower level, not a better price.</p>
        <div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>Level</th><th>What is done</th><th>Where it belongs</th><th>What to know</th></tr></thead><tbody>
          ${DRYWALL_LEVELS.map((l) => `<tr><td><b>${esc(l.level)}</b></td><td class="tiny dim">${esc(l.what)}</td><td class="tiny">${esc(l.where)}</td><td class="tiny muted">${esc(l.note)}</td></tr>`).join("")}
        </tbody></table></div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>The scopes, and what each one costs</h3><div class="right">${badge("Six scopes", "ok")}</div></div>
        <div class="col gap10 mt14">
          ${DRYWALL_SYSTEMS.map((x) => `<div class="hb-brand">
            <div class="between wrap" style="gap:8px">
              <div><div style="font-weight:650">${esc(x.name)}</div><div class="tiny dim">${esc(x.best)}</div></div>
              <div class="num" style="font-weight:650">${esc(x.range)}</div>
            </div>
            <div class="tiny muted mt8">${esc(x.note)}</div>
          </div>`).join("")}
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Board, metal and the brands, ranked</h3><div class="right">${badge("Alberta supply", "warn")}</div></div>
        <p class="small muted">Ranked on what an Alberta supplier stocks, how the board behaves under the finish, and what it costs the homeowner over the life of the wall rather than on the day.</p>
        <div class="col gap10 mt14">
          ${DRYWALL_BRANDS.map((b) => `<div class="hb-brand">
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
            ${DRYWALL_QUALITY.map((q) => `<div><div class="between"><span style="font-weight:600">${esc(q.factor)}</span>${badge(q.weight, q.weight === "Highest" ? "tiger" : "muted")}</div><div class="tiny muted">${esc(q.detail)}</div></div>`).join("")}
          </div>
        </div>
        <div class="card">
          <div class="card-head"><h3>The numbers behind a wall</h3></div>
          <div class="receipt">
            ${DRYWALL_FACTS.map((f) => `<div class="kv"><span class="k">${esc(f.k)}</span><span class="v">${esc(f.v)}</span></div>`).join("")}
          </div>
          <div class="note mt12">A 2,000 sq ft house carries roughly 5,000 sq ft of wall and 1,800 sq ft of ceiling \u2014 about 6,800 sq ft of board, or roughly 213 sheets of 4x8 before waste (234 sheets with the 10% cut and break allowance). That is what the square-foot price multiplies.</div>
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Scope of work \u2014 start to finish</h3><div class="right">${badge("10 steps", "ok")}</div></div>
        <p class="small muted">From the measurement to the paint handover, this is the sequence the crew works to and what the homeowner gets at the end.</p>
        <div class="col gap10 mt14">
          ${DRYWALL_STEPS.map((x) => `<div class="rhino-brand"><div class="flex gap10" style="align-items:flex-start"><span class="rhino-rank">${x.n}</span><div><div style="font-weight:650">${esc(x.t)}</div><div class="tiny muted mt6">${esc(x.d)}</div></div></div></div>`).join("")}
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("hammer")}Every material in a board job</h3><div class="right">${badge("Board \xB7 metal \xB7 compound", "viking")}</div></div>
        <p class="small muted">What each material does, and the one thing a finisher has to get right with it.</p>
        <div class="tbl-wrap mt12"><table class="tbl"><thead><tr><th>Material</th><th>What it does</th><th>What to know</th></tr></thead><tbody>
          ${DRYWALL_MATERIALS_GUIDE.map((d) => `<tr><td><div style="font-weight:600">${esc(d.part)}</div></td><td class="tiny dim">${esc(d.job)}</td><td class="tiny muted">${esc(d.note)}</td></tr>`).join("")}
        </tbody></table></div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>How board gets joined and finished</h3><div class="right">${badge("The trade skill", "muted")}</div></div>
        <div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>Joint</th><th>Where it belongs</th><th>What to know</th><th>Standard</th></tr></thead><tbody>
          ${DRYWALL_JOINTS.map((d) => `<tr><td><div style="font-weight:600">${esc(d.name)}</div></td><td class="tiny dim">${esc(d.where)}</td><td class="tiny muted">${esc(d.note)}</td><td class="tiny dim">${esc(d.code)}</td></tr>`).join("")}
        </tbody></table></div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Alberta rules that protect the homeowner</h3><div class="right">${badge("NBC 2023 \xB7 ULC \xB7 GA-600", "warn")}</div></div>
        <div class="grid g2" style="gap:14px">
          ${DRYWALL_RULES.map((r) => `<div><div style="font-weight:650">${esc(r.title)}</div><div class="tiny muted mt4">${esc(r.body)}</div></div>`).join("")}
        </div>
      </div>

      <div class="grid g2 mt18">
        <div class="card">
          <div class="card-head"><h3>Alberta installed prices</h3><div class="right">${badge("2026", "muted")}</div></div>
          <div class="tbl-wrap"><table class="tbl">
            <thead><tr><th>Item</th><th class="r">Low</th><th class="r">High</th><th>Unit</th></tr></thead>
            <tbody>${DRYWALL_COSTS.map((c) => `<tr><td class="small">${esc(c.item)}</td><td class="r num">${money(c.low)}</td><td class="r num">${money(c.high)}</td><td class="tiny dim">${esc(c.unit)}</td></tr>`).join("")}</tbody>
          </table></div>
          <div class="note mt14">Reference ranges before GST for residential hanging and finishing, current to the Alberta market. Vaulted ceilings, scaffold work, occupied-house dust control and Level 5 move the number up.</div>
        </div>
        <div class="card">
          <div class="card-head"><h3>Installed price and crew labour, per sq ft</h3><div class="right">${badge("City by city", "viking")}</div></div>
          <div class="tbl-wrap"><table class="tbl compact">
            <thead><tr><th>City</th><th class="r">Level 4</th><th class="r">Type X</th><th class="r">Level 5</th><th class="r">Sound</th><th class="r">Labour</th></tr></thead>
            <tbody>${drywallCityTable().map((r) => `<tr><td class="small"><div style="font-weight:560">${esc(r.city)}</div><div class="tiny dim">${esc(r.note)}</div></td><td class="r num">${money(r.value)}</td><td class="r num">${money(r.fire)}</td><td class="r num">${money(r.level5)}</td><td class="r num">${money(r.sound)}</td><td class="r num">${money(r.labour)}</td></tr>`).join("")}</tbody>
          </table></div>
          <div class="note mt14">The auction opens at the crew labour rate per square foot \u2014 ${money(drywallLabourRate("Calgary", DRYWALL_PRODUCTS[0].label))} in Calgary for a Level 4 hang and finish \u2014 with the reserve set below the opening price. The board, mud, tape, bead, texture and bin are in the material takeoff; the labour is what hangs, tapes, coats, sands and cleans.</div>
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Drywall companies in Alberta</h3><div class="right">${badge("Province-wide", "viking")}</div></div>
        <p class="small muted">Who hangs and finishes board in Alberta in 2026, where they work and what they are known for.</p>
        <div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>Company</th><th>Base</th><th>Covers</th><th>Known for</th></tr></thead><tbody>
          ${ALBERTA_DRYWALL_COMPANIES.map((c) => `<tr><td><b>${esc(c.name)}</b></td><td class="tiny">${esc(c.city)}</td><td class="tiny dim">${esc(c.covers)}</td><td class="tiny muted">${esc(c.note)}</td></tr>`).join("")}
        </tbody></table></div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Straight answers</h3><div class="right">${badge("FAQ", "muted")}</div></div>
        <div class="col gap8">
          ${DRYWALL_FAQ.map((f) => `<details><summary style="cursor:pointer;font-weight:600">${esc(f.q)}</summary><div class="tiny muted mt6">${esc(f.a)}</div></details>`).join("")}
        </div>
      </div>

      <div class="note mt18">${icon("lock")} Drywall jobs are written into the same work order list as every other trade \u2014 pick Drywall when sales enters the job. They are priced per square foot of board hung and finished, bid by contractors under the posted crew rate, five to a job, and the sold price never shows to a contractor.</div>
    `
    };
  }

