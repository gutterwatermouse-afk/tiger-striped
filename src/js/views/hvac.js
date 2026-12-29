  // files/js/views/hvac.js
  var hvacJobs = () => get().roofing.workOrders.filter((w) => w.trade === "hvac");
  var deepSection = (sec) => `<div class="card mt18" id="deep-${esc(sec.id)}">
  <div class="card-head"><h3>${esc(sec.title)}</h3><div class="right">${badge(sec.group, sec.group === "Sheet metal" ? "tiger" : sec.group === "Field service" ? "warn" : "viking")}</div></div>
  <div class="small muted">${esc(sec.lede)}</div>
  <div class="grid g2 mt14" style="gap:14px">
    ${sec.blocks.map((b) => `<div><div style="font-weight:650">${esc(b.h)}</div><div class="tiny muted mt4">${esc(b.p)}</div></div>`).join("")}
  </div>
  ${sec.table ? `<div class="tbl-wrap mt14"><table class="tbl compact">
    <thead><tr>${sec.table.head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead>
    <tbody>${sec.table.rows.map((row2) => `<tr>${row2.map((cell, i) => `<td class="${i === 0 ? "small" : "tiny muted"}"${i === 0 ? ' style="font-weight:600"' : ""}>${esc(cell)}</td>`).join("")}</tr>`).join("")}</tbody>
  </table></div>` : ""}
</div>`;
  var jobRow4 = (w) => `<a class="card hvac-job" href="#/job/${w.id}" style="text-decoration:none;color:inherit;display:block">
  <div class="between">
    <div class="flex gap8" style="align-items:center">${badge("Heating & cooling", "viking")}<span class="tiny dim">${esc(w.id)}</span></div>
    <span class="tiny dim">${esc(w.city)}, AB</span>
  </div>
  <div style="font-weight:650;margin-top:8px">${esc(w.address)}</div>
  <div class="tiny muted">${esc(w.product)}</div>
  <div class="between mt10">
    <span class="tiny dim">${numFmt(w.bundles)} ${tradeUnit(w)} \xB7 ${numFmt(w.areaSqft)} sq ft \xB7 ${numFmt(hvacFurnaceBtu(w.areaSqft) / 1e3)}k BTU</span>
    <span class="tiny" style="font-weight:600">${money(w.auction.listedPerBundle)} / ton</span>
  </div>
</a>`;
  function index7() {
    const s2 = get();
    const jobs = hvacJobs();
    const live2 = jobs.filter((w) => auctionOpen(w.auction));
    const tons = jobs.reduce((n4, w) => n4 + (Number(w.bundles) || 0), 0);
    const canCreate = s2.role === "sales" || s2.role === "admin";
    const guest = isSignedOut(s2);
    const calgary = hvacCityTable().find((c) => c.city === "Calgary");
    const all = s2.roofing.workOrders || [];
    const counts = {
      roofing: all.filter((w) => !w.trade || w.trade === "roofing").length,
      rhino: all.filter((w) => w.trade === "siding").length,
      honeybadger: all.filter((w) => w.trade === "stone").length,
      solar: all.filter((w) => w.trade === "solar").length,
      hvac: all.filter((w) => w.trade === "hvac").length
    };
    return {
      title: "Heating & cooling",
      eyebrow: "Heating, cooling & sheet metal",
      html: `
      ${tradePortalNav("hvac", counts)}
      <div class="hb-head">
        <div class="hb-mark">${icon("bolt")}</div>
        <div>
          <div class="tiny" style="letter-spacing:.14em;text-transform:uppercase;color:var(--viking)">Tiger Striped</div>
          <h1>Heat, cool, and the sheet metal between</h1>
          <div class="lede">The fifth trade. A house is measured by the floor area it conditions: the heat loss sizes the furnace, 600 sq ft per ton sets the cooling, and the supply runs size the ductwork. Priced per ton installed, bid by contractors under the posted labour rate, five to a job \u2014 and the sheet metal is priced with it, because in an Alberta basement the ductwork is half the system.</div>
        </div>
      </div>

      <div class="btn-row mt16">
        ${canCreate ? `<button class="btn primary" data-action="new-trade-job" data-id="hvac">${icon("plus")}New heating &amp; cooling work order</button>` : `<a class="btn primary" href="${guest ? "#/contractor-apply" : "#/auction-portal"}">${icon("gavel")}${guest ? "Become a partner to bid" : "Bid on HVAC jobs"}</a>`}
        <a class="btn ghost" href="#/quote">${icon("send")}Request a quote</a>
        ${guest ? "" : `<a class="btn ghost" href="#/auction-portal">${icon("gavel")}Auction portal</a>`}
        <a class="btn ghost" href="#/contractor-apply">${icon("check")}Contractors: apply to join</a>
      </div>

      <div class="grid g4 mt18">
        ${stat({ k: "HVAC jobs", v: String(jobs.length), s: `${numFmt(tons)} tons on the board`, tone: "accent" })}
        ${stat({ k: "Bidding now", v: String(live2.length), s: "Open to contractors" })}
        ${stat({ k: "Calgary installed", v: `${money(calgary.standard)}/ton`, s: "Standard system, before GST" })}
        ${stat({ k: "Design temperature", v: "-30 \xB0C", s: "Alberta heat loss standard" })}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("bolt")}Heating &amp; cooling jobs</h3><div class="right">${badge(`${jobs.length} on file`, "muted")}</div></div>
        ${guest ? `<div class="note">Job boards, customer addresses and live bid prices are for signed-in partners. <a href="#/contractor-apply">Become a partner</a> to see the work on the board.</div>` : jobs.length ? `<div class="grid g2">${jobs.map(jobRow4).join("")}</div>` : `<div class="note">No heating and cooling work orders yet. Sales can create one under <a href="#/work-orders">Work orders</a> by choosing Heating &amp; cooling as the trade.</div>`}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>System lines we install</h3><div class="right">${badge("Alberta stock", "viking")}</div></div>
        <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>System</th><th>Brand</th><th>Efficiency</th><th>Type</th><th class="r">Installed / ton</th></tr></thead><tbody>
          ${HVAC_PRODUCTS.map((p) => `<tr><td><b>${esc(p.label)}</b></td><td class="tiny">${esc(p.brand)}</td><td class="tiny num">${p.afue ? `${p.afue}% AFUE \xB7 ${p.seer} SEER2` : `${p.seer} SEER2 \xB7 heat pump`}</td><td>${badge(p.kind === "heat-pump" ? "Heat pump" : "Furnace + AC", p.tier === "Premium" ? "tiger" : "muted")}</td><td class="r num">${money(p.rate)}</td></tr>`).join("")}
        </tbody></table></div>
        <div class="note mt12">Prices are the installed price per ton of cooling before GST: furnace or air handler, matched coil, condenser or heat pump, thermostat, line set, venting, gas and electrical connection, sheet metal and permits. A 2,000 sq ft house is about a 3-ton system, so the number at the top of a quote is roughly three times the rate above.</div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>The systems, and who each one suits</h3><div class="right">${badge("Five options", "ok")}</div></div>
        <div class="col gap10 mt14">
          ${HVAC_SYSTEMS.map((x) => `<div class="hb-brand">
            <div class="between wrap" style="gap:8px">
              <div><div style="font-weight:650">${esc(x.name)}</div><div class="tiny dim">${esc(x.best)}</div></div>
              <div class="num" style="font-weight:650">${esc(x.range)}</div>
            </div>
            <div class="tiny muted mt8">${esc(x.note)}</div>
          </div>`).join("")}
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Equipment brands, ranked</h3><div class="right">${badge("Alberta service", "warn")}</div></div>
        <p class="small muted">Ranked on parts availability in the province, dealer support, how the heat exchanger and boards hold up through a prairie winter, and what the homeowner pays for the name.</p>
        <div class="col gap10 mt14">
          ${HVAC_BRANDS.map((b) => `<div class="hb-brand">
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
            ${HVAC_QUALITY.map((q) => `<div><div class="between"><span style="font-weight:600">${esc(q.factor)}</span>${badge(q.weight, q.weight === "Highest" ? "tiger" : "muted")}</div><div class="tiny muted">${esc(q.detail)}</div></div>`).join("")}
          </div>
        </div>
        <div class="card">
          <div class="card-head"><h3>The numbers behind a system</h3></div>
          <div class="receipt">
            ${HVAC_FACTS.map((f) => `<div class="kv"><span class="k">${esc(f.k)}</span><span class="v">${esc(f.v)}</span></div>`).join("")}
          </div>
          <div class="note mt12">A 2,000 sq ft Alberta house carries about 70,000 BTU of heat loss at -30 \xB0C, which is why an 80,000 BTU furnace is the common size \u2014 and about 3 tons of cooling, which is why a 3-ton condenser is.</div>
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Scope of work \u2014 start to finish</h3><div class="right">${badge("10 steps", "ok")}</div></div>
        <p class="small muted">Every mechanical job runs through the same ten steps, from the heat loss to the commissioning sheet. This is the sequence the crew works to and the homeowner is handed in writing.</p>
        <div class="col gap10 mt14">
          ${INSTALL_STEPS.map((x) => `<div class="rhino-brand">
            <div class="flex gap10" style="align-items:flex-start">
              <span class="rhino-rank">${x.n}</span>
              <div><div style="font-weight:650">${esc(x.t)}</div><div class="tiny muted mt6">${esc(x.d)}</div></div>
            </div>
          </div>`).join("")}
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("hammer")}Sheet metal: the ducts and where they belong</h3><div class="right">${badge("SMACNA \xB7 Manual D", "viking")}</div></div>
        <p class="small muted">The trunk, branches, boots and returns are fabricated and installed by the sheet metal side of the trade. Round duct loses about 15\u201325% less to friction than the same area of rectangular, and every joint should be sealed with mastic, not just tape.</p>
        <div class="tbl-wrap mt12"><table class="tbl"><thead><tr><th>Duct type</th><th>Where it goes</th><th>What to know</th><th class="r">Cost</th></tr></thead><tbody>
          ${DUCT_TYPES.map((d) => `<tr><td><div style="font-weight:600">${esc(d.name)}</div></td><td class="tiny dim">${esc(d.where)}</td><td class="tiny muted">${esc(d.note)}</td><td class="r num tiny">${esc(d.cost)}</td></tr>`).join("")}
        </tbody></table></div>
      </div>

      <div class="mt24" id="deep-reference">
        <div class="eyebrow">Deep reference</div>
        <h2 style="margin:4px 0 6px">The engineering behind the install</h2>
        <div class="lede">The field manual behind the price sheet: load numbers, air and static pressure, duct budgets, sheet metal fabrication, refrigerant behaviour, combustion analysis, cold-climate heat pumps, diagnostics and commissioning. Read the section that matches the argument you are having on site.</div>
      </div>
      ${HVAC_DEEP.map(deepSection).join("")}

      <div class="card mt18">
        <div class="card-head"><h3>Alberta rules that protect the homeowner</h3><div class="right">${badge("CSA B149.1 \xB7 F280", "warn")}</div></div>
        <div class="grid g2" style="gap:14px">
          ${ALBERTA_RULES.map((r) => `<div><div style="font-weight:650">${esc(r.title)}</div><div class="tiny muted mt4">${esc(r.body)}</div></div>`).join("")}
        </div>
      </div>

      <div class="grid g2 mt18">
        <div class="card">
          <div class="card-head"><h3>Alberta installed prices</h3><div class="right">${badge("2026", "muted")}</div></div>
          <div class="tbl-wrap"><table class="tbl">
            <thead><tr><th>Item</th><th class="r">Low</th><th class="r">High</th><th>Unit</th></tr></thead>
            <tbody>${HVAC_COSTS.map((c) => `<tr><td class="small">${esc(c.item)}</td><td class="r num">${money(c.low)}</td><td class="r num">${money(c.high)}</td><td class="tiny dim">${esc(c.unit)}</td></tr>`).join("")}</tbody>
          </table></div>
          <div class="note mt14">Reference ranges before GST, for a straightforward change-out in an existing basement. New ductwork, a heat pump retrofit or an electrical service upgrade moves the number.</div>
        </div>
        <div class="card">
          <div class="card-head"><h3>Installed price and crew labour, per ton</h3><div class="right">${badge("City by city", "viking")}</div></div>
          <div class="tbl-wrap"><table class="tbl compact">
            <thead><tr><th>City</th><th class="r">Value</th><th class="r">Premium</th><th class="r">Heat pump</th><th class="r">Labour</th></tr></thead>
            <tbody>${hvacCityTable().map((r) => `<tr><td class="small"><div style="font-weight:560">${esc(r.city)}</div><div class="tiny dim">${esc(r.note)}</div></td><td class="r num">${money(r.value)}</td><td class="r num">${money(r.premium)}</td><td class="r num">${money(r.heatPump)}</td><td class="r num">${money(r.labour)}</td></tr>`).join("")}</tbody>
          </table></div>
          <div class="note mt14">The auction opens at the crew labour rate per ton \u2014 ${money(hvacLabourRate("Calgary"))} in Calgary \u2014 with the reserve set below the opening price. The sheet metal and equipment are in the material takeoff; the labour is what hangs it, brazes the line set, vents the appliance and commissions the system.</div>
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Mechanical companies in Alberta</h3><div class="right">${badge("Province-wide", "viking")}</div></div>
        <p class="small muted">Mechanical companies your office works with, where they cover and what they are known for.</p>
        <div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>Company</th><th>Base</th><th>Covers</th><th>Known for</th></tr></thead><tbody>
          ${ALBERTA_HVAC_COMPANIES.length ? ALBERTA_HVAC_COMPANIES.map((c) => `<tr><td><b>${esc(c.name)}</b></td><td class="tiny">${esc(c.city)}</td><td class="tiny dim">${esc(c.covers)}</td><td class="tiny muted">${esc(c.note)}</td></tr>`).join("") : '<tr><td colspan="4" class="tiny dim">No companies on file yet. Add the ones you work with.</td></tr>'}
        </tbody></table></div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Straight answers</h3><div class="right">${badge("FAQ", "muted")}</div></div>
        <div class="col gap8">
          ${HVAC_FAQ.map((f) => `<details><summary style="cursor:pointer;font-weight:600">${esc(f.q)}</summary><div class="tiny muted mt6">${esc(f.a)}</div></details>`).join("")}
        </div>
      </div>

      <div class="note mt18">${icon("lock")} Heating and cooling jobs are written into the same work order list as every other trade \u2014 pick Heating &amp; cooling when sales enters the job. They are priced per ton installed, bid by contractors under the posted labour rate, five to a job, and the sold price never shows to a contractor.</div>
    `
    };
  }

