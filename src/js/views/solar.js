  // files/js/views/solar.js
  var jobRow3 = (w) => `<a class="card rhino-job" href="#/job/${w.id}" style="text-decoration:none;color:inherit;display:block">
  <div class="between">
    <div class="flex gap8" style="align-items:center">${badge("Solar", "viking")}<span class="tiny dim">${esc(w.id)}</span></div>
    <span class="tiny dim">${esc(w.city)}, AB</span>
  </div>
  <div style="font-weight:650;margin-top:8px">${esc(w.address)}</div>
  <div class="tiny muted">${esc(w.product)}</div>
  <div class="between mt10">
    <span class="tiny dim">${numFmt(w.bundles)} ${tradeUnit(w)} \xB7 ${numFmt(w.areaSqft)} sq ft of roof</span>
    <span class="tiny" style="font-weight:600">${money(w.auction.listedPerBundle)} / kW labour</span>
  </div>
</a>`;
  function index6() {
    const s2 = get();
    const jobs = s2.roofing.workOrders.filter((w) => w.trade === "solar");
    const live2 = jobs.filter((w) => auctionOpen(w.auction));
    const kw = jobs.reduce((n4, w) => n4 + (Number(w.bundles) || 0), 0);
    const canCreate = s2.role === "sales" || s2.role === "admin";
    const guest = isSignedOut(s2);
    const calgary = solarCityTable().find((c) => c.city === "Calgary");
    const all = s2.roofing.workOrders || [];
    const counts = {
      roofing: all.filter((w) => !w.trade || w.trade === "roofing").length,
      rhino: all.filter((w) => w.trade === "siding").length,
      honeybadger: all.filter((w) => w.trade === "stone").length,
      solar: all.filter((w) => w.trade === "solar").length
    };
    return {
      title: "Solar PV",
      eyebrow: "Tiger Striped",
      html: `
      ${tradePortalNav("solar", counts)}
      <div class="rhino-head">
        <div class="rhino-mark">${icon("sun")}</div>
        <div>
          <div class="tiny" style="letter-spacing:.14em;text-transform:uppercase;color:var(--rhino)">Tiger Striped</div>
          <h1>Solar PV, sold by the kilowatt</h1>
          <div class="lede">The fourth trade. Arrays are measured in roof area, sized in kW DC and bid per kW the same way a roof is bid per bundle \u2014 five contractors to a job, sealed bids under the posted labour rate.</div>
        </div>
      </div>

      <div class="btn-row mt16">
        ${canCreate ? `<a class="btn primary" href="#/work-orders">${icon("plus")}New solar work order</a>` : `<a class="btn primary" href="${guest ? "#/contractor-apply" : "#/auction-portal"}">${icon("gavel")}${guest ? "Become a partner to bid" : "Bid on solar jobs"}</a>`}
        <a class="btn ghost" href="#/quote">${icon("send")}Request a solar quote</a>
        <a class="btn ghost" href="#/contractor-apply">${icon("check")}Contractors: apply to join</a>
        ${guest ? "" : `<a class="btn ghost" href="#/support">${icon("chat")}Ask about panels</a>`}
      </div>

      <div class="grid g4 mt18">
        ${stat({ k: "Solar jobs", v: String(jobs.length), s: `${numFmt(kw)} kW DC on the board`, tone: "accent" })}
        ${stat({ k: "Bidding now", v: String(live2.length), s: "Open to contractors" })}
        ${stat({ k: "Calgary installed", v: `${money(calgary.value)}/kW`, s: "Standard panel line, before GST" })}
        ${stat({ k: "Alberta output", v: "1,240\u20131,290", s: "kWh per kW per year" })}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("sun")}Solar jobs</h3><div class="right">${badge(`${jobs.length} on file`, "muted")}</div></div>
        ${guest ? `<div class="note">Job boards, customer addresses and live bid prices are for signed-in partners. <a href="#/contractor-apply">Become a partner</a> to see the work on the board.</div>` : jobs.length ? `<div class="grid g2">${jobs.map(jobRow3).join("")}</div>` : `<div class="note">No solar work orders yet. Sales can create one under <a href="#/work-orders">Work orders</a> by choosing Solar as the trade.</div>`}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Panel lines we install</h3><div class="right">${badge("Tier 1 \xB7 Alberta stock", "viking")}</div></div>
        <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Panel line</th><th>Watts</th><th>Area</th><th>Line</th><th class="r">Installed / kW</th></tr></thead><tbody>
          ${SOLAR_PRODUCTS.map((p) => `<tr><td><b>${esc(p.label)}</b><div class="tiny dim">${esc(PANEL_NOTES[p.brand] || "")}</div></td><td class="num">${p.watts} W</td><td class="num">${p.areaSqft} sq ft</td><td>${badge(p.tier, p.tier === "Premium" ? "tiger" : "muted")}</td><td class="r num">${money(p.rate)}</td></tr>`).join("")}
        </tbody></table></div>
        <div class="note mt12">Prices are the fully installed $/kW before GST: panels, inverter, optimizers, racking, flashing, wiring, permits, utility application and commissioning. Batteries are quoted separately.</div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Scope of work \u2014 start to finish</h3><div class="right">${badge("12 steps", "ok")}</div></div>
        <p class="small muted">Every solar job runs through the same twelve steps. This is the sequence the crew works to and the homeowner is handed in writing.</p>
        <div class="col gap10 mt14">
          ${SCOPE_STEPS.map((x) => `<div class="rhino-brand">
            <div class="flex gap10" style="align-items:flex-start">
              <span class="rhino-rank">${x.n}</span>
              <div><div style="font-weight:650">${esc(x.t)}</div><div class="tiny muted mt6">${esc(x.d)}</div></div>
            </div>
          </div>`).join("")}
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Alberta solar companies</h3><div class="right">${badge("Province-wide", "viking")}</div></div>
        <p class="small muted">Who installs residential solar in Alberta in 2026, where they work and what they are known for.</p>
        <div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>Company</th><th>Base</th><th>Covers</th><th>Known for</th></tr></thead><tbody>
          ${ALBERTA_COMPANIES.map((c) => `<tr><td><b>${esc(c.name)}</b></td><td class="tiny">${esc(c.city)}</td><td class="tiny dim">${esc(c.covers)}</td><td class="tiny muted">${esc(c.note)}</td></tr>`).join("")}
        </tbody></table></div>
      </div>

      <div class="grid g2 mt18">
        <div class="card">
          <div class="card-head"><h3>How Alberta solar pays</h3></div>
          <div class="col gap8 small muted">
            <div>\u2022 Systems under 150 kW are small micro-generation under Alberta's Micro-generation Regulation (Alta Reg 27/2008); systems from 150 kW to under 5 MW are large micro-generation under the same regulation.</div>
            <div>\u2022 A bi-directional meter credits every exported kWh against the bill at the homeowner's retail energy rate (or hourly wholesale for large micro-generation) \u2014 about $0.12/kWh on the default Rate of Last Resort through December 31, 2026; the rate changes in 2027 and varies by retailer and plan.</div>
            <div>\u2022 A typical 8 kW system makes about 9,900\u201310,300 kWh a year and pays back in roughly 13\u201320 years at current retail rates without a rebate; re-roof first if the roof has less than 15\u201320 years left.</div>
            <div>\u2022 The federal Canada Greener Homes grant and loan are closed; check current federal and Alberta programs before counting on a rebate.</div>
            <div>\u2022 Distribution and delivery charges vary by utility and rate plan; check the current tariff sheet rather than assuming a local surcharge.</div>
          </div>
        </div>
        <div class="card">
          <div class="card-head"><h3>City pricing, per kW</h3><div class="right">${badge("Before GST", "muted")}</div></div>
          <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>City</th><th class="r">Standard</th><th class="r">Premium</th><th class="r">Crew labour</th></tr></thead><tbody>
            ${solarCityTable().map((c) => `<tr><td>${esc(c.city)}<div class="tiny dim">${esc(c.note)}</div></td><td class="r num">${money(c.standard)}</td><td class="r num">${money(c.premium)}</td><td class="r num">${money(c.labour)}</td></tr>`).join("")}
          </tbody></table></div>
        </div>
      </div>
    `
    };
  }

