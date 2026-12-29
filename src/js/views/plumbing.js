  // files/js/views/plumbing.js
  var plumbingJobs = () => get().roofing.workOrders.filter((w) => w.trade === "plumbing");
  var heaterOf = (w) => {
    const t = String(w.product || "");
    if (/tankless/i.test(t)) return "tankless";
    if (/electric/i.test(t)) return "electric tank";
    if (/heat-pump/i.test(t)) return "heat pump";
    if (/existing/i.test(t)) return "existing heater";
    return "gas tank";
  };
  var jobRow6 = (w) => `<a class="card hvac-job" href="#/job/${w.id}" style="text-decoration:none;color:inherit;display:block">
  <div class="between">
    <div class="flex gap8" style="align-items:center">${badge("Plumbing", "viking")}<span class="tiny dim">${esc(w.id)}</span></div>
    <span class="tiny dim">${esc(w.city)}, AB</span>
  </div>
  <div style="font-weight:650;margin-top:8px">${esc(w.address)}</div>
  <div class="tiny muted">${esc(w.product)}</div>
  <div class="between mt10">
    <span class="tiny dim">${numFmt(w.bundles)} fixtures \xB7 ${numFmt(w.areaSqft)} sq ft \xB7 ${heaterOf(w)}</span>
    <span class="tiny" style="font-weight:600">${money(w.auction.listedPerBundle)} / fixture</span>
  </div>
</a>`;
  function index9() {
    const s2 = get();
    const jobs = plumbingJobs();
    const live2 = jobs.filter((w) => auctionOpen(w.auction));
    const fixtures = jobs.reduce((n4, w) => n4 + (Number(w.bundles) || 0), 0);
    const canCreate = s2.role === "sales" || s2.role === "admin";
    const guest = isSignedOut(s2);
    const calgary = plumbingCityTable().find((c) => c.city === "Calgary");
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
      drywall: all.filter((w) => w.trade === "drywall").length,
      welding: all.filter((w) => w.trade === "welding").length
    };
    return {
      title: "Plumbing",
      eyebrow: "Plumbing & service work",
      html: `
      ${tradePortalNav("plumbing", counts)}
      <div class="hb-head">
        <div class="hb-mark">${icon("activity")}</div>
        <div>
          <div class="tiny" style="letter-spacing:.14em;text-transform:uppercase;color:var(--viking)">Tiger Striped</div>
          <h1>Pressure tested, never guessed</h1>
          <div class="lede">The seventh trade. A house is measured by the fixtures it serves \u2014 kitchen, laundry and a bathroom group for every bath, about one fixture per 190 sq ft, so a 2,000 sq ft house is thirteen fixtures \u2014 and priced per fixture installed. The potable pipe, the drain and vent, the stops and supplies, the water heater with its TPR valve and expansion tank, the permit and the inspection are all inside that number. Contractors bid under the posted crew rate, five to a job, and the sold price never shows to a contractor.</div>
        </div>
      </div>

      <div class="btn-row mt16">
        ${canCreate ? `<button class="btn primary" data-action="new-trade-job" data-id="plumbing">${icon("plus")}New plumbing work order</button>` : `<a class="btn primary" href="${guest ? "#/contractor-apply" : "#/auction-portal"}">${icon("gavel")}${guest ? "Become a partner to bid" : "Bid on plumbing jobs"}</a>`}
        <a class="btn ghost" href="#/quote">${icon("send")}Request a quote</a>
        ${guest ? "" : `<a class="btn ghost" href="#/auction-portal">${icon("gavel")}Auction portal</a>`}
        <a class="btn ghost" href="#/contractor-apply">${icon("check")}Contractors: apply to join</a>
      </div>

      <div class="grid g4 mt18">
        ${stat({ k: "Plumbing jobs", v: String(jobs.length), s: `${numFmt(fixtures)} fixtures on the board`, tone: "accent" })}
        ${stat({ k: "Bidding now", v: String(live2.length), s: "Open to contractors" })}
        ${stat({ k: "Calgary installed", v: `${money(calgary.standard)}/fixture`, s: "PEX-A with a gas tank, before GST" })}
        ${stat({ k: "Crew rate", v: `${money(calgary.labour)}/fixture`, s: "Calgary \xB7 reserve set below opening" })}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("activity")}Plumbing jobs</h3><div class="right">${badge(`${jobs.length} on file`, "muted")}</div></div>
        ${guest ? `<div class="note">Job boards, customer addresses and live bid prices are for signed-in partners. <a href="#/contractor-apply">Become a partner</a> to see the work on the board.</div>` : jobs.length ? `<div class="grid g2">${jobs.map(jobRow6).join("")}</div>` : `<div class="note">No plumbing work orders yet. Sales can create one under <a href="#/work-orders">Work orders</a> by choosing Plumbing as the trade.</div>`}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>System lines we install</h3><div class="right">${badge("Alberta stock", "viking")}</div></div>
        <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Pipe &amp; water heater</th><th>Brand</th><th>Heater</th><th>Line</th><th class="r">Installed / fixture</th></tr></thead><tbody>
          ${PLUMBING_PRODUCTS.map((p) => `<tr><td><b>${esc(p.label)}</b></td><td class="tiny">${esc(p.brand)}</td><td class="tiny num">${esc(p.heater === "gas-tank" ? "gas tank" : p.heater === "electric-tank" ? "electric tank" : p.heater === "tankless" ? "tankless" : p.heater === "heat-pump" ? "heat pump" : "existing")}</td><td>${badge(p.tier, p.tier === "Premium" ? "tiger" : "muted")}</td><td class="r num">${money(p.rate)}</td></tr>`).join("")}
        </tbody></table></div>
        <div class="note mt12">Prices are the installed price per fixture before GST: PEX-A or copper supply pipe, ABS or PVC drain and vent, stops and braided supplies, the water heater with its pan, TPR valve, expansion tank and venting, the permit and the inspection. A 2,000 sq ft house is about thirteen fixtures, so the top line of a quote is roughly thirteen times the rate above.</div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>The jobs, and what each one costs</h3><div class="right">${badge("Six scopes", "ok")}</div></div>
        <div class="col gap10 mt14">
          ${PLUMB_SYSTEMS.map((x) => `<div class="hb-brand">
            <div class="between wrap" style="gap:8px">
              <div><div style="font-weight:650">${esc(x.name)}</div><div class="tiny dim">${esc(x.best)}</div></div>
              <div class="num" style="font-weight:650">${esc(x.range)}</div>
            </div>
            <div class="tiny muted mt8">${esc(x.note)}</div>
          </div>`).join("")}
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Pipe, water heaters and the brands that hold up</h3><div class="right">${badge("Alberta parts", "warn")}</div></div>
        <p class="small muted">Ranked on parts availability in the province, how the tank survives city water, and what a homeowner pays over twelve years rather than on the day.</p>
        <div class="col gap10 mt14">
          ${PLUMB_HEATER_BRANDS.map((b) => `<div class="hb-brand">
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
            ${PLUMB_QUALITY.map((q) => `<div><div class="between"><span style="font-weight:600">${esc(q.factor)}</span>${badge(q.weight, q.weight === "Highest" ? "tiger" : "muted")}</div><div class="tiny muted">${esc(q.detail)}</div></div>`).join("")}
          </div>
        </div>
        <div class="card">
          <div class="card-head"><h3>The numbers behind a fixture</h3></div>
          <div class="receipt">
            ${PLUMB_FACTS.map((f) => `<div class="kv"><span class="k">${esc(f.k)}</span><span class="v">${esc(f.v)}</span></div>`).join("")}
          </div>
          <div class="note mt12">A 2,000 sq ft Alberta house is about thirteen fixtures: kitchen sink, laundry standpipe, three water closets, three lavatories, a tub and a shower valve, plus two hose bibs. The fixture count is what the crew is paid on and what the quote is built from.</div>
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Scope of work \u2014 start to finish</h3><div class="right">${badge("10 steps", "ok")}</div></div>
        <p class="small muted">From the fixture count to the handover, this is the sequence the crew works to and what the homeowner is handed at the end.</p>
        <div class="col gap10 mt14">
          ${PLUMB_STEPS.map((x) => `<div class="rhino-brand"><div class="flex gap10" style="align-items:flex-start"><span class="rhino-rank">${x.n}</span><div><div style="font-weight:650">${esc(x.t)}</div><div class="tiny muted mt6">${esc(x.d)}</div></div></div></div>`).join("")}
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("hammer")}Fixtures, rough-in and what goes in</h3><div class="right">${badge("NPC 2020", "viking")}</div></div>
        <p class="small muted">The fixture is the trade's unit of work. Each one carries a drain size, a vent, a trap and a supply, and each one is inspected before the wall closes.</p>
        <div class="tbl-wrap mt12"><table class="tbl"><thead><tr><th>Fixture</th><th>Rough-in</th><th>What to know</th><th class="r">Typical</th></tr></thead><tbody>
          ${FIXTURE_GUIDE.map((d) => `<tr><td><div style="font-weight:600">${esc(d.fixture)}</div></td><td class="tiny dim">${esc(d.rough)}</td><td class="tiny muted">${esc(d.note)}</td><td class="r num tiny">${esc(d.cost)}</td></tr>`).join("")}
        </tbody></table></div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Pipe and drain material, and where each belongs</h3><div class="right">${badge("What we install", "muted")}</div></div>
        <div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>Material</th><th>Where it belongs</th><th>What to know</th><th class="r">Typical</th></tr></thead><tbody>
          ${PIPE_GUIDE.map((d) => `<tr><td><div style="font-weight:600">${esc(d.name)}</div></td><td class="tiny dim">${esc(d.where)}</td><td class="tiny muted">${esc(d.note)}</td><td class="r num tiny">${esc(d.cost)}</td></tr>`).join("")}
        </tbody></table></div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Alberta rules that protect the homeowner</h3><div class="right">${badge("Plumbing Code \xB7 Safety Codes Act", "warn")}</div></div>
        <div class="grid g2" style="gap:14px">
          ${PLUMB_RULES.map((r) => `<div><div style="font-weight:650">${esc(r.title)}</div><div class="tiny muted mt4">${esc(r.body)}</div></div>`).join("")}
        </div>
      </div>

      <div class="grid g2 mt18">
        <div class="card">
          <div class="card-head"><h3>Alberta installed prices</h3><div class="right">${badge("2026", "muted")}</div></div>
          <div class="tbl-wrap"><table class="tbl">
            <thead><tr><th>Item</th><th class="r">Low</th><th class="r">High</th><th>Unit</th></tr></thead>
            <tbody>${PLUMB_COSTS.map((c) => `<tr><td class="small">${esc(c.item)}</td><td class="r num">${money(c.low)}</td><td class="r num">${money(c.high)}</td><td class="tiny dim">${esc(c.unit)}</td></tr>`).join("")}</tbody>
          </table></div>
          <div class="note mt14">Reference ranges before GST for a straightforward residential job. A sewer replacement with excavation, a suite, a boiler or a well system moves the number, and gas fitting permits are separate.</div>
        </div>
        <div class="card">
          <div class="card-head"><h3>Installed price and crew labour, per fixture</h3><div class="right">${badge("City by city", "viking")}</div></div>
          <div class="tbl-wrap"><table class="tbl compact">
            <thead><tr><th>City</th><th class="r">Repipe</th><th class="r">Copper</th><th class="r">Tankless</th><th class="r">Labour</th></tr></thead>
            <tbody>${plumbingCityTable().map((r) => `<tr><td class="small"><div style="font-weight:560">${esc(r.city)}</div><div class="tiny dim">${esc(r.note)}</div></td><td class="r num">${money(r.standard)}</td><td class="r num">${money(r.premium)}</td><td class="r num">${money(r.tankless)}</td><td class="r num">${money(r.labour)}</td></tr>`).join("")}</tbody>
          </table></div>
          <div class="note mt14">The auction opens at the crew labour rate per fixture \u2014 ${money(plumbingLabourRate("Calgary"))} in Calgary \u2014 with the reserve set below the opening price. The pipe, fittings, water heater and permit are in the material takeoff; the labour is what roughs in, sets, tests and closes the inspection.</div>
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Plumbing companies in Alberta</h3><div class="right">${badge("Province-wide", "viking")}</div></div>
        <p class="small muted">Who runs residential plumbing in Alberta in 2026, where they work and what they are known for.</p>
        <div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>Company</th><th>Base</th><th>Covers</th><th>Known for</th></tr></thead><tbody>
          ${ALBERTA_PLUMBING_COMPANIES.map((c) => `<tr><td><b>${esc(c.name)}</b></td><td class="tiny">${esc(c.city)}</td><td class="tiny dim">${esc(c.covers)}</td><td class="tiny muted">${esc(c.note)}</td></tr>`).join("")}
        </tbody></table></div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Straight answers</h3><div class="right">${badge("FAQ", "muted")}</div></div>
        <div class="col gap8">
          ${PLUMB_FAQ.map((f) => `<details><summary style="cursor:pointer;font-weight:600">${esc(f.q)}</summary><div class="tiny muted mt6">${esc(f.a)}</div></details>`).join("")}
        </div>
      </div>

      <div class="note mt18">${icon("lock")} Plumbing jobs are written into the same work order list as every other trade \u2014 pick Plumbing when sales enters the job. They are priced per fixture installed, bid by contractors under the posted crew rate, five to a job, and the sold price never shows to a contractor.</div>
    `
    };
  }

