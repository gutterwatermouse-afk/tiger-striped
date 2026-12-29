  // files/js/views/electrical.js
  var electricalJobs = () => get().roofing.workOrders.filter((w) => w.trade === "electrical");
  var serviceOf = (w) => (String(w.product || "").match(/(\d{3}) A service/) || [])[1] || "200";
  var jobRow5 = (w) => `<a class="card hvac-job" href="#/job/${w.id}" style="text-decoration:none;color:inherit;display:block">
  <div class="between">
    <div class="flex gap8" style="align-items:center">${badge("Electrical", "viking")}<span class="tiny dim">${esc(w.id)}</span></div>
    <span class="tiny dim">${esc(w.city)}, AB</span>
  </div>
  <div style="font-weight:650;margin-top:8px">${esc(w.address)}</div>
  <div class="tiny muted">${esc(w.product)}</div>
  <div class="between mt10">
    <span class="tiny dim">${numFmt(w.bundles)} circuits \xB7 ${numFmt(w.areaSqft)} sq ft \xB7 ${serviceOf(w)} A service</span>
    <span class="tiny" style="font-weight:600">${money(w.auction.listedPerBundle)} / circuit</span>
  </div>
</a>`;
  function index8() {
    const s2 = get();
    const jobs = electricalJobs();
    const live2 = jobs.filter((w) => auctionOpen(w.auction));
    const circuits = jobs.reduce((n4, w) => n4 + (Number(w.bundles) || 0), 0);
    const canCreate = s2.role === "sales" || s2.role === "admin";
    const guest = isSignedOut(s2);
    const calgary = electricalCityTable().find((c) => c.city === "Calgary");
    const all = s2.roofing.workOrders || [];
    const counts = {
      roofing: all.filter((w) => !w.trade || w.trade === "roofing").length,
      rhino: all.filter((w) => w.trade === "siding").length,
      honeybadger: all.filter((w) => w.trade === "stone").length,
      solar: all.filter((w) => w.trade === "solar").length,
      hvac: all.filter((w) => w.trade === "hvac").length,
      electrical: all.filter((w) => w.trade === "electrical").length
    };
    return {
      title: "Electrical",
      eyebrow: "Electrical & service work",
      html: `
      ${tradePortalNav("electrical", counts)}
      <div class="hb-head">
        <div class="hb-mark">${icon("bolt")}</div>
        <div>
          <div class="tiny" style="letter-spacing:.14em;text-transform:uppercase;color:var(--viking)">Tiger Striped</div>
          <h1>Wired once, inspected once</h1>
          <div class="lede">The sixth trade. A house is measured by the finished floor area it serves \u2014 about one branch circuit per 70 sq ft, so a 2,000 sq ft house is 29 circuits \u2014 and priced per circuit installed, with the service, panel, copper cable, boxes, devices, AFCI/GFCI protection, permit and inspection inside that number. Bid by contractors under the posted crew rate, five to a job, and the sold price never shows to a contractor.</div>
        </div>
      </div>

      <div class="btn-row mt16">
        ${canCreate ? `<button class="btn primary" data-action="new-trade-job" data-id="electrical">${icon("plus")}New electrical work order</button>` : `<a class="btn primary" href="${guest ? "#/contractor-apply" : "#/auction-portal"}">${icon("gavel")}${guest ? "Become a partner to bid" : "Bid on electrical jobs"}</a>`}
        <a class="btn ghost" href="#/quote">${icon("send")}Request a quote</a>
        ${guest ? "" : `<a class="btn ghost" href="#/auction-portal">${icon("gavel")}Auction portal</a>`}
        <a class="btn ghost" href="#/contractor-apply">${icon("check")}Contractors: apply to join</a>
      </div>

      <div class="grid g4 mt18">
        ${stat({ k: "Electrical jobs", v: String(jobs.length), s: `${numFmt(circuits)} circuits on the board`, tone: "accent" })}
        ${stat({ k: "Bidding now", v: String(live2.length), s: "Open to contractors" })}
        ${stat({ k: "Calgary installed", v: `${money(calgary.standard)}/circuit`, s: "200 A standard, before GST" })}
        ${stat({ k: "Crew rate", v: `${money(calgary.labour)}/circuit`, s: "Calgary \xB7 reserve set below opening" })}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("bolt")}Electrical jobs</h3><div class="right">${badge(`${jobs.length} on file`, "muted")}</div></div>
        ${guest ? `<div class="note">Job boards, customer addresses and live bid prices are for signed-in partners. <a href="#/contractor-apply">Become a partner</a> to see the work on the board.</div>` : jobs.length ? `<div class="grid g2">${jobs.map(jobRow5).join("")}</div>` : `<div class="note">No electrical work orders yet. Sales can create one under <a href="#/work-orders">Work orders</a> by choosing Electrical as the trade.</div>`}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Service and panel lines we install</h3><div class="right">${badge("Alberta stock", "viking")}</div></div>
        <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Service &amp; panel</th><th>Brand</th><th>Service</th><th>Line</th><th class="r">Installed / circuit</th></tr></thead><tbody>
          ${ELECTRICAL_PRODUCTS.map((p) => `<tr><td><b>${esc(p.label)}</b></td><td class="tiny">${esc(p.brand)}</td><td class="tiny num">${p.service} A</td><td>${badge(p.kind === "ev" ? "EV ready" : p.kind === "smart" ? "Smart panel" : p.tier, p.tier === "Premium" ? "tiger" : "muted")}</td><td class="r num">${money(p.rate)}</td></tr>`).join("")}
        </tbody></table></div>
        <div class="note mt12">Prices are the installed price per branch circuit before GST: the service and panel, copper branch cable, boxes and devices, AFCI and GFCI protection, smoke and CO alarms, bonding, permit and inspection. A 2,000 sq ft house is about 29 circuits, so the top line of a quote is roughly 29 times the rate above.</div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>The situations, and what each one costs</h3><div class="right">${badge("Four scopes", "ok")}</div></div>
        <div class="col gap10 mt14">
          ${SERVICE_TYPES.map((x) => `<div class="hb-brand">
            <div class="between wrap" style="gap:8px">
              <div><div style="font-weight:650">${esc(x.name)}</div><div class="tiny dim">${esc(x.best)}</div></div>
              <div class="num" style="font-weight:650">${esc(x.range)}</div>
            </div>
            <div class="tiny muted mt8">${esc(x.note)}</div>
          </div>`).join("")}
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Panel and service brands, ranked</h3><div class="right">${badge("Alberta breakers", "warn")}</div></div>
        <p class="small muted">Ranked on breaker availability in the province, whether the panel family is still supported, and what a homeowner pays when a part has to be found on a Saturday.</p>
        <div class="col gap10 mt14">
          ${PANEL_BRANDS.map((b) => `<div class="hb-brand">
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
            ${ELECTRICAL_QUALITY.map((q) => `<div><div class="between"><span style="font-weight:600">${esc(q.factor)}</span>${badge(q.weight, q.weight === "Highest" ? "tiger" : "muted")}</div><div class="tiny muted">${esc(q.detail)}</div></div>`).join("")}
          </div>
        </div>
        <div class="card">
          <div class="card-head"><h3>The numbers behind a service</h3></div>
          <div class="receipt">
            ${ELECTRICAL_FACTS.map((f) => `<div class="kv"><span class="k">${esc(f.k)}</span><span class="v">${esc(f.v)}</span></div>`).join("")}
          </div>
          <div class="note mt12">A 2,000 sq ft Alberta house carries about 29 branch circuits: general receptacles and lighting, two or three kitchen circuits, bath fans, laundry, range, dryer, furnace, exterior and block heater, smoke and CO. Add a 48 A EV charger or a heat pump and the service load calculation decides whether 100 A is still enough.</div>
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Scope of work \u2014 start to finish</h3><div class="right">${badge("10 steps", "ok")}</div></div>
        <p class="small muted">From the load calculation to the inspection sticker, this is the sequence the crew works to and what the homeowner is handed at the end.</p>
        <div class="col gap10 mt14">
          ${ELECTRICAL_STEPS.map((x) => `<div class="rhino-brand"><div class="flex gap10" style="align-items:flex-start"><span class="rhino-rank">${x.n}</span><div><div style="font-weight:650">${esc(x.t)}</div><div class="tiny muted mt6">${esc(x.d)}</div></div></div></div>`).join("")}
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("hammer")}Circuits, cable and what goes in</h3><div class="right">${badge("CEC 2024", "viking")}</div></div>
        <p class="small muted">The circuit list is the trade's real unit of work. A 15 A general circuit is limited to twelve outlets; a kitchen needs two 20 A circuits; an EV charger is its own 60 A circuit.</p>
        <div class="tbl-wrap mt12"><table class="tbl"><thead><tr><th>Circuit</th><th>Cable &amp; breaker</th><th>What to know</th><th class="r">Typical</th></tr></thead><tbody>
          ${CIRCUIT_GUIDE.map((d) => `<tr><td><div style="font-weight:600">${esc(d.circuit)}</div></td><td class="tiny dim">${esc(d.cable)}</td><td class="tiny muted">${esc(d.note)}</td><td class="r num tiny">${esc(d.cost)}</td></tr>`).join("")}
        </tbody></table></div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Alberta rules that protect the homeowner</h3><div class="right">${badge("CEC \xB7 Safety Codes Act", "warn")}</div></div>
        <div class="grid g2" style="gap:14px">
          ${ELECTRICAL_RULES.map((r) => `<div><div style="font-weight:650">${esc(r.title)}</div><div class="tiny muted mt4">${esc(r.body)}</div></div>`).join("")}
        </div>
      </div>

      <div class="grid g2 mt18">
        <div class="card">
          <div class="card-head"><h3>Alberta installed prices</h3><div class="right">${badge("2026", "muted")}</div></div>
          <div class="tbl-wrap"><table class="tbl">
            <thead><tr><th>Item</th><th class="r">Low</th><th class="r">High</th><th>Unit</th></tr></thead>
            <tbody>${ELECTRICAL_COSTS.map((c) => `<tr><td class="small">${esc(c.item)}</td><td class="r num">${money(c.low)}</td><td class="r num">${money(c.high)}</td><td class="tiny dim">${esc(c.unit)}</td></tr>`).join("")}</tbody>
          </table></div>
          <div class="note mt14">Reference ranges before GST for a straightforward residential job. A service with underground wiring, a mast change, a suite or a meter relocation moves the number, and utility charges are separate.</div>
        </div>
        <div class="card">
          <div class="card-head"><h3>Installed price and crew labour, per circuit</h3><div class="right">${badge("City by city", "viking")}</div></div>
          <div class="tbl-wrap"><table class="tbl compact">
            <thead><tr><th>City</th><th class="r">100 A</th><th class="r">200 A</th><th class="r">EV</th><th class="r">Labour</th></tr></thead>
            <tbody>${electricalCityTable().map((r) => `<tr><td class="small"><div style="font-weight:560">${esc(r.city)}</div><div class="tiny dim">${esc(r.note)}</div></td><td class="r num">${money(r.hundred)}</td><td class="r num">${money(r.standard)}</td><td class="r num">${money(r.ev)}</td><td class="r num">${money(r.labour)}</td></tr>`).join("")}</tbody>
          </table></div>
          <div class="note mt14">The auction opens at the crew labour rate per circuit \u2014 ${money(electricalLabourRate("Calgary"))} in Calgary \u2014 with the reserve set below the opening price. The service, cable, devices and permit are in the material takeoff; the labour is what pulls the cable, sets the devices, tests the protection and closes the inspection.</div>
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Electrical companies in Alberta</h3><div class="right">${badge("Province-wide", "viking")}</div></div>
        <p class="small muted">Who runs residential electrical in Alberta in 2026, where they work and what they are known for.</p>
        <div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>Company</th><th>Base</th><th>Covers</th><th>Known for</th></tr></thead><tbody>
          ${ALBERTA_ELECTRICAL_COMPANIES.map((c) => `<tr><td><b>${esc(c.name)}</b></td><td class="tiny">${esc(c.city)}</td><td class="tiny dim">${esc(c.covers)}</td><td class="tiny muted">${esc(c.note)}</td></tr>`).join("")}
        </tbody></table></div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Straight answers</h3><div class="right">${badge("FAQ", "muted")}</div></div>
        <div class="col gap8">
          ${ELECTRICAL_FAQ.map((f) => `<details><summary style="cursor:pointer;font-weight:600">${esc(f.q)}</summary><div class="tiny muted mt6">${esc(f.a)}</div></details>`).join("")}
        </div>
      </div>

      <div class="note mt18">${icon("lock")} Electrical jobs are written into the same work order list as every other trade \u2014 pick Electrical when sales enters the job. They are priced per circuit installed, bid by contractors under the posted crew rate, five to a job, and the sold price never shows to a contractor.</div>
    `
    };
  }

