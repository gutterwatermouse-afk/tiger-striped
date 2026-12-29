  // files/js/views/windows.js
  var windowsJobs = () => get().roofing.workOrders.filter((w) => w.trade === "windows");
  var kindOf5 = (w) => {
    const p = WINDOWS_PRODUCTS.find((x) => x.label === w.product);
    if (!p) return "opening";
    return p.kind === "door" ? "entry door" : p.kind === "patio" ? "patio door" : p.kind === "bay" ? "bay or bow" : `${p.tier.toLowerCase()} window`;
  };
  var jobRow11 = (w) => `<a class="card hvac-job" href="#/job/${w.id}" style="text-decoration:none;color:inherit;display:block">
  <div class="between">
    <div class="flex gap8" style="align-items:center">${badge("Windows", "ok")}<span class="tiny dim">${esc(w.id)}</span></div>
    <span class="tiny dim">${esc(w.city)}, AB</span>
  </div>
  <div style="font-weight:650;margin-top:8px">${esc(w.address)}</div>
  <div class="tiny muted">${esc(w.product)}</div>
  <div class="between mt10">
    <span class="tiny dim">${numFmt(w.bundles)} openings \xB7 ${esc(kindOf5(w))}</span>
    <span class="tiny" style="font-weight:600">${money(w.auction.listedPerBundle)} / opening</span>
  </div>
</a>`;
  function index14() {
    const s2 = get();
    const jobs = windowsJobs();
    const live2 = jobs.filter((w) => auctionOpen(w.auction));
    const openings = jobs.reduce((n4, w) => n4 + (Number(w.bundles) || 0), 0);
    const canCreate = s2.role === "sales" || s2.role === "admin";
    const guest = isSignedOut(s2);
    const calgary = windowsCityTable().find((c) => c.city === "Calgary");
    const all = s2.roofing.workOrders || [];
    const counts = {
      roofing: all.filter((w) => !w.trade || w.trade === "roofing").length,
      windows: jobs.length,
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
      title: "Windows & doors",
      eyebrow: "Windows & doors",
      html: `
      ${tradePortalNav("windows", counts)}
      <div class="hb-head">
        <div class="hb-mark">${icon("home")}</div>
        <div>
          <div class="tiny" style="letter-spacing:.14em;text-transform:uppercase;color:var(--viking)">Tiger Striped</div>
          <h1>The twelfth trade: the opening that decides the envelope</h1>
          <div class="lede">Windows and doors are sold, measured and bid by the opening \u2014 a window, a patio slider or an entry door is one unit. The installed price carries the rated unit, exterior capping, interior casing, sill pan and flashing, foam, sealant, shims, screens and the old unit out; a permit allowance is added only where the opening, egress or envelope changes. Alberta runs $640\u2013$2,250 a window and $1,850\u2013$2,900 a door in 2026, and a whole house of 12\u201316 openings is $6,500\u2013$20,000. Contractors bid under the posted crew rate per opening, five to a job, and the sold price never shows to a contractor.</div>
        </div>
      </div>

      <div class="btn-row mt16">
        ${canCreate ? `<button class="btn primary" data-action="new-trade-job" data-id="windows">${icon("plus")}New window work order</button>` : `<a class="btn primary" href="${guest ? "#/contractor-apply" : "#/auction-portal"}">${icon("gavel")}${guest ? "Become a partner to bid" : "Bid on window jobs"}</a>`}
        <a class="btn ghost" href="#/quote">${icon("send")}Request a quote</a>
        ${guest ? "" : `<a class="btn ghost" href="#/auction-portal">${icon("gavel")}Auction portal</a>`}
        <a class="btn ghost" href="#/contractor-apply">${icon("check")}Contractors: apply to join</a>
      </div>

      <div class="grid g4 mt18">
        ${stat({ k: "Window & door jobs", v: String(jobs.length), s: `${numFmt(openings)} openings on the board`, tone: "accent" })}
        ${stat({ k: "Bidding now", v: String(live2.length), s: "Open to contractors" })}
        ${stat({ k: "Calgary installed", v: `${money(calgary.value)}/opening`, s: "Vinyl, double-pane retrofit" })}
        ${stat({ k: "Crew rate", v: `${money(calgary.labour)}/opening`, s: "Calgary \xB7 reserve set below opening" })}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("home")}Windows and doors jobs</h3><div class="right">${badge(`${jobs.length} on file`, "muted")}</div></div>
        ${guest ? `<div class="note">Job boards, customer addresses and live bid prices are for signed-in partners. <a href="#/contractor-apply">Become a partner</a> to see the work on the board.</div>` : jobs.length ? `<div class="grid g2">${jobs.map(jobRow11).join("")}</div>` : `<div class="note">No window or door work orders yet. Sales can create one under <a href="#/work-orders">Work orders</a> by choosing Windows &amp; doors as the trade.</div>`}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Every line, and what it costs installed</h3><div class="right">${badge("Alberta 2026", "viking")}</div></div>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Line</th><th>Brand</th><th>Tier</th><th class="r">Installed / opening</th><th class="r">Crew / opening</th></tr></thead><tbody>
          ${WINDOWS_PRODUCTS.map((p) => `<tr><td><b>${esc(p.label)}</b></td><td class="tiny">${esc(p.brand)}</td><td>${badge(p.tier, p.tier === "Premium" ? "tiger" : p.tier === "Builder" ? "muted" : "ok")}</td><td class="r num">${money(p.rate)}</td><td class="r num">${money(p.labour)}</td></tr>`).join("")}
        </tbody></table></div>
        <div class="note mt12">Prices are installed per opening before GST: the unit, exterior aluminum capping, interior casing and jamb extension, sill pan and flashing tape, low-expansion foam, sealant, shims and fasteners, screens and hardware, the old unit removed and the permit allowance where the opening changes. Triple-pane glass adds 15\u201325% over double-pane, and full-frame instead of retrofit adds another 15\u201325%.</div>
      </div>

      <div class="grid g2 mt18">
        <div class="card">
          <div class="card-head"><h3>The opening types a house actually has</h3><div class="right">${badge("Eight scopes", "ok")}</div></div>
          <div class="col gap10">
            ${WINDOWS_TYPES.map((x) => `<div class="hb-brand">
              <div class="between wrap" style="gap:8px">
                <div><div style="font-weight:650">${esc(x.name)}</div><div class="tiny dim">${esc(x.best)}</div></div>
                <div class="num" style="font-weight:650">${esc(x.range)}</div>
              </div>
              <div class="tiny muted mt8">${esc(x.note)}</div>
            </div>`).join("")}
          </div>
        </div>
        <div class="card">
          <div class="card-head"><h3>Glazing: where the energy is</h3><div class="right">${badge("ENERGY STAR", "viking")}</div></div>
          <div class="col gap10">
            ${WINDOWS_GLASS.map((g) => `<div><div class="between"><span style="font-weight:650">${esc(g.pack)}</span>${badge(g.er, g.er === "Highest" || g.er === "High" ? "tiger" : g.er === "Lowest" ? "muted" : "ok")}</div><div class="tiny muted mt4">${esc(g.note)}</div></div>`).join("")}
          </div>
          <div class="note mt12">The label on the unit states the NAFS performance class and the energy rating. Two quotes for \u201Ctriple-pane\u201D can be different products; compare the glass package and the warranty, not just the pane count.</div>
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Measuring an opening, the way the order is built</h3><div class="right">${badge("8 checks", "warn")}</div></div>
        <p class="small muted">A window is measured three times in each direction, and the smallest number is the one that gets ordered. These are the checks the sales visit records before anything is fabricated.</p>
        <div class="col gap10 mt14">
          ${WINDOWS_MEASURE.map((m, i) => `<div class="rhino-brand"><div class="flex gap10" style="align-items:flex-start"><span class="rhino-rank">${i + 1}</span><div><div style="font-weight:650">${esc(m.step)}</div><div class="tiny muted mt6">${esc(m.detail)}</div></div></div></div>`).join("")}
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("hammer")}Every material in an opening</h3><div class="right">${badge("Unit \xB7 flashing \xB7 trim", "viking")}</div></div>
        <p class="small muted">What each part does on the job, and the one thing that has to be right with it.</p>
        <div class="tbl-wrap mt12"><table class="tbl"><thead><tr><th>Material</th><th>What it does</th><th>What to know</th></tr></thead><tbody>
          ${WINDOWS_MATERIALS_GUIDE.map((d) => `<tr><td><div style="font-weight:600">${esc(d.part)}</div></td><td class="tiny dim">${esc(d.job)}</td><td class="tiny muted">${esc(d.note)}</td></tr>`).join("")}
        </tbody></table></div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Scope of work \u2014 start to finish</h3><div class="right">${badge("10 steps", "ok")}</div></div>
        <p class="small muted">From the measurement to the warranty handover, this is the sequence the crew works to and what the homeowner gets at the end.</p>
        <div class="col gap10 mt14">
          ${WINDOWS_STEPS.map((x) => `<div class="rhino-brand"><div class="flex gap10" style="align-items:flex-start"><span class="rhino-rank">${x.n}</span><div><div style="font-weight:650">${esc(x.t)}</div><div class="tiny muted mt6">${esc(x.d)}</div></div></div></div>`).join("")}
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Alberta rules that protect the homeowner</h3><div class="right">${badge("NBC 2023 \xB7 NAFS", "warn")}</div></div>
        <div class="grid g2" style="gap:14px">
          ${WINDOWS_RULES.map((r) => `<div><div style="font-weight:650">${esc(r.title)}</div><div class="tiny muted mt4">${esc(r.body)}</div></div>`).join("")}
        </div>
      </div>

      <div class="grid g2 mt18">
        <div class="card">
          <div class="card-head"><h3>Alberta installed prices</h3><div class="right">${badge("2026", "muted")}</div></div>
          <div class="tbl-wrap"><table class="tbl">
            <thead><tr><th>Item</th><th class="r">Low</th><th class="r">High</th><th>Unit</th></tr></thead>
            <tbody>${WINDOWS_COSTS.map((c) => `<tr><td class="small">${esc(c.item)}</td><td class="r num">${money(c.low)}</td><td class="r num">${money(c.high)}</td><td class="tiny dim">${esc(c.unit)}</td></tr>`).join("")}</tbody>
          </table></div>
          <div class="note mt14">Reference ranges before GST for residential replacement, current to the Alberta market in 2026. Scaffold work, second-storey access, custom shapes and heritage trim move the number up.</div>
        </div>
        <div class="card">
          <div class="card-head"><h3>Installed price and crew labour, per opening</h3><div class="right">${badge("City by city", "viking")}</div></div>
          <div class="tbl-wrap"><table class="tbl compact">
            <thead><tr><th>City</th><th class="r">Builder</th><th class="r">Standard</th><th class="r">Premium</th><th class="r">Door</th><th class="r">Labour</th></tr></thead>
            <tbody>${windowsCityTable().map((r) => `<tr><td class="small"><div style="font-weight:560">${esc(r.city)}</div><div class="tiny dim">${esc(r.note)}</div></td><td class="r num">${money(r.value)}</td><td class="r num">${money(r.standard)}</td><td class="r num">${money(r.premium)}</td><td class="r num">${money(r.door)}</td><td class="r num">${money(r.labour)}</td></tr>`).join("")}</tbody>
          </table></div>
          <div class="note mt14">The auction opens at the crew labour rate per opening \u2014 ${money(windowsLabourRate("Calgary", WINDOWS_PRODUCTS[1].label))} in Calgary \u2014 with the reserve set below the opening price. The unit, capping, casing, flashing, foam, sealant and disposal are in the material takeoff; the labour is what sets, shims, flashes, caps, cases, seals and tests each opening.</div>
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Window and door lines in Alberta, ranked</h3><div class="right">${badge("Alberta supply", "warn")}</div></div>
        <p class="small muted">Ranked on what an Alberta supplier stocks, how the unit behaves through -35 \xB0C and a chinook, and what it costs the homeowner over the life of the opening rather than on the day.</p>
        <div class="col gap10 mt14">
          ${WINDOWS_BRANDS.map((b) => `<div class="hb-brand">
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
            ${WINDOWS_QUALITY.map((q) => `<div><div class="between"><span style="font-weight:600">${esc(q.factor)}</span>${badge(q.weight, q.weight === "Highest" ? "tiger" : "muted")}</div><div class="tiny muted">${esc(q.detail)}</div></div>`).join("")}
          </div>
        </div>
        <div class="card">
          <div class="card-head"><h3>The numbers behind an opening</h3></div>
          <div class="receipt">
            ${WINDOWS_FACTS.map((f) => `<div class="kv"><span class="k">${esc(f.k)}</span><span class="v">${esc(f.v)}</span></div>`).join("")}
          </div>
          <div class="note mt12">A 12-opening house is about 215 sq ft of frame and glass, roughly half a tonne of product, and two to four days of installation once the units are on site.</div>
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Window and door companies in Alberta</h3><div class="right">${badge("Province-wide", "viking")}</div></div>
        <p class="small muted">Who builds and supplies windows and doors in Alberta in 2026, where they work and what they are known for.</p>
        <div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>Company</th><th>Base</th><th>Covers</th><th>Known for</th></tr></thead><tbody>
          ${ALBERTA_WINDOW_COMPANIES.map((c) => `<tr><td><b>${esc(c.name)}</b></td><td class="tiny">${esc(c.city)}</td><td class="tiny dim">${esc(c.covers)}</td><td class="tiny muted">${esc(c.note)}</td></tr>`).join("")}
        </tbody></table></div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Straight answers</h3><div class="right">${badge("FAQ", "muted")}</div></div>
        <div class="col gap8">
          ${WINDOWS_FAQ.map((f) => `<details><summary style="cursor:pointer;font-weight:600">${esc(f.q)}</summary><div class="tiny muted mt6">${esc(f.a)}</div></details>`).join("")}
        </div>
      </div>

      <div class="note mt18">${icon("lock")} Window and door jobs are written into the same work order list as every other trade \u2014 pick Windows &amp; doors when sales enters the job. They are measured by the opening, bid by contractors under the posted crew rate, five to a job, and the sold price never shows to a contractor.</div>
    `
    };
  }

