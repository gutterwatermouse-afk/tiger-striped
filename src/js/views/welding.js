  // files/js/views/welding.js
  var weldingJobs = () => get().roofing.workOrders.filter((w) => w.trade === "welding");
  var weldingInchesOf = (w) => Math.max(0, Number(w?.weldInches ?? w?.areaSqft) || 0);
  var kindOf4 = (w) => {
    const p = WELDING_PRODUCTS.find((x) => x.label === w.product);
    return p ? { structural: "structural", pipe: "pressure pipe", aluminum: "aluminum", stainless: "stainless", repair: "field repair", ornamental: "ornamental", erection: "erection", custom: "custom fab" }[p.kind] || "welded" : "welded";
  };
  var jobRow10 = (w) => `<a class="card hvac-job" href="#/job/${w.id}" style="text-decoration:none;color:inherit;display:block">
  <div class="between">
    <div class="flex gap8" style="align-items:center">${badge("Welding", "ok")}<span class="tiny dim">${esc(w.id)}</span></div>
    <span class="tiny dim">${esc(w.city)}, AB</span>
  </div>
  <div style="font-weight:650;margin-top:8px">${esc(w.address)}</div>
  <div class="tiny muted">${esc(w.product)}</div>
  <div class="between mt10">
    <span class="tiny dim">${numFmt(weldingInchesOf(w))} in of weld \xB7 ${esc(kindOf4(w))}</span>
    <span class="tiny" style="font-weight:600">${money(w.auction.listedPerBundle)} / weld in</span>
  </div>
</a>`;
  function index13() {
    const s2 = get();
    const jobs = weldingJobs();
    const live2 = jobs.filter((w) => auctionOpen(w.auction));
    const inches = jobs.reduce((n4, w) => n4 + weldingInchesOf(w), 0);
    const canCreate = s2.role === "sales" || s2.role === "admin";
    const guest = isSignedOut(s2);
    const calgary = weldingCityTable().find((c) => c.city === "Calgary");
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
      welding: jobs.length
    };
    return {
      title: "Welding",
      eyebrow: "Welding & fabrication",
      html: `
      ${tradePortalNav("welding", counts)}
      <div class="hb-head">
        <div class="hb-mark">${icon("target")}</div>
        <div>
          <div class="tiny" style="letter-spacing:.14em;text-transform:uppercase;color:var(--viking)">Tiger Striped</div>
          <h1>Two pieces of metal, one continuous piece</h1>
          <div class="lede">The eleventh trade, and the one that holds every other trade's steel together. Welding is measured in inches of finished weld \u2014 every fillet, groove, root and repair counted from the drawings \u2014 and priced per inch by process and material. The steel or pipe, the filler metal, the shielding gas, the discs, the CWB qualification, the NDT where the code asks for it, the machine, the truck and the paint all ride inside that number. Contractors bid under the posted crew rate per inch, five to a job, and the sold price never shows to a contractor.</div>
        </div>
      </div>

      <div class="btn-row mt16">
        ${canCreate ? `<button class="btn primary" data-action="new-trade-job" data-id="welding">${icon("plus")}New welding work order</button>` : `<a class="btn primary" href="${guest ? "#/contractor-apply" : "#/auction-portal"}">${icon("gavel")}${guest ? "Become a partner to bid" : "Bid on welding jobs"}</a>`}
        <a class="btn ghost" href="#/quote">${icon("send")}Request a quote</a>
        ${guest ? "" : `<a class="btn ghost" href="#/auction-portal">${icon("gavel")}Auction portal</a>`}
        <a class="btn ghost" href="#/contractor-apply">${icon("check")}Contractors: apply to join</a>
      </div>

      <div class="grid g4 mt18">
        ${stat({ k: "Welding jobs", v: String(jobs.length), s: `${numFmt(inches)} weld inches on the board`, tone: "accent" })}
        ${stat({ k: "Bidding now", v: String(live2.length), s: "Open to contractors" })}
        ${stat({ k: "Calgary installed", v: `${money(calgary.value)}/in`, s: "Structural steel, SMAW/FCAW, CWB" })}
        ${stat({ k: "Crew rate", v: `${money(calgary.labour)}/in`, s: "Calgary \xB7 reserve set below opening" })}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("target")}Welding and fabrication jobs</h3><div class="right">${badge(`${jobs.length} on file`, "muted")}</div></div>
        ${guest ? `<div class="note">Job boards, customer addresses and live bid prices are for signed-in partners. <a href="#/contractor-apply">Become a partner</a> to see the work on the board.</div>` : jobs.length ? `<div class="grid g2">${jobs.map(jobRow10).join("")}</div>` : `<div class="note">No welding work orders yet. Sales can create one under <a href="#/work-orders">Work orders</a> by choosing Welding as the trade.</div>`}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Processes, materials and what each one costs</h3><div class="right">${badge("Per weld inch", "viking")}</div></div>
        <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Scope</th><th>Code / material</th><th>Line</th><th class="r">Installed / weld in</th></tr></thead><tbody>
          ${WELDING_PRODUCTS.map((p) => `<tr><td><b>${esc(p.label)}</b></td><td class="tiny">${esc(p.brand)}</td><td>${badge(p.tier, p.tier === "Premium" ? "tiger" : p.tier === "Value" ? "muted" : "ok")}</td><td class="r num">${money(p.rate)}</td></tr>`).join("")}
        </tbody></table></div>
        <div class="note mt12">Prices are the installed price per inch of finished weld before GST: the steel or pipe, filler metal, shielding gas, tungsten, discs, personal protective equipment, the CWB qualification test on certified work, NDT on pressure and sanitary joints, machine time, mobilisation and one coat of primer. A structural package of 2,000 inches of weld is roughly three weeks of shop work for one welder, so a quote runs into five figures.</div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>The six processes, and when each one is the right answer</h3><div class="right">${badge("Six processes", "warn")}</div></div>
        <p class="small muted">The process is chosen by the material, the position, the code and the wind \u2014 not by what the welder finds easiest.</p>
        <div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>Process</th><th>Where it is used</th><th>Filler</th><th>What to know</th></tr></thead><tbody>
          ${WELD_PROCESSES.map((p) => `<tr><td><div style="font-weight:600">${esc(p.name)}</div><div class="tiny dim">${esc(p.short)}</div></td><td class="tiny dim">${esc(p.used)}</td><td class="tiny">${esc(p.filler)}</td><td class="tiny muted">${esc(p.note)}</td></tr>`).join("")}
        </tbody></table></div>
      </div>

      <div class="grid g2 mt18">
        <div class="card">
          <div class="card-head"><h3>Positions, and why they change the price</h3><div class="right">${badge("1F to 6G", "muted")}</div></div>
          <div class="col gap10">
            ${WELD_POSITIONS.map((p) => `<div><div class="between"><span style="font-weight:650">${esc(p.name)}</span>${badge(p.code, p.code === "6G" ? "tiger" : "muted")}</div><div class="tiny muted mt4">${esc(p.what)}</div><div class="tiny dim mt4">${esc(p.note)}</div></div>`).join("")}
          </div>
        </div>
        <div class="card">
          <div class="card-head"><h3>How the trade is judged</h3></div>
          <div class="col gap10">
            ${WELD_QUALITY.map((q) => `<div><div class="between"><span style="font-weight:600">${esc(q.factor)}</span>${badge(q.weight, q.weight === "Highest" ? "tiger" : "muted")}</div><div class="tiny muted">${esc(q.detail)}</div></div>`).join("")}
          </div>
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Machine and filler brands, ranked</h3><div class="right">${badge("Alberta supply", "warn")}</div></div>
        <p class="small muted">Ranked on what an Alberta shop or rig actually buys, how the arc behaves on the work that pays, and what the machine or consumable costs the job over a year rather than on the day.</p>
        <div class="col gap10 mt14">
          ${WELD_BRANDS.map((b) => `<div class="hb-brand">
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

      <div class="card mt18">
        <div class="card-head"><h3>Scope of work \u2014 start to finish</h3><div class="right">${badge("10 steps", "ok")}</div></div>
        <p class="small muted">From the drawing to the certification package, this is the sequence the crew works to and what the customer actually receives.</p>
        <div class="col gap10 mt14">
          ${WELD_STEPS.map((x) => `<div class="rhino-brand"><div class="flex gap10" style="align-items:flex-start"><span class="rhino-rank">${x.n}</span><div><div style="font-weight:650">${esc(x.t)}</div><div class="tiny muted mt6">${esc(x.d)}</div></div></div></div>`).join("")}
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("hammer")}Every material in a welding job</h3><div class="right">${badge("Steel \xB7 filler \xB7 gas", "viking")}</div></div>
        <p class="small muted">What each material does, and the one thing a welder has to get right with it.</p>
        <div class="tbl-wrap mt12"><table class="tbl"><thead><tr><th>Material</th><th>What it does</th><th>What to know</th></tr></thead><tbody>
          ${WELD_MATERIALS_GUIDE.map((d) => `<tr><td><div style="font-weight:600">${esc(d.part)}</div></td><td class="tiny dim">${esc(d.job)}</td><td class="tiny muted">${esc(d.note)}</td></tr>`).join("")}
        </tbody></table></div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>How metal gets joined</h3><div class="right">${badge("The trade skill", "muted")}</div></div>
        <div class="tbl-wrap mt12"><table class="tbl"><thead><tr><th>Joint</th><th>Where it belongs</th><th>What to know</th><th>Code</th></tr></thead><tbody>
          ${WELD_JOINTS.map((d) => `<tr><td><div style="font-weight:600">${esc(d.name)}</div></td><td class="tiny dim">${esc(d.where)}</td><td class="tiny muted">${esc(d.note)}</td><td class="tiny dim">${esc(d.code)}</td></tr>`).join("")}
        </tbody></table></div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>The rulebook a welder works inside</h3><div class="right">${badge("CSA W59 \xB7 W47.1 \xB7 ASME IX \xB7 ABSA", "warn")}</div></div>
        <div class="grid g2" style="gap:14px">
          ${WELDING_RULES.map((r) => `<div><div style="font-weight:650">${esc(r.title)}</div><div class="tiny muted mt4">${esc(r.body)}</div></div>`).join("")}
        </div>
      </div>

      <div class="grid g2 mt18">
        <div class="card">
          <div class="card-head"><h3>Alberta welding prices</h3><div class="right">${badge("2026", "muted")}</div></div>
          <div class="tbl-wrap"><table class="tbl">
            <thead><tr><th>Item</th><th class="r">Low</th><th class="r">High</th><th>Unit</th></tr></thead>
            <tbody>${WELDING_COSTS.map((c) => `<tr><td class="small">${esc(c.item)}</td><td class="r num">${money(c.low)}</td><td class="r num">${money(c.high)}</td><td class="tiny dim">${esc(c.unit)}</td></tr>`).join("")}</tbody>
          </table></div>
          <div class="note mt14">Reference ranges before GST for Alberta shop and field work in 2026. Pressure work, a 6G pipe joint, an engineered 350W assembly, winter field conditions and after-hours calls all move the number up.</div>
        </div>
        <div class="card">
          <div class="card-head"><h3>Installed price and crew labour, per weld inch</h3><div class="right">${badge("City by city", "viking")}</div></div>
          <div class="tbl-wrap"><table class="tbl compact">
            <thead><tr><th>City</th><th class="r">Structural</th><th class="r">Pipe</th><th class="r">Aluminum</th><th class="r">Stainless</th><th class="r">Labour</th></tr></thead>
            <tbody>${weldingCityTable().map((r) => `<tr><td class="small"><div style="font-weight:560">${esc(r.city)}</div><div class="tiny dim">${esc(r.note)}</div></td><td class="r num">${money(r.value)}</td><td class="r num">${money(r.pipe)}</td><td class="r num">${money(r.alu)}</td><td class="r num">${money(r.stainless)}</td><td class="r num">${money(r.labour)}</td></tr>`).join("")}</tbody>
          </table></div>
          <div class="note mt14">The auction opens at the crew labour rate per inch of weld \u2014 ${money(weldingLabourRate("Calgary", WELDING_PRODUCTS[0].label))} in Calgary for structural steel \u2014 with the reserve set below the opening price. The steel, filler, gas, certification and machine time are in the material takeoff; the labour is what cuts, fits, welds, grinds, tests and certifies.</div>
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Welding shops in Alberta</h3><div class="right">${badge("Province-wide", "viking")}</div></div>
        <p class="small muted">Who fabricates and welds in Alberta in 2026, where they work and what they are known for.</p>
        <div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>Company</th><th>Base</th><th>Covers</th><th>Known for</th></tr></thead><tbody>
          ${ALBERTA_WELDING_COMPANIES.map((c) => `<tr><td><b>${esc(c.name)}</b></td><td class="tiny">${esc(c.city)}</td><td class="tiny dim">${esc(c.covers)}</td><td class="tiny muted">${esc(c.note)}</td></tr>`).join("")}
        </tbody></table></div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>The numbers behind a weld</h3></div>
        <div class="receipt">
          ${WELD_FACTS.map((f) => `<div class="kv"><span class="k">${esc(f.k)}</span><span class="v">${esc(f.v)}</span></div>`).join("")}
        </div>
        <div class="note mt12">Alberta's welder apprenticeship is three 12-month periods: 1,560 hours on the job and 8 weeks of classroom each, for 4,680 hours and 720 classroom hours before the journeyperson certificate. The Red Seal endorsement, the CWB qualification and the ABSA pressure registration are three separate things layered on top.</div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Straight answers</h3><div class="right">${badge("FAQ", "muted")}</div></div>
        <div class="col gap8">
          ${WELD_FAQ.map((f) => `<details><summary style="cursor:pointer;font-weight:600">${esc(f.q)}</summary><div class="tiny muted mt6">${esc(f.a)}</div></details>`).join("")}
        </div>
      </div>

      <div class="note mt18">${icon("lock")} Welding jobs are written into the same work order list as every other trade \u2014 pick Welding when sales enters the job. They are priced per inch of finished weld, bid by contractors under the posted crew rate, five to a job, and the sold price never shows to a contractor.</div>
    `
    };
  }

