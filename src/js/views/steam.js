  // files/js/views/steam.js
  var steamJobs = () => get().roofing.workOrders.filter((w) => w.trade === "steam");
  var kindOf = (w) => {
    const p = STEAM_PRODUCTS.find((x) => x.label === w.product);
    return p ? p.kind === "infloor" ? "in-floor" : p.kind === "radiator" ? "radiators" : p.kind === "combi" ? "combi" : p.kind === "steam" ? "steam" : p.kind === "snowmelt" ? "snow-melt" : p.kind === "glycol" ? "glycol loop" : p.kind === "swap" ? "boiler swap" : "process" : "hydronic";
  };
  var jobRow7 = (w) => `<a class="card hvac-job" href="#/job/${w.id}" style="text-decoration:none;color:inherit;display:block">
  <div class="between">
    <div class="flex gap8" style="align-items:center">${badge("Steamfitting", "viking")}<span class="tiny dim">${esc(w.id)}</span></div>
    <span class="tiny dim">${esc(w.city)}, AB</span>
  </div>
  <div style="font-weight:650;margin-top:8px">${esc(w.address)}</div>
  <div class="tiny muted">${esc(w.product)}</div>
  <div class="between mt10">
    <span class="tiny dim">${numFmt(w.bundles)} zones \xB7 ${numFmt(w.areaSqft)} sq ft \xB7 ${esc(kindOf(w))}</span>
    <span class="tiny" style="font-weight:600">${money(w.auction.listedPerBundle)} / zone</span>
  </div>
</a>`;
  function index10() {
    const s2 = get();
    const jobs = steamJobs();
    const live2 = jobs.filter((w) => auctionOpen(w.auction));
    const zones = jobs.reduce((n4, w) => n4 + (Number(w.bundles) || 0), 0);
    const canCreate = s2.role === "sales" || s2.role === "admin";
    const guest = isSignedOut(s2);
    const calgary = steamCityTable().find((c) => c.city === "Calgary");
    const all = s2.roofing.workOrders || [];
    const counts = {
      roofing: all.filter((w) => !w.trade || w.trade === "roofing").length,
      rhino: all.filter((w) => w.trade === "siding").length,
      honeybadger: all.filter((w) => w.trade === "stone").length,
      solar: all.filter((w) => w.trade === "solar").length,
      hvac: all.filter((w) => w.trade === "hvac").length,
      electrical: all.filter((w) => w.trade === "electrical").length,
      plumbing: all.filter((w) => w.trade === "plumbing").length,
      steam: all.filter((w) => w.trade === "steam").length
    };
    return {
      title: "Steamfitting",
      eyebrow: "Steamfitting & pipefitting",
      html: `
      ${tradePortalNav("steam", counts)}
      <div class="hb-head">
        <div class="hb-mark">${icon("settings")}</div>
        <div>
          <div class="tiny" style="letter-spacing:.14em;text-transform:uppercase;color:var(--viking)">Tiger Striped</div>
          <h1>Every joint, tested and signed off</h1>
          <div class="lede">The eighth trade, and the one that carries the boiler. A hydronic system is measured in zones \u2014 one thermostat and one circulating loop each, about one zone per 750 sq ft plus the boiler zone, so a 2,000 sq ft house is four \u2014 and priced per zone installed. The condensing boiler, the loops, the manifold, the circulators, the expansion and air separation, the controls, the venting, the gas piping, the ABSA registration and the mechanical permit are all inside that number. Contractors bid under the posted crew rate, five to a job, and the sold price never shows to a contractor.</div>
        </div>
      </div>

      <div class="btn-row mt16">
        ${canCreate ? `<button class="btn primary" data-action="new-trade-job" data-id="steam">${icon("plus")}New steamfitting work order</button>` : `<a class="btn primary" href="${guest ? "#/contractor-apply" : "#/auction-portal"}">${icon("gavel")}${guest ? "Become a partner to bid" : "Bid on hydronic jobs"}</a>`}
        <a class="btn ghost" href="#/quote">${icon("send")}Request a quote</a>
        ${guest ? "" : `<a class="btn ghost" href="#/auction-portal">${icon("gavel")}Auction portal</a>`}
        <a class="btn ghost" href="#/contractor-apply">${icon("check")}Contractors: apply to join</a>
      </div>

      <div class="grid g4 mt18">
        ${stat({ k: "Steamfitting jobs", v: String(jobs.length), s: `${numFmt(zones)} zones on the board`, tone: "accent" })}
        ${stat({ k: "Bidding now", v: String(live2.length), s: "Open to contractors" })}
        ${stat({ k: "Calgary installed", v: `${money(calgary.infloor)}/zone`, s: "4-zone in-floor, before GST" })}
        ${stat({ k: "Crew rate", v: `${money(calgary.labour)}/zone`, s: "Calgary \xB7 reserve set below opening" })}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("settings")}Steamfitting and hydronic jobs</h3><div class="right">${badge(`${jobs.length} on file`, "muted")}</div></div>
        ${guest ? `<div class="note">Job boards, customer addresses and live bid prices are for signed-in partners. <a href="#/contractor-apply">Become a partner</a> to see the work on the board.</div>` : jobs.length ? `<div class="grid g2">${jobs.map(jobRow7).join("")}</div>` : `<div class="note">No steamfitting work orders yet. Sales can create one under <a href="#/work-orders">Work orders</a> by choosing Steamfitting as the trade.</div>`}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>System lines we install</h3><div class="right">${badge("Alberta mechanical", "viking")}</div></div>
        <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>System</th><th>Brand</th><th>Boiler</th><th>Line</th><th class="r">Installed / zone</th></tr></thead><tbody>
          ${STEAM_PRODUCTS.map((p) => `<tr><td><b>${esc(p.label)}</b></td><td class="tiny">${esc(p.brand)}</td><td class="tiny num">${esc(p.boiler === "condensing" ? "condensing" : p.boiler === "steam" ? "steam" : "\u2014")}</td><td>${badge(p.tier, p.tier === "Premium" ? "tiger" : "muted")}</td><td class="r num">${money(p.rate)}</td></tr>`).join("")}
        </tbody></table></div>
        <div class="note mt12">Prices are the installed price per zone before GST: the boiler, near-boiler headers, loops or radiators, manifold and actuators, circulators, expansion and air separation, glycol where required, controls and thermostats, venting, gas piping, ABSA registration and the mechanical permit. A 2,000 sq ft house is about four zones, so the top line of a quote is roughly four times the rate above.</div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>The systems, and what each one costs</h3><div class="right">${badge("Six scopes", "ok")}</div></div>
        <div class="col gap10 mt14">
          ${STEAM_SYSTEMS.map((x) => `<div class="hb-brand">
            <div class="between wrap" style="gap:8px">
              <div><div style="font-weight:650">${esc(x.name)}</div><div class="tiny dim">${esc(x.best)}</div></div>
              <div class="num" style="font-weight:650">${esc(x.range)}</div>
            </div>
            <div class="tiny muted mt8">${esc(x.note)}</div>
          </div>`).join("")}
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Boilers, pipe systems and brands, ranked</h3><div class="right">${badge("Alberta parts", "warn")}</div></div>
        <p class="small muted">Ranked on parts availability in the province, how the boiler holds up at part load on Alberta water, and what a homeowner pays over fifteen years rather than on the day.</p>
        <div class="col gap10 mt14">
          ${STEAM_BRANDS.map((b) => `<div class="hb-brand">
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
            ${STEAM_QUALITY.map((q) => `<div><div class="between"><span style="font-weight:600">${esc(q.factor)}</span>${badge(q.weight, q.weight === "Highest" ? "tiger" : "muted")}</div><div class="tiny muted">${esc(q.detail)}</div></div>`).join("")}
          </div>
        </div>
        <div class="card">
          <div class="card-head"><h3>The numbers behind a zone</h3></div>
          <div class="receipt">
            ${STEAM_FACTS.map((f) => `<div class="kv"><span class="k">${esc(f.k)}</span><span class="v">${esc(f.v)}</span></div>`).join("")}
          </div>
          <div class="note mt12">A 2,000 sq ft Alberta house is about four zones: one per 750 sq ft of floor plus the boiler zone, each with its own thermostat, actuator and loop. The zone count is what the crew is paid on and what the quote is built from.</div>
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Scope of work \u2014 start to finish</h3><div class="right">${badge("10 steps", "ok")}</div></div>
        <p class="small muted">From the heat loss to the handover, this is the sequence the crew works to and what the homeowner is handed at the end.</p>
        <div class="col gap10 mt14">
          ${STEAM_STEPS.map((x) => `<div class="rhino-brand"><div class="flex gap10" style="align-items:flex-start"><span class="rhino-rank">${x.n}</span><div><div style="font-weight:650">${esc(x.t)}</div><div class="tiny muted mt6">${esc(x.d)}</div></div></div></div>`).join("")}
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("hammer")}What goes into a hydronic plant</h3><div class="right">${badge("ABSA \xB7 CSA B149.1", "viking")}</div></div>
        <p class="small muted">Every part has a job. The ones that get left out are the ones that turn into callbacks.</p>
        <div class="tbl-wrap mt12"><table class="tbl"><thead><tr><th>Component</th><th>What it does</th><th>What to know</th></tr></thead><tbody>
          ${STEAM_COMPONENTS.map((d) => `<tr><td><div style="font-weight:600">${esc(d.part)}</div></td><td class="tiny dim">${esc(d.job)}</td><td class="tiny muted">${esc(d.note)}</td></tr>`).join("")}
        </tbody></table></div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>How pipe gets joined</h3><div class="right">${badge("The trade skill", "muted")}</div></div>
        <div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>Method</th><th>Where it belongs</th><th>What to know</th><th>Standard</th></tr></thead><tbody>
          ${STEAM_JOINTS.map((d) => `<tr><td><div style="font-weight:600">${esc(d.name)}</div></td><td class="tiny dim">${esc(d.where)}</td><td class="tiny muted">${esc(d.note)}</td><td class="tiny dim">${esc(d.code)}</td></tr>`).join("")}
        </tbody></table></div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Alberta rules that protect the homeowner</h3><div class="right">${badge("ABSA \xB7 Safety Codes Act", "warn")}</div></div>
        <div class="grid g2" style="gap:14px">
          ${STEAM_RULES.map((r) => `<div><div style="font-weight:650">${esc(r.title)}</div><div class="tiny muted mt4">${esc(r.body)}</div></div>`).join("")}
        </div>
      </div>

      <div class="grid g2 mt18">
        <div class="card">
          <div class="card-head"><h3>Alberta installed prices</h3><div class="right">${badge("2026", "muted")}</div></div>
          <div class="tbl-wrap"><table class="tbl">
            <thead><tr><th>Item</th><th class="r">Low</th><th class="r">High</th><th>Unit</th></tr></thead>
            <tbody>${STEAM_COSTS.map((c) => `<tr><td class="small">${esc(c.item)}</td><td class="r num">${money(c.low)}</td><td class="r num">${money(c.high)}</td><td class="tiny dim">${esc(c.unit)}</td></tr>`).join("")}</tbody>
          </table></div>
          <div class="note mt14">Reference ranges before GST for a straightforward hydronic or steam job. A plant room with a cascade, a commercial process package or a medical gas system moves the number, and ABSA fees are separate.</div>
        </div>
        <div class="card">
          <div class="card-head"><h3>Installed price and crew labour, per zone</h3><div class="right">${badge("City by city", "viking")}</div></div>
          <div class="tbl-wrap"><table class="tbl compact">
            <thead><tr><th>City</th><th class="r">In-floor</th><th class="r">Radiators</th><th class="r">Combi</th><th class="r">Steam</th><th class="r">Labour</th></tr></thead>
            <tbody>${steamCityTable().map((r) => `<tr><td class="small"><div style="font-weight:560">${esc(r.city)}</div><div class="tiny dim">${esc(r.note)}</div></td><td class="r num">${money(r.infloor)}</td><td class="r num">${money(r.radiator)}</td><td class="r num">${money(r.combi)}</td><td class="r num">${money(r.steam)}</td><td class="r num">${money(r.labour)}</td></tr>`).join("")}</tbody>
          </table></div>
          <div class="note mt14">The auction opens at the crew labour rate per zone \u2014 ${money(steamLabourRate("Calgary"))} in Calgary \u2014 with the reserve set below the opening price. The boiler, loops, pumps, controls and permits are in the material takeoff; the labour is what pipes the plant, tests it, commissions it and closes the inspection.</div>
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Mechanical companies in Alberta</h3><div class="right">${badge("Province-wide", "viking")}</div></div>
        <p class="small muted">Mechanical companies your office works with, where they cover and what they are known for.</p>
        <div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>Company</th><th>Base</th><th>Covers</th><th>Known for</th></tr></thead><tbody>
          ${ALBERTA_STEAM_COMPANIES.length ? ALBERTA_STEAM_COMPANIES.map((c) => `<tr><td><b>${esc(c.name)}</b></td><td class="tiny">${esc(c.city)}</td><td class="tiny dim">${esc(c.covers)}</td><td class="tiny muted">${esc(c.note)}</td></tr>`).join("") : '<tr><td colspan="4" class="tiny dim">No companies on file yet. Add the ones you work with.</td></tr>'}
        </tbody></table></div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Straight answers</h3><div class="right">${badge("FAQ", "muted")}</div></div>
        <div class="col gap8">
          ${STEAM_FAQ.map((f) => `<details><summary style="cursor:pointer;font-weight:600">${esc(f.q)}</summary><div class="tiny muted mt6">${esc(f.a)}</div></details>`).join("")}
        </div>
      </div>

      <div class="note mt18">${icon("lock")} Steamfitting jobs are written into the same work order list as every other trade \u2014 pick Steamfitting when sales enters the job. They are priced per zone installed, bid by contractors under the posted crew rate, five to a job, and the sold price never shows to a contractor.</div>
    `
    };
  }

