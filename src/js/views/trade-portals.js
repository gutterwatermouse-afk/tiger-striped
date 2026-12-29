  // files/js/views/trade-portals.js
  var NAV_KEY = { siding: "rhino", stone: "honeybadger" };
  var postedPerUnit = (w) => {
    const a = w.auction || {};
    return a.pricingUnit === "bundle" ? round2(a.listedPerBundle || 0) : round2((a.listedPrice || 0) / Math.max(1, w.bundles));
  };
  var countsFor = () => {
    const all = get().roofing.workOrders || [];
    const counts = { roofing: 0, windows: 0, rhino: 0, honeybadger: 0, solar: 0, hvac: 0, electrical: 0, plumbing: 0, steam: 0, carpentry: 0, drywall: 0, welding: 0, eavestrough: 0, painting: 0, insulation: 0, concrete: 0 };
    all.forEach((w) => {
      const t = w.trade || "roofing";
      const key = NAV_KEY[t] || t;
      if (counts[key] !== void 0) counts[key] += 1;
    });
    return counts;
  };
  var jobsFor = (id) => (get().roofing.workOrders || []).filter((w) => w.trade === id);
  var jobRow12 = (w, text, unit) => `<a class="card hvac-job" href="#/job/${w.id}" style="text-decoration:none;color:inherit;display:block">
  <div class="between">
    <div class="flex gap8" style="align-items:center">${badge(text, "ok")}<span class="tiny dim">${esc(w.id)}</span></div>
    <span class="tiny dim">${esc(w.city)}, AB</span>
  </div>
  <div style="font-weight:650;margin-top:8px">${esc(w.address)}</div>
  <div class="tiny muted">${esc(w.product)}</div>
  <div class="between mt10">
    <span class="tiny dim">${numFmt(w.bundles)} ${esc(unit)} \xB7 ${esc(w.customer || "Customer")}</span>
    <span class="tiny" style="font-weight:600">${money(w.auction?.listedPerBundle)} / ${esc(unit === "linear ft" ? "LF" : String(unit || "unit").replace(/s$/, ""))}</span>
  </div>
</a>`;
  var cityTable = (rows, cols) => `<div class="tbl-wrap"><table class="tbl compact">
  <thead><tr><th>City</th>${cols.map((c) => `<th class="r">${esc(c.label)}</th>`).join("")}</tr></thead>
  <tbody>${rows.map((r) => `<tr><td class="small"><div style="font-weight:560">${esc(r.city)}</div><div class="tiny dim">${esc(r.note)}</div></td>${cols.map((c) => `<td class="r num">${money(r[c.key])}</td>`).join("")}</tr>`).join("")}</tbody>
</table></div>`;
  function portal(cfg) {
    const {
      id,
      iconName,
      eyebrow,
      title,
      lede,
      tradeText,
      products,
      productHead,
      productNote,
      types,
      typeHead,
      measure,
      steps,
      rules,
      ruleHead,
      ruleCode,
      costs,
      costNote,
      cityRows,
      cityCols,
      cityHead,
      cityNote,
      brands,
      companies,
      faq,
      facts,
      quality,
      stats: stats2,
      closing,
      unitWord,
      fta,
      fth
    } = cfg;
    const jobs = jobsFor(id);
    const current = get();
    const canCreate = current.role === "sales" || current.role === "admin";
    const guest = isSignedOut(current);
    return {
      title: eyebrow,
      eyebrow,
      html: `
      ${tradePortalNav(id, countsFor())}
      <div class="hb-head">
        <div class="hb-mark">${icon(iconName)}</div>
        <div>
          <div class="tiny" style="letter-spacing:.14em;text-transform:uppercase;color:var(--viking)">Tiger Striped</div>
          <h1>${esc(title)}</h1>
          <div class="lede">${lede}</div>
        </div>
      </div>

      <div class="btn-row mt16">
        ${canCreate ? `<button class="btn primary" data-action="new-trade-job" data-id="${id}">${icon("plus")}New ${esc(eyebrow.toLowerCase())} work order</button>` : `<a class="btn primary" href="${guest ? "#/contractor-apply" : "#/auction-portal"}">${icon("gavel")}${guest ? "Become a partner to bid" : `Bid on ${esc(eyebrow.toLowerCase())} jobs`}</a>`}
        <a class="btn ghost" href="#/quote">${icon("send")}Request a quote</a>
        ${guest ? "" : `<a class="btn ghost" href="#/auction-portal">${icon("gavel")}Auction portal</a>`}
        <a class="btn ghost" href="#/contractor-apply">${icon("check")}Contractors: apply to join</a>
      </div>

      <div class="grid g4 mt18">
        ${stats2.map((x) => stat(x)).join("")}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon(iconName)}${esc(eyebrow)} jobs</h3><div class="right">${badge(`${jobs.length} on file`, "muted")}</div></div>
        ${guest ? "" : phoneDeck(jobs.map((w) => ({
        href: `#/job/${esc(w.id)}`,
        tags: `${badge(eyebrow, "ok")}${badge(`${numFmt(w.bundles)} ${esc(unitWord)}`, "muted")}`,
        title: esc(w.address),
        sub: `${esc(w.city)}, AB \xB7 ${esc(w.product)}`,
        value: money(postedPerUnit(w)),
        valueKey: `posted / ${esc(String(unitWord).replace(/s$/, ""))}`,
        lines: [["Work order", esc(w.id)], ["Customer", esc(w.customer || "Customer")]],
        cta: "Open job"
      })), `Swipe for the next ${esc(eyebrow.toLowerCase())} job`)}
        ${guest ? `<div class="note">Job boards, customer addresses and live bid prices are for signed-in partners. <a href="#/contractor-apply">Become a partner</a> to see the work on the board.</div>` : jobs.length ? `<div class="grid g2">${jobs.map((w) => jobRow12(w, eyebrow, unitWord)).join("")}</div>` : `<div class="note">No ${esc(eyebrow.toLowerCase())} work orders yet. Sales can create one under <a href="#/work-orders">Work orders</a> by choosing ${esc(eyebrow)} as the trade.</div>`}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${esc(productHead)}</h3><div class="right">${badge("Alberta 2026", "viking")}</div></div>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Line</th><th>Brand / system</th><th>Tier</th><th class="r">Installed</th><th class="r">Crew</th></tr></thead><tbody>
          ${products.map((p) => `<tr><td><b>${esc(p.label)}</b></td><td class="tiny">${esc(p.brand)}</td><td>${badge(p.tier, p.tier === "Premium" ? "tiger" : p.tier === "Builder" ? "muted" : "ok")}</td><td class="r num">${money(p.rate)}${esc(fta)}</td><td class="r num">${money(p.labour)}${esc(fta)}</td></tr>`).join("")}
        </tbody></table></div>
        <div class="note mt12">${productNote}</div>
      </div>

      <div class="grid g2 mt18">
        <div class="card">
          <div class="card-head"><h3>${esc(typeHead)}</h3><div class="right">${badge(`${types.length} scopes`, "ok")}</div></div>
          <div class="col gap10">
            ${types.map((x) => `<div class="hb-brand">
              <div class="between wrap" style="gap:8px">
                <div><div style="font-weight:650">${esc(x.name)}</div><div class="tiny dim">${esc(x.best)}</div></div>
                <div class="num" style="font-weight:650">${esc(x.range)}</div>
              </div>
              <div class="tiny muted mt8">${esc(x.note)}</div>
            </div>`).join("")}
          </div>
        </div>
        <div class="card">
          <div class="card-head"><h3>The numbers behind the job</h3></div>
          <div class="receipt">${facts.map((f) => `<div class="kv"><span class="k">${esc(f.k)}</span><span class="v">${esc(f.v)}</span></div>`).join("")}</div>
          <div class="note mt12">${fth}</div>
        </div>
      </div>

      <div class="grid g2 mt18">
        <div class="card">
          <div class="card-head"><h3>Measuring the job</h3><div class="right">${badge(`${measure.length} checks`, "warn")}</div></div>
          <div class="col gap10">
            ${measure.map((m, i) => `<div class="rhino-brand"><div class="flex gap10" style="align-items:flex-start"><span class="rhino-rank">${i + 1}</span><div><div style="font-weight:650">${esc(m.step)}</div><div class="tiny muted mt6">${esc(m.detail)}</div></div></div></div>`).join("")}
          </div>
        </div>
        <div class="card">
          <div class="card-head"><h3>What the trade is judged on</h3></div>
          <div class="col gap10">${quality.map((q) => `<div><div class="between"><span style="font-weight:600">${esc(q.factor)}</span>${badge(q.weight, q.weight === "Highest" ? "tiger" : "muted")}</div><div class="tiny muted">${esc(q.detail)}</div></div>`).join("")}</div>
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Scope of work \u2014 start to finish</h3><div class="right">${badge(`${steps.length} steps`, "ok")}</div></div>
        <p class="small muted">${tradeText}</p>
        <div class="col gap10 mt14">
          ${steps.map((x) => `<div class="rhino-brand"><div class="flex gap10" style="align-items:flex-start"><span class="rhino-rank">${x.n}</span><div><div style="font-weight:650">${esc(x.t)}</div><div class="tiny muted mt6">${esc(x.d)}</div></div></div></div>`).join("")}
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${esc(ruleHead)}</h3><div class="right">${badge(ruleCode, "warn")}</div></div>
        <div class="grid g2" style="gap:14px">${rules.map((r) => `<div><div style="font-weight:650">${esc(r.title)}</div><div class="tiny muted mt4">${esc(r.body)}</div></div>`).join("")}</div>
      </div>

      <div class="grid g2 mt18">
        <div class="card">
          <div class="card-head"><h3>Alberta installed prices</h3><div class="right">${badge("2026", "muted")}</div></div>
          <div class="tbl-wrap"><table class="tbl">
            <thead><tr><th>Item</th><th class="r">Low</th><th class="r">High</th><th>Unit</th></tr></thead>
            <tbody>${costs.map((c) => `<tr><td class="small">${esc(c.item)}</td><td class="r num">${money(c.low)}</td><td class="r num">${money(c.high)}</td><td class="tiny dim">${esc(c.unit)}</td></tr>`).join("")}</tbody>
          </table></div>
          <div class="note mt14">${costNote}</div>
        </div>
        <div class="card">
          <div class="card-head"><h3>${esc(cityHead)}</h3><div class="right">${badge("City by city", "viking")}</div></div>
          ${cityTable(cityRows, cityCols)}
          <div class="note mt14">${cityNote}</div>
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${esc(eyebrow)} lines in Alberta, ranked</h3><div class="right">${badge("Alberta supply", "warn")}</div></div>
        <div class="col gap10 mt14">
          ${brands.map((b) => `<div class="hb-brand">
            <div class="between">
              <div class="flex gap10" style="align-items:center"><span class="hb-rank">${b.rank}</span><div><div style="font-weight:650">${esc(b.brand)}</div><div class="tiny dim">${esc(b.lines)}</div></div></div>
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
          <div class="card-head"><h3>Suppliers in Alberta</h3><div class="right">${badge("Province-wide", "viking")}</div></div>
          <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Company</th><th>Base</th><th>Covers</th><th>Known for</th></tr></thead><tbody>
            ${companies.map((c) => `<tr><td><b>${esc(c.name)}</b></td><td class="tiny">${esc(c.city)}</td><td class="tiny dim">${esc(c.covers)}</td><td class="tiny muted">${esc(c.note)}</td></tr>`).join("")}
          </tbody></table></div>
        </div>
        <div class="card">
          <div class="card-head"><h3>Straight answers</h3><div class="right">${badge("FAQ", "muted")}</div></div>
          <div class="col gap8">${faq.map((f) => `<details><summary style="cursor:pointer;font-weight:600">${esc(f.q)}</summary><div class="tiny muted mt6">${esc(f.a)}</div></details>`).join("")}</div>
        </div>
      </div>

      <div class="note mt18">${icon("lock")} ${closing}</div>
    `
    };
  }
  function eavestrough() {
    const calgary = eavestroughCityTable().find((c) => c.city === "Calgary");
    return portal({
      id: "eavestrough",
      iconName: "roof",
      eyebrow: "Eavestrough",
      title: "Move the water before it finds the foundation",
      lede: "The thirteenth trade, and the one that protects every other exterior trade. Eavestrough is measured and bid by the linear foot of trough, with the downspouts, hangers, outlets, corners, caps, sealant and the old run removed inside the price. Seamless aluminum formed on site is the Alberta default at $11\u2013$17 a foot; steel takes hail better, and copper outlasts the house. Contractors bid under the posted crew rate per foot, five to a job, and the sold price never shows to a contractor.",
      tradeText: "From the fascia inspection to the water test, this is the sequence the crew works to and what the homeowner gets at the end.",
      products: EAVESTROUGH_PRODUCTS,
      productHead: "Every profile, and what it costs installed",
      productNote: 'Prices are installed per linear foot before GST: seamless coil formed on site, hidden hangers at 24" on centre, downspouts with elbows and outlets, corners, end caps, sealant, fasteners and the old run cut down and taken away. Leaf guards are an optional line.',
      types: EAVESTROUGH_TYPES,
      typeHead: "The profiles a house actually has",
      facts: EAVESTROUGH_FACTS,
      fth: "A detached Alberta house usually carries 150\u2013250 ft of trough and five or six downspouts. That is what the per-foot price multiplies.",
      measure: [
        { step: "Measure the run along the fascia", detail: "Wall by wall, corner to corner. The trough is formed in one piece per wall, so the run is the order." },
        { step: "Count the downspouts", detail: "One for roughly every 40 ft of run, plus one at each low point. Each one adds pipe, two elbows and an outlet." },
        { step: "Check the fascia and soffit", detail: "Soft, rotted or loose fascia has to be repaired before a hanger goes into it. Photograph what is there." },
        { step: "Confirm the roof area", detail: 'A large, steep or multi-valley roof needs 6" trough or more downspouts. The roof area decides the size, not the house.' },
        { step: "Note the discharge points", detail: "Where each downspout lands, and whether it can carry water 4\u20136 ft from the foundation without crossing a sidewalk." },
        { step: "Record the colour and profile", detail: "Trough, fascia and soffit are ordered together so the eave reads as one line on the house." }
      ],
      steps: EAVESTROUGH_STEPS,
      rules: EAVESTROUGH_RULES,
      ruleHead: "Alberta rules and good practice",
      ruleCode: "ABC 2023 \xB7 storm water",
      costs: EAVESTROUGH_COSTS,
      costNote: "Reference ranges before GST for residential replacement, current to the Alberta market in 2026. Two-storey access, scaffold, height and difficult runs move the number up.",
      cityRows: eavestroughCityTable(),
      cityCols: [{ label: '5" .027', key: "value" }, { label: '5" .032', key: "standard" }, { label: "Steel", key: "premium" }, { label: "Copper", key: "copper" }, { label: "Labour", key: "labour" }],
      cityHead: "Installed price and crew labour, per foot",
      cityNote: `The auction opening price is set from the crew labour rate per foot \u2014 ${money(eavestroughLabourRate("Calgary", EAVESTROUGH_PRODUCTS[0].label))} in Calgary \u2014 with the reserve set below it. The coil, hangers, pipe, fittings and sealant are in the material takeoff; the labour is what forms, hangs, fits, seals and water-tests the run.`,
      brands: EAVESTROUGH_BRANDS,
      companies: ALBERTA_EAVESTROUGH_COMPANIES,
      faq: EAVESTROUGH_FAQ,
      quality: EAVESTROUGH_QUALITY,
      stats: [
        { k: "Eavestrough jobs", v: String(jobsFor("eavestrough").length), s: "On the board", tone: "accent" },
        { k: "Bidding now", v: String(jobsFor("eavestrough").filter((w) => auctionOpen(w.auction)).length), s: "Open to contractors" },
        { k: "Calgary installed", v: `${money(calgary.value)}/LF`, s: '5" seamless aluminum, .027' },
        { k: "Crew rate", v: `${money(calgary.labour)}/LF`, s: "Calgary \xB7 reserve set below" }
      ],
      closing: "Eavestrough jobs run through the same work order list as every other trade, are measured by the linear foot, bid under the posted crew rate five to a job, and the sold price never shows to a contractor.",
      unitWord: "linear ft",
      fta: ""
    });
  }
  function painting() {
    const calgary = paintingCityTable().find((c) => c.city === "Calgary");
    return portal({
      id: "painting",
      iconName: "card",
      eyebrow: "Painting",
      title: "The finish is the prep you cannot see",
      lede: "The fourteenth trade, and the cheapest way to change how a house feels. Painting is measured by the square foot of surface and priced per square foot for two coats \u2014 washing, scraping, filling, caulking, priming, masking, paint, cleanup and touch-up inside the number. Interior walls run $3.50\u2013$5.00 a square foot; exterior siding $5.25\u2013$7.25; stucco more. Contractors bid under the posted crew rate per square foot, five to a job, and the sold price never shows to a contractor.",
      tradeText: "From the walk-through to the touch-up, this is the sequence the crew works to and what the homeowner gets at the end.",
      products: PAINTING_PRODUCTS,
      productHead: "Every scope, and what it costs installed",
      productNote: "Prices are installed per square foot before GST for two finish coats, plus primer where bare board or bare wood is present. Paint volume is calculated at 350 sq ft a gallon a coat; the tape, masking, caulk, sanding, rollers, drop sheets and cleanup are in the takeoff.",
      types: PAINTING_TYPES,
      typeHead: "The scopes a house actually needs",
      facts: PAINTING_FACTS,
      fth: "A 2,000 sq ft house carries roughly 5,000 sq ft of wall and 1,800 sq ft of ceiling. At $4.25 a square foot for walls, that is the five-figure line on a whole-house repaint.",
      measure: PAINTING_PREP,
      steps: PAINTING_STEPS,
      rules: PAINTING_RULES,
      ruleHead: "Alberta rules and good practice",
      ruleCode: "VOC \xB7 lead-safe",
      costs: PAINTING_COSTS,
      costNote: "Reference ranges before GST for residential work, current to the Alberta market in 2026. High ceilings, occupied houses, heavy prep, lead-safe work and difficult access move the number up.",
      cityRows: paintingCityTable(),
      cityCols: [{ label: "Walls", key: "value" }, { label: "Ceilings", key: "ceiling" }, { label: "Trim", key: "trim" }, { label: "Exterior", key: "exterior" }, { label: "Labour", key: "labour" }],
      cityHead: "Installed price and crew labour, per sq ft",
      cityNote: `The auction opening price is set from the crew labour rate per square foot \u2014 ${money(paintingLabourRate("Calgary", PAINTING_PRODUCTS[0].label))} in Calgary \u2014 with the reserve set below it. Paint, primer and consumables are in the material takeoff; the labour is what preps, cuts in, rolls, recoats, details, touches up and cleans.`,
      brands: PAINTING_BRANDS,
      companies: ALBERTA_PAINT_COMPANIES,
      faq: PAINTING_FAQ,
      quality: PAINTING_QUALITY,
      stats: [
        { k: "Painting jobs", v: String(jobsFor("painting").length), s: "On the board", tone: "accent" },
        { k: "Bidding now", v: String(jobsFor("painting").filter((w) => auctionOpen(w.auction)).length), s: "Open to contractors" },
        { k: "Calgary walls", v: `${money(calgary.value)}/sq ft`, s: "Two coats latex" },
        { k: "Crew rate", v: `${money(calgary.labour)}/sq ft`, s: "Calgary \xB7 reserve set below" }
      ],
      closing: "Painting jobs run through the same work order list as every other trade, are measured by the square foot of surface, bid under the posted crew rate five to a job, and the sold price never shows to a contractor.",
      unitWord: "sq ft",
      fta: ""
    });
  }
  function insulation() {
    const calgary = insulationCityTable().find((c) => c.city === "Calgary");
    return portal({
      id: "insulation",
      iconName: "bolt",
      eyebrow: "Insulation",
      title: "Seal the leaks, then keep the heat",
      lede: "The fifteenth trade, and the one that decides what a heating bill actually costs. Insulation is measured by the square foot of attic floor, wall or ceiling, and priced per square foot with air sealing, baffles, the hatch cover and disposal inside the number. Attic top-ups to R-60 run $1.80\u2013$3.60 a square foot; a full removal, air seal and rebuild $4.00\u2013$7.50; spray foam at rim joists more. Contractors bid under the posted crew rate per square foot, five to a job, and the sold price never shows to a contractor.",
      tradeText: "Air sealing comes first, insulation second. This is the sequence the crew works to, from the attic inspection to the handover.",
      products: INSULATION_PRODUCTS,
      productHead: "Every line, and what it costs installed",
      productNote: "Prices are installed per square foot before GST: the insulation to the named R-value, air-sealing foam and sealant, ventilation baffles, hatch cover, respirator set and cleanup, and removal of the old material where the scope calls for it. Alberta has no provincial insulation rebate in 2026; federal programs change, so check current federal and Alberta programs before counting on a rebate.",
      types: INSULATION_TYPES,
      typeHead: "The scopes an Alberta house needs",
      facts: INSULATION_FACTS,
      fth: "A 1,200 sq ft attic at R-60 takes about 20 inches of blown fibreglass over the existing fill. Air sealing the top plates first is what makes that depth work.",
      measure: INSULATION_MEASURE,
      steps: INSULATION_STEPS,
      rules: INSULATION_RULES,
      ruleHead: "Alberta rules and good practice",
      ruleCode: "ABC 2023 \xB7 R-50",
      costs: INSULATION_COSTS,
      costNote: "Reference ranges before GST, current to the Alberta market in 2026. Wet or contaminated attic material, difficult access, clearances and spray foam at height move the number up.",
      cityRows: insulationCityTable(),
      cityCols: [{ label: "Fibreglass", key: "value" }, { label: "Cellulose", key: "cellulose" }, { label: "Removal", key: "removal" }, { label: "Foam", key: "foam" }, { label: "Labour", key: "labour" }],
      cityHead: "Installed price and crew labour, per sq ft",
      cityNote: `The auction opening price is set from the crew labour rate per square foot \u2014 ${money(insulationLabourRate("Calgary", INSULATION_PRODUCTS[0].label))} in Calgary \u2014 with the reserve set below it. Insulation, air-seal kits, baffles, membrane and disposal are in the material takeoff; the labour is what seals, blows, checks the depth and cleans up.`,
      brands: INSULATION_BRANDS,
      companies: ALBERTA_INSULATION_COMPANIES,
      faq: INSULATION_FAQ,
      quality: INSULATION_QUALITY,
      stats: [
        { k: "Insulation jobs", v: String(jobsFor("insulation").length), s: "On the board", tone: "accent" },
        { k: "Bidding now", v: String(jobsFor("insulation").filter((w) => auctionOpen(w.auction)).length), s: "Open to contractors" },
        { k: "Calgary attic", v: `${money(calgary.value)}/sq ft`, s: "Blown fibreglass to R-60" },
        { k: "Crew rate", v: `${money(calgary.labour)}/sq ft`, s: "Calgary \xB7 reserve set below" }
      ],
      closing: "Insulation jobs run through the same work order list as every other trade, are measured by the square foot of the assembly, bid under the posted crew rate five to a job, and the sold price never shows to a contractor.",
      unitWord: "sq ft",
      fta: ""
    });
  }
  function concrete() {
    const calgary = concreteCityTable().find((c) => c.city === "Calgary");
    return portal({
      id: "concrete",
      iconName: "hammer",
      eyebrow: "Concrete",
      title: "A slab is decided long before it is finished",
      lede: "The sixteenth trade, and the one that has to survive every Alberta winter. Concrete flatwork is measured by the square foot of finished slab and priced per square foot for the thickness and finish named, with ready-mix, reinforcement, compacted base, forms, curing and the permit inside the number. Broom driveways run $12\u2013$16 a square foot, sidewalks $13\u2013$18, stamped patios $18\u2013$26. Contractors bid under the posted crew rate per square foot, five to a job, and the sold price never shows to a contractor.",
      tradeText: "Base, mix, joints and cure decide whether the slab lasts. This is the sequence the crew works to, from the grade to the handover.",
      products: CONCRETE_PRODUCTS,
      productHead: "Every slab, and what it costs installed",
      productNote: 'Prices are installed per square foot before GST: 32 MPa air-entrained ready-mix, reinforcing mesh or rebar, 6" of compacted granular base, forms, sealer, curing, finishing and the permit and locates allowance. Pumping, removal of an existing slab and winter protection are real extras.',
      types: CONCRETE_TYPES,
      typeHead: "The slabs a property actually has",
      facts: CONCRETE_FACTS,
      fth: 'A 640 sq ft driveway at 5" takes about 8 m\xB3 of concrete over about 17\u201319 tonnes of compacted 6" granular base (about 2.0 tonnes per m\xB3). That is what the per-square-foot price carries.',
      measure: CONCRETE_MEASURE,
      steps: CONCRETE_STEPS,
      rules: CONCRETE_RULES,
      ruleHead: "Alberta rules and good practice",
      ruleCode: "ABC 2023 \xB7 32 MPa",
      costs: CONCRETE_COSTS,
      costNote: "Reference ranges before GST, current to the Alberta market in 2026. Removal of an existing slab, pump access, winter work and decorative finishes move the number up.",
      cityRows: concreteCityTable(),
      cityCols: [{ label: "Driveway", key: "value" }, { label: "Sidewalk", key: "sidewalk" }, { label: "Garage", key: "garage" }, { label: "Stamped", key: "stamped" }, { label: "Labour", key: "labour" }],
      cityHead: "Installed price and crew labour, per sq ft",
      cityNote: `The auction opening price is set from the crew labour rate per square foot \u2014 ${money(concreteLabourRate("Calgary", CONCRETE_PRODUCTS[0].label))} in Calgary \u2014 with the reserve set below it. Concrete, base, mesh, forms, sealer and curing are in the material takeoff; the labour is what grades, forms, places, finishes, joints, cures and cleans up.`,
      brands: CONCRETE_BRANDS,
      companies: ALBERTA_CONCRETE_COMPANIES,
      faq: CONCRETE_FAQ,
      quality: CONCRETE_QUALITY,
      stats: [
        { k: "Concrete jobs", v: String(jobsFor("concrete").length), s: "On the board", tone: "accent" },
        { k: "Bidding now", v: String(jobsFor("concrete").filter((w) => auctionOpen(w.auction)).length), s: "Open to contractors" },
        { k: "Calgary driveway", v: `${money(calgary.value)}/sq ft`, s: '5" broom finish, reinforced' },
        { k: "Crew rate", v: `${money(calgary.labour)}/sq ft`, s: "Calgary \xB7 reserve set below" }
      ],
      closing: "Concrete jobs run through the same work order list as every other trade, are measured by the square footage of the slab, bid under the posted crew rate five to a job, and the sold price never shows to a contractor.",
      unitWord: "sq ft",
      fta: ""
    });
  }

